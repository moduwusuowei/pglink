<template>
  <div class="sql-editor">
    <!-- 标签页 -->
    <div class="editor-tabs">
      <el-tabs
        v-model="activeTabId"
        type="card"
        closable
        @tab-remove="handleTabRemove"
        @tab-click="handleTabClick"
      >
        <el-tab-pane
          v-for="tab in editorStore.tabs"
          :key="tab.id"
          :name="tab.id"
        >
          <template #label>
            <div
              class="tab-label"
              @dblclick="startRename(tab)"
              @contextmenu.prevent="openTabContextMenu($event, tab)"
            >
              <el-input
                v-if="editingTabId === tab.id"
                v-model="editingTabName"
                ref="renameInputRef"
                class="rename-input"
                size="small"
                :autofocus="true"
                @blur="endRename(tab)"
                @keyup.enter="endRename(tab)"
                @keyup.escape="cancelRename"
                @click.stop
              />
              <span v-else class="tab-label-text">
                {{ tab.name }}
              </span>
            </div>
          </template>
        </el-tab-pane>
      </el-tabs>
      <el-button
        class="add-tab-btn"
        type="primary"
        link
        :icon="Plus"
        @click="handleAddTab"
      />
    </div>

    <!-- Tab 右键菜单 -->
    <ul
      v-show="tabContextMenu.visible"
      class="tab-context-menu"
      :style="{ top: tabContextMenu.top + 'px', left: tabContextMenu.left + 'px' }"
      @contextmenu.prevent
    >
      <li class="ctx-item" @click="handleContextAction('rename', tabContextMenu.tabId)">
        <el-icon><EditPen /></el-icon>
        <span>重命名</span>
      </li>
      <li class="ctx-item" @click="handleContextAction('duplicate', tabContextMenu.tabId)">
        <el-icon><CopyDocument /></el-icon>
        <span>复制标签</span>
      </li>
      <li class="ctx-sep" />
      <li class="ctx-item" @click="handleContextAction('close', tabContextMenu.tabId)">
        <el-icon><Close /></el-icon>
        <span>关闭当前</span>
        <span class="ctx-shortcut">Ctrl+W</span>
      </li>
      <li class="ctx-item" @click="handleContextAction('closeOthers', tabContextMenu.tabId)">
        <el-icon><CloseBold /></el-icon>
        <span>关闭其他</span>
      </li>
      <li class="ctx-item" @click="handleContextAction('closeLeft', tabContextMenu.tabId)">
        <el-icon><Back /></el-icon>
        <span>关闭左侧所有</span>
      </li>
      <li class="ctx-item" @click="handleContextAction('closeRight', tabContextMenu.tabId)">
        <el-icon><Right /></el-icon>
        <span>关闭右侧所有</span>
      </li>
    </ul>

    <!-- 工具栏 -->
    <div class="editor-toolbar">
      <el-button-group>
        <el-button
          type="primary"
          :icon="VideoPlay"
          :loading="editorStore.executing"
          title="执行选中或当前行（Ctrl+Enter）"
          @click="handleExecute"
        >
          执行
        </el-button>
        <el-button
          title="执行整段 SQL（Ctrl+Shift+Enter）"
          @click="handleExecuteAll"
        >
          执行整段
        </el-button>
        <el-button
          :icon="CircleClose"
          :disabled="!editorStore.executing"
          @click="handleCancel"
        >
          停止
        </el-button>
      </el-button-group>

      <el-divider direction="vertical" />

      <el-button-group>
        <el-button
          :icon="MagicStick"
          @click="handleFormat"
        >
          格式化
        </el-button>
        <el-button
          :icon="DocumentCopy"
          @click="handleCopy"
        >
          复制
        </el-button>
      </el-button-group>

      <el-divider direction="vertical" />

      <el-button
        :icon="Star"
        @click="handleAddFavorite"
      >
        收藏
      </el-button>

      <div class="toolbar-right">
        <span v-if="editorStore.executing" class="executing-status">
          <el-icon class="is-loading"><Loading /></el-icon>
          执行中...
        </span>
        <span class="cursor-position">行 {{ cursorLine }}, 列 {{ cursorColumn }}</span>
      </div>
    </div>

    <!-- 编辑器区域 -->
    <div ref="editorContainer" class="editor-container"></div>

    <!-- 添加收藏弹窗 -->
    <el-dialog
      v-model="favoriteDialogVisible"
      title="添加到收藏"
      width="400px"
    >
      <el-form :model="favoriteForm" label-width="80px">
        <el-form-item label="名称">
          <el-input v-model="favoriteForm.name" placeholder="输入收藏名称" />
        </el-form-item>
        <el-form-item label="描述">
          <el-input
            v-model="favoriteForm.description"
            type="textarea"
            placeholder="输入描述（可选）"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="favoriteDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="confirmAddFavorite">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted, watch, nextTick, onUnmounted, reactive } from 'vue'
import {
  Plus, VideoPlay, CircleClose, MagicStick, DocumentCopy, Star, Loading,
  EditPen, CopyDocument, Close, CloseBold, Back, Right,
} from '@element-plus/icons-vue'
import { useConnectionStore, useEditorStore } from '@/stores'
import { sqlApi, historyApi } from '@/api'
import { formatSQL } from '@/utils/format.js'
import { ElMessage } from 'element-plus'
import { EditorView, keymap, Decoration, ViewPlugin, lineNumbers, gutter, GutterMarker } from '@codemirror/view'
import { EditorState, StateField, StateEffect, RangeSetBuilder } from '@codemirror/state'
import { sql } from '@codemirror/lang-sql'
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands'
import { searchKeymap, highlightSelectionMatches } from '@codemirror/search'

const connStore = useConnectionStore()
const editorStore = useEditorStore()

const editorContainer = ref(null)
let editorView = null

const cursorLine = ref(1)
const cursorColumn = ref(1)

const favoriteDialogVisible = ref(false)
const favoriteForm = ref({
  name: '',
  description: ''
})

const activeTabId = ref(editorStore.activeTabId)

const editingTabId = ref(null)
const editingTabName = ref('')
const renameInputRef = ref(null)

/**
 * Tab 右键菜单状态
 */
const tabContextMenu = reactive({
  visible: false,
  top: 0,
  left: 0,
  tabId: null,
})

const hideTabContextMenu = () => {
  tabContextMenu.visible = false
  tabContextMenu.tabId = null
}

const openTabContextMenu = (event, tab) => {
  // 切换到该 tab
  editorStore.setActiveTab(tab.id)
  activeTabId.value = tab.id
  // 定位
  const { clientX, clientY } = event
  const menuWidth = 180
  const menuHeight = 230
  const maxLeft = window.innerWidth - menuWidth - 4
  const maxTop = window.innerHeight - menuHeight - 4
  tabContextMenu.top = Math.min(clientY, maxTop)
  tabContextMenu.left = Math.min(clientX, maxLeft)
  tabContextMenu.tabId = tab.id
  tabContextMenu.visible = true
  nextTick(() => {
    document.addEventListener('click', hideTabContextMenu, { once: true })
    document.addEventListener('scroll', hideTabContextMenu, { once: true, capture: true })
  })
}

const handleContextAction = (action, tabId) => {
  hideTabContextMenu()
  if (!tabId) return
  switch (action) {
    case 'rename': {
      const tab = editorStore.tabs.find((t) => t.id === tabId)
      if (tab) startRename(tab)
      break
    }
    case 'duplicate': {
      const src = editorStore.tabs.find((t) => t.id === tabId)
      if (!src) break
      const newId = editorStore.addTab({ name: `${src.name} 副本`, sql: src.sql })
      activeTabId.value = newId
      break
    }
    case 'close':
      editorStore.closeTab(tabId)
      break
    case 'closeOthers':
      editorStore.closeOtherTabs(tabId)
      break
    case 'closeLeft':
      editorStore.closeLeftTabs(tabId)
      break
    case 'closeRight':
      editorStore.closeRightTabs(tabId)
      break
  }
}

const startRename = (tab) => {
  editingTabId.value = tab.id
  editingTabName.value = tab.name
  nextTick(() => {
    renameInputRef.value?.focus()
    renameInputRef.value?.select?.()
  })
}

const endRename = (tab) => {
  if (editingTabId.value == null) return
  const newName = editingTabName.value.trim()
  if (newName) {
    editorStore.renameTab(tab.id, newName)
  }
  editingTabId.value = null
  editingTabName.value = ''
}

const cancelRename = () => {
  editingTabId.value = null
  editingTabName.value = ''
}

watch(activeTabId, (newId) => {
  editorStore.setActiveTab(newId)
})

watch(() => editorStore.activeTabId, (newId) => {
  activeTabId.value = newId
  if (editorView) {
    const newSql = editorStore.activeSql
    if (editorView.state.doc.toString() !== newSql) {
      editorView.dispatch({
        changes: { from: 0, to: editorView.state.doc.length, insert: newSql }
      })
    }
  }
})

watch(() => editorStore.activeSql, (newSql) => {
  if (editorView && editorView.state.doc.toString() !== newSql) {
    editorView.dispatch({
      changes: { from: 0, to: editorView.state.doc.length, insert: newSql }
    })
  }
}, { flush: 'post' })

const createEditor = () => {
  if (!editorContainer.value) return

  /**
   * 自定义 gutter：在行号旁渲染执行按钮，悬停/当前行时高亮，点击执行该行 SQL
   */
  const runIconSvg = `
    <svg viewBox="0 0 16 16" width="11" height="11" xmlns="http://www.w3.org/2000/svg">
      <path d="M3.5 2.5 L13 8 L3.5 13.5 Z" fill="currentColor" />
    </svg>
  `

  class RunLineMarker extends GutterMarker {
    constructor() {
      super()
      this.elementClass = 'cm-run-line-marker'
    }
    toDOM() {
      const el = document.createElement('span')
      el.className = 'cm-run-line-icon'
      el.innerHTML = runIconSvg
      el.title = '点击执行该行 SQL（快捷键：Ctrl+Enter）'
      el.setAttribute('aria-label', '执行该行 SQL')
      el.setAttribute('role', 'button')
      return el
    }
  }

  const runLineGutter = [
    lineNumbers(),
    gutter({
      class: 'cm-run-gutter',
      markers(view) {
        const builder = new RangeSetBuilder()
        const doc = view.state.doc
        for (const { from, to } of view.visibleRanges) {
          let pos = from
          while (pos <= to) {
            const line = doc.lineAt(pos)
            // 空行不显示按钮
            if (line.text.trim().length > 0) {
              builder.add(line.from, line.from, new RunLineMarker())
            }
            pos = line.to + 1
          }
        }
        return builder.finish()
      },
      domEventHandlers: {
        click(view, line) {
          const sql = view.state.doc.lineAt(line.from).text.trim()
          if (!sql) return
          if (!connStore.currentConnId) {
            ElMessage.warning('请先选择数据库连接')
            return
          }
          runSql(sql, { hadSelection: false })
        },
      },
      // 关键：gutters 互相覆盖到同一位置不冲突；行号 + 自定义按钮分别由两个 gutter 提供
    }),
  ]

  /**
   * 自定义键位：
   *  - Ctrl+Enter / Cmd+Enter: 执行选中或当前行
   *  - Ctrl+Shift+Enter: 执行整段
   *  - Ctrl+W: 关闭当前标签
   *  - Ctrl+Alt+Left: 关闭左侧
   *  - Ctrl+Alt+Right: 关闭右侧
   */
  const customKeymap = keymap.of([
    {
      key: 'Mod-Enter',
      preventDefault: true,
      run: () => { handleExecute(); return true },
    },
    {
      key: 'Shift-Mod-Enter',
      preventDefault: true,
      run: () => { handleExecuteAll(); return true },
    },
    {
      key: 'Mod-w',
      preventDefault: true,
      run: () => {
        if (editorStore.tabCount > 0) editorStore.closeTab(activeTabId.value)
        return true
      },
    },
  ])

  const extensions = [
    sql(),
    history(),
    keymap.of([...defaultKeymap, ...historyKeymap, ...searchKeymap]),
    ...runLineGutter,
    customKeymap,
    highlightSelectionMatches(),
    EditorView.theme({
      '&': {
        fontSize: '14px',
        height: '100%'
      },
      '.cm-content': {
        fontFamily: 'Consolas, Monaco, "Courier New", monospace',
        padding: '8px'
      },
      '.cm-gutters': {
        backgroundColor: '#f5f7fa',
        borderRight: '1px solid #e4e7ed'
      },
      '.cm-activeLineGutter': {
        backgroundColor: '#e6f7ff'
      },
      '.cm-activeLine': {
        backgroundColor: '#f5f7fa'
      },
      '.cm-run-gutter': {
        width: '22px',
        cursor: 'pointer',
        backgroundColor: 'transparent',
      },
      '.cm-run-line-icon': {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: '16px',
        height: '16px',
        margin: '0 3px',
        color: '#409eff',
        fontSize: '11px',
        lineHeight: 1,
        borderRadius: '3px',
        cursor: 'pointer',
        opacity: 0.35,
        transition: 'opacity 0.15s, background-color 0.15s, color 0.15s, transform 0.1s, box-shadow 0.15s',
        userSelect: 'none',
      },
      '.cm-run-line-icon svg': {
        display: 'block',
        pointerEvents: 'none',
      },
      '.cm-line:hover .cm-run-line-icon, .cm-activeLineGutter .cm-run-line-icon': {
        opacity: 1,
        backgroundColor: 'rgba(64, 158, 255, 0.12)',
      },
      '.cm-activeLineGutter .cm-run-line-icon': {
        color: '#1d6fd6',
        backgroundColor: 'rgba(64, 158, 255, 0.18)',
        boxShadow: '0 0 0 1px rgba(64, 158, 255, 0.35)',
      },
      '.cm-run-line-icon:hover': {
        opacity: 1,
        backgroundColor: '#409eff',
        color: '#fff',
        transform: 'scale(1.18)',
        boxShadow: '0 1px 4px rgba(64, 158, 255, 0.45)',
      },
      '.cm-run-line-icon:active': {
        transform: 'scale(0.95)',
      },
    }),
    EditorView.updateListener.of((update) => {
      if (update.docChanged) {
        const newSql = update.state.doc.toString()
        editorStore.updateTabSql(activeTabId.value, newSql)
      }
      const selection = update.state.selection.main
      const line = update.state.doc.lineAt(selection.head)
      cursorLine.value = line.number
      cursorColumn.value = selection.head - line.from + 1
    })
  ]

  const state = EditorState.create({
    doc: editorStore.activeSql,
    extensions
  })

  editorView = new EditorView({
    state,
    parent: editorContainer.value
  })
}

onMounted(() => {
  createEditor()
  nextTick(() => {
    editorView?.focus()
  })
})

onUnmounted(() => {
  editorView?.destroy()
  editorView = null
})

const handleAddTab = () => {
  editorStore.addTab()
  nextTick(() => {
    editorView?.focus()
  })
}

const handleTabRemove = (targetId) => {
  editorStore.closeTab(targetId)
}

const handleTabClick = (tab) => {
  editorStore.setActiveTab(tab.props.name)
  nextTick(() => {
    editorView?.focus()
  })
}

/**
 * 获取当前编辑器选区或当前行的 SQL
 * - 有选区：使用选中文本
 * - 无选区：返回光标所在行
 */
const getSelectionOrCurrentLine = () => {
  if (!editorView) return { sql: '', hadSelection: false }
  const state = editorView.state
  const sel = state.selection.main
  if (sel.from !== sel.to) {
    return { sql: state.doc.sliceString(sel.from, sel.to).trim(), hadSelection: true }
  }
  const line = state.doc.lineAt(sel.head)
  return { sql: line.text.trim(), hadSelection: false }
}

/**
 * 执行 SQL：默认执行选中或当前行
 */
const handleExecute = async () => {
  if (!connStore.currentConnId) {
    ElMessage.warning('请先选择数据库连接')
    return
  }

  if (!editorView) {
    ElMessage.warning('编辑器尚未就绪')
    return
  }

  const { sql: selectedSql, hadSelection } = getSelectionOrCurrentLine()
  const sqlToRun = selectedSql || editorStore.activeSql.trim()
  if (!sqlToRun) {
    ElMessage.warning('请输入SQL语句')
    return
  }

  await runSql(sqlToRun, { hadSelection })
}

/**
 * 执行整段 SQL（强制执行编辑器全部内容）
 */
const handleExecuteAll = async () => {
  if (!connStore.currentConnId) {
    ElMessage.warning('请先选择数据库连接')
    return
  }
  const sql = editorStore.activeSql.trim()
  if (!sql) {
    ElMessage.warning('请输入SQL语句')
    return
  }
  await runSql(sql, { forceAll: true })
}

/**
 * 实际执行 SQL 的核心函数
 */
const runSql = async (sql, options = {}) => {
  editorStore.setExecuting(true)
  editorStore.clearTabResult(activeTabId.value)

  try {
    const res = await sqlApi.run({
      connId: connStore.currentConnId,
      sql,
      maxRows: 1000,
    })

    // 后端响应：{ code, success, message, data: { rows, fields, rowCount, duration, truncated, results: [...] } }
    const data = res?.data || {}
    const results = Array.isArray(data.results) && data.results.length > 0
      ? data.results
      : [{
          sql,
          success: data.success !== false,
          rows: data.rows || [],
          fields: data.fields || [],
          rowCount: data.rowCount || 0,
          duration: data.duration || 0,
          truncated: data.truncated || false,
          error: data.success === false ? { message: data.message || '执行失败' } : null,
        }]

    const first = results[0] || {}
    const allSuccess = results.every((r) => r.success !== false)

    editorStore.setTabResult(activeTabId.value, {
      sql,
      data: first.rows || [],
      columns: (first.fields || []).map((f) => ({ name: f.name, type: 'text', dataTypeID: f.dataTypeID })),
      rowCount: first.rowCount || 0,
      duration: first.duration || data.duration || 0,
      totalDuration: data.totalDuration || data.duration || 0,
      statementCount: data.statementCount || results.length,
      truncated: !!data.truncated,
      success: allSuccess,
      results,
      executionScope: options.hadSelection ? 'selection' : (options.forceAll ? 'all' : 'cursor-line'),
    })

    if (allSuccess) {
      const stmts = data.statementCount || results.length
      const scopeLabel = options.hadSelection
        ? '选区'
        : (options.forceAll ? '整段' : (stmts > 1 ? '多语句' : '当前行'))
      ElMessage.success(`执行成功（${scopeLabel}）：${stmts} 条语句，${first.rowCount || 0} 行`)
    } else {
      const failed = results.find((r) => r.success === false)
      const errMsg = failed?.error?.message || failed?.error?.msg || data.message || '执行失败'
      ElMessage.error(`执行失败：${errMsg}`)
    }
  } catch (error) {
    const backendData = error?.data || error?.response?.data || error
    const backendMsg = backendData?.message || backendData?.msg
    const fallbackMsg = error?.message || '执行失败'
    const finalMsg = backendMsg || fallbackMsg
    editorStore.setTabResult(activeTabId.value, {
      sql,
      error: finalMsg,
      errorCode: backendData?.code,
      errorCategory: backendData?.category,
      results: backendData?.detail?.results,
      statementIndex: backendData?.detail?.statementIndex,
      statementSql: backendData?.detail?.statementSql,
      success: false,
      executionScope: options.hadSelection ? 'selection' : (options.forceAll ? 'all' : 'cursor-line'),
    })
    ElMessage.error(`执行失败：${finalMsg}`)
  } finally {
    editorStore.setExecuting(false)
  }
}

const handleCancel = () => {
  ElMessage.info('取消执行')
}

const handleFormat = () => {
  const sql = editorStore.activeSql
  if (!sql.trim()) return

  const formatted = formatSQL(sql)
  if (editorView) {
    editorView.dispatch({
      changes: { from: 0, to: editorView.state.doc.length, insert: formatted }
    })
  }
  ElMessage.success('格式化完成')
}

const handleCopy = () => {
  navigator.clipboard.writeText(editorStore.activeSql)
  ElMessage.success('已复制到剪贴板')
}

const handleAddFavorite = () => {
  const sql = editorStore.activeSql.trim()
  if (!sql) {
    ElMessage.warning('请输入SQL语句')
    return
  }
  favoriteForm.value.name = ''
  favoriteForm.value.description = ''
  favoriteDialogVisible.value = true
}

const confirmAddFavorite = async () => {
  if (!favoriteForm.value.name) {
    ElMessage.warning('请输入收藏名称')
    return
  }

  try {
    await historyApi.addFavorite({
      connId: connStore.currentConnId,
      name: favoriteForm.value.name,
      sql: editorStore.activeSql,
      description: favoriteForm.value.description
    })
    ElMessage.success('添加收藏成功')
    favoriteDialogVisible.value = false
  } catch (error) {
    ElMessage.error('添加收藏失败')
  }
}
</script>

<style scoped>
.sql-editor {
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.editor-tabs {
  display: flex;
  align-items: center;
  border-bottom: 1px solid #e4e7ed;
  flex-shrink: 0;
}

.editor-tabs :deep(.el-tabs) {
  flex: 1;
  margin-bottom: 0;
}

.editor-tabs :deep(.el-tabs__header) {
  margin-bottom: 0;
}

.editor-tabs :deep(.el-tabs__item) {
  padding-left: 12px;
  padding-right: 12px;
}

.tab-label {
  cursor: text;
  user-select: none;
  display: inline-flex;
  align-items: center;
  max-width: 180px;
}

.tab-label-text {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  display: inline-block;
  max-width: 180px;
}

.rename-input {
  width: 140px;
}

.add-tab-btn {
  padding: 8px 12px;
  margin-right: 8px;
}

/* Tab 右键菜单 */
.tab-context-menu {
  position: fixed;
  z-index: 9999;
  margin: 0;
  padding: 4px 0;
  list-style: none;
  background: #fff;
  border: 1px solid #e4e7ed;
  border-radius: 4px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  min-width: 180px;
  font-size: 13px;
  user-select: none;
}

.tab-context-menu .ctx-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  cursor: pointer;
  transition: background 0.12s;
  color: #303133;
}

.tab-context-menu .ctx-item:hover {
  background: #f5f7fa;
  color: #409eff;
}

.tab-context-menu .ctx-item .el-icon {
  font-size: 14px;
  flex-shrink: 0;
}

.tab-context-menu .ctx-item span:not(.ctx-shortcut) {
  flex: 1;
}

.tab-context-menu .ctx-shortcut {
  color: #909399;
  font-size: 11px;
}

.tab-context-menu .ctx-sep {
  height: 1px;
  background: #e4e7ed;
  margin: 4px 0;
}

.editor-toolbar {
  display: flex;
  align-items: center;
  padding: 8px 12px;
  border-bottom: 1px solid #e4e7ed;
  gap: 8px;
  flex-shrink: 0;
}

.toolbar-right {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 16px;
}

.executing-status {
  display: flex;
  align-items: center;
  gap: 6px;
  color: #409eff;
  font-size: 13px;
}

.cursor-position {
  font-size: 12px;
  color: #909399;
}

.editor-container {
  flex: 1;
  min-height: 200px;
  border: 1px solid #e4e7ed;
  margin: 8px;
  border-radius: 4px;
  background-color: white;
  overflow: hidden;
}

.editor-container :deep(.cm-editor) {
  height: 100%;
}

.editor-container :deep(.cm-scroller) {
  overflow: auto;
}
</style>
