<template>
  <div class="database-tree">
    <!-- 树标题 -->
    <div class="tree-header">
      <span class="tree-title">数据库对象</span>
      <el-button
        type="primary"
        link
        :icon="Refresh"
        :loading="isRefreshing"
        @click="refreshTree"
      >
        刷新
      </el-button>
    </div>

    <!-- 树内容 -->
    <div class="tree-content">
      <el-tree
        v-if="connStore.currentConnId"
        ref="treeRef"
        :data="treeData"
        :props="treeProps"
        :load="loadNode"
        lazy
        highlight-current
        node-key="id"
        :expand-on-click-node="false"
        :default-expanded-keys="defaultExpandedKeys"
        @node-click="handleNodeClick"
        @node-dblclick="handleNodeDblClick"
        @node-contextmenu="handleNodeContextMenu"
      >
        <template #default="{ node, data }">
          <span
            class="tree-node"
            :title="getFullTitle(data)"
          >
            <el-icon class="node-icon">
              <component :is="getNodeIcon(data.type)" />
            </el-icon>
            <span class="node-label">{{ node.label }}</span>
            <el-tooltip
              v-if="data.type === 'table' || data.type === 'view' || data.type === 'function' || data.type === 'sequence'"
              :content="`${getFullName(data)}（双击查看详情，悬停名称悬停图标复制）`"
              placement="top"
              :show-after="300"
            >
              <el-icon class="info-icon" @click.stop="copyToClipboard(data)">
                <DocumentCopy />
              </el-icon>
            </el-tooltip>
          </span>
        </template>
      </el-tree>

      <el-empty
        v-else
        description="请先选择数据库连接"
        :image-size="80"
      />
    </div>

    <!-- 右键菜单 -->
    <ul
      v-show="contextMenu.visible"
      :style="{ left: contextMenu.left + 'px', top: contextMenu.top + 'px' }"
      class="context-menu"
    >
      <li
        v-for="item in contextMenu.items"
        :key="item.key"
        :class="{ 'is-disabled': item.disabled, 'is-danger': item.danger }"
        @click="handleContextMenuAction(item)"
      >
        <el-icon v-if="item.icon"><component :is="item.icon" /></el-icon>
        <span>{{ item.label }}</span>
      </li>
    </ul>

    <!-- 序列详情对话框 -->
    <SequenceDetailDialog
      v-if="connStore.currentConnId"
      v-model:visible="sequenceDialog.visible"
      :conn-id="connStore.currentConnId"
      :schema="sequenceDialog.schema"
      :sequence-name="sequenceDialog.sequenceName"
      @deleted="onSequenceDeleted"
    />

    <!-- 序列创建/编辑对话框 -->
    <SequenceEditDialog
      v-if="connStore.currentConnId"
      v-model:visible="editDialog.visible"
      :conn-id="connStore.currentConnId"
      :mode="editDialog.mode"
      :schema="editDialog.schema"
      :sequence-name="editDialog.sequenceName"
      :initial-data="editDialog.initialData"
      @success="onSequenceCreated"
    />

    <!-- 序列执行对话框 -->
    <SequenceExecuteDialog
      v-if="connStore.currentConnId"
      v-model:visible="executeDialog.visible"
      :conn-id="connStore.currentConnId"
      :schema="executeDialog.schema"
      :sequence-name="executeDialog.sequenceName"
    />
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick, onBeforeUnmount, onMounted } from 'vue'
import { Refresh, Folder, Grid, View, Coin, Sort, Connection, Box, Timer, DocumentCopy, Plus, Edit, VideoPlay, Delete, RefreshRight } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { useConnectionStore, useMetadataStore, useEditorStore } from '@/stores'
import { metadataApi } from '@/api'
import SequenceDetailDialog from './SequenceDetailDialog.vue'
import SequenceEditDialog from './SequenceEditDialog.vue'
import SequenceExecuteDialog from './SequenceExecuteDialog.vue'

const connStore = useConnectionStore()
const metadataStore = useMetadataStore()
const editorStore = useEditorStore()

// 树引用
const treeRef = ref(null)

// 刷新状态
const isRefreshing = ref(false)

// 序列详情对话框
const sequenceDialog = ref({
  visible: false,
  schema: '',
  sequenceName: ''
})

// 树属性配置
const treeProps = {
  label: 'name',
  children: 'children',
  isLeaf: 'isLeaf'
}

// 根节点数据
const treeData = computed(() => {
  if (!connStore.currentConnId) return []
  return [
    {
      id: 'root',
      name: connStore.currentConnection?.name || '数据库',
      type: 'connection',
      isLeaf: false
    }
  ]
})

// 监听连接变化，清空缓存
watch(() => connStore.currentConnId, () => {
  metadataStore.clearCache()
})

// 加载节点
const loadNode = async (node, resolve) => {
  const connId = connStore.currentConnId
  if (!connId) {
    resolve([])
    return
  }

  try {
    if (node.level === 0) {
      // 根节点
      resolve(treeData.value)
    } else if (node.level === 1) {
      // Schema列表
      await metadataStore.loadSchemas(connId)
      const schemas = metadataStore.schemas.map((s, idx) => ({
        id: `schema-${s.schema_name}-${idx}`,
        name: s.schema_name,
        type: 'schema',
        isLeaf: false,
        schema: s.schema_name
      }))
      resolve(schemas)
    } else if (node.level === 2) {
      // 对象类型节点（表、视图、函数、序列等）
      const schema = node.data.schema
      resolve([
        { id: `${schema}-tables`, name: '表', type: 'tables', isLeaf: false, schema },
        { id: `${schema}-views`, name: '视图', type: 'views', isLeaf: false, schema },
        { id: `${schema}-functions`, name: '函数', type: 'functions', isLeaf: false, schema },
        { id: `${schema}-sequences`, name: '序列', type: 'sequences', isLeaf: false, schema }
      ])
    } else if (node.level === 3) {
      // 具体对象列表
      const schema = node.data.schema
      const type = node.data.type

      if (type === 'tables') {
        await metadataStore.loadTables(connId, schema)
        const tables = metadataStore.getTablesBySchema(schema).map((t, idx) => ({
          id: `table-${schema}-${t.table_name}-${idx}`,
          name: t.table_name,
          type: 'table',
          isLeaf: true,
          schema,
          tableName: t.table_name
        }))
        resolve(tables)
      } else if (type === 'views') {
        await metadataStore.loadViews(connId, schema)
        const views = metadataStore.getViewsBySchema(schema).map((v, idx) => ({
          id: `view-${schema}-${v.table_name}-${idx}`,
          name: v.table_name,
          type: 'view',
          isLeaf: true,
          schema,
          viewName: v.table_name
        }))
        resolve(views)
      } else if (type === 'functions') {
        await metadataStore.loadFunctions(connId, schema)
        const functions = metadataStore.getFunctionsBySchema(schema).map((f, idx) => ({
          id: `function-${schema}-${f.function_name}-${idx}`,
          name: f.function_name,
          type: 'function',
          isLeaf: true,
          schema,
          functionName: f.function_name
        }))
        resolve(functions)
      } else if (type === 'sequences') {
        await metadataStore.loadSequences(connId, schema)
        const sequences = metadataStore.getSequencesBySchema(schema).map((s, idx) => ({
          id: `seq-${schema}-${s.sequence_name}-${idx}`,
          name: s.sequence_name,
          type: 'sequence',
          isLeaf: true,
          schema,
          sequenceName: s.sequence_name
        }))
        resolve(sequences)
      } else {
        resolve([])
      }
    } else {
      resolve([])
    }
  } catch (error) {
    console.error('加载节点失败:', error)
    resolve([])
  }
}

// 获取节点图标
const getNodeIcon = (type) => {
  const iconMap = {
    connection: Connection,
    schema: Folder,
    tables: Grid,
    views: View,
    functions: Coin,
    sequences: Timer,
    table: Grid,
    view: View,
    function: Coin,
    sequence: Timer
  }
  return iconMap[type] || Box
}

// 获取完整名称（带 schema）
const getFullName = (data) => {
  if (!data.schema) return data.name || ''
  if (data.type === 'table') return `${data.schema}.${data.tableName}`
  if (data.type === 'view') return `${data.schema}.${data.viewName}`
  if (data.type === 'function') return `${data.schema}.${data.functionName}`
  if (data.type === 'sequence') return `${data.schema}.${data.sequenceName}`
  return data.schema
}

// 获取悬停提示
const getFullTitle = (data) => {
  const fullName = getFullName(data)
  if (fullName && fullName.length > 25) {
    return `完整名称: ${fullName}`
  }
  return ''
}

// 复制到剪贴板
const copyToClipboard = async (data) => {
  const fullName = getFullName(data)
  try {
    await navigator.clipboard.writeText(fullName)
    ElMessage.success(`已复制: ${fullName}`)
  } catch (err) {
    const textArea = document.createElement('textarea')
    textArea.value = fullName
    document.body.appendChild(textArea)
    textArea.select()
    try {
      document.execCommand('copy')
      ElMessage.success(`已复制: ${fullName}`)
    } catch {
      ElMessage.error('复制失败')
    }
    document.body.removeChild(textArea)
  }
}

// 处理节点点击 - 生成 SELECT 语句
const handleNodeClick = (data) => {
  if (!data.schema) return

  if (data.type === 'table' || data.type === 'view') {
    const objectName = data.type === 'table' ? data.tableName : data.viewName
    const sql = `SELECT * FROM ${data.schema}.${objectName} LIMIT 100;`
    let tabId = editorStore.activeTabId
    if (editorStore.activeSql?.trim()) {
      tabId = editorStore.addTab({ name: objectName, sql })
    } else {
      editorStore.updateTabSql(tabId, sql)
      editorStore.renameTab(tabId, objectName)
    }
  } else if (data.type === 'sequence') {
    const sql = `SELECT nextval('${data.schema}.${data.sequenceName}');`
    let tabId = editorStore.activeTabId
    if (editorStore.activeSql?.trim()) {
      tabId = editorStore.addTab({ name: data.sequenceName, sql })
    } else {
      editorStore.updateTabSql(tabId, sql)
      editorStore.renameTab(tabId, data.sequenceName)
    }
  }
}

// 处理节点双击 - 打开详情
const handleNodeDblClick = (data) => {
  if (!data.schema) return

  if (data.type === 'sequence') {
    sequenceDialog.value = {
      visible: true,
      schema: data.schema,
      sequenceName: data.sequenceName
    }
  } else if (data.type === 'table' || data.type === 'view') {
    handleNodeClick(data)
  } else if (data.type === 'function') {
    const sql = `SELECT ${data.schema}.${data.functionName}();`
    let tabId = editorStore.activeTabId
    if (editorStore.activeSql?.trim()) {
      tabId = editorStore.addTab({ name: data.functionName, sql })
    } else {
      editorStore.updateTabSql(tabId, sql)
      editorStore.renameTab(tabId, data.functionName)
    }
  }
}

// ==================== 右键菜单 ====================
const contextMenu = ref({
  visible: false,
  left: 0,
  top: 0,
  targetNode: null,
  targetData: null,
  items: []
})

const hideContextMenu = () => {
  contextMenu.value.visible = false
  contextMenu.value.targetNode = null
  contextMenu.value.targetData = null
}

const buildContextMenuItems = (data) => {
  // 序列分类节点：新建序列
  if (data.type === 'sequences') {
    return [
      { key: 'create', label: '新建序列', icon: Plus, action: 'create' }
    ]
  }
  // 具体序列节点：编辑/执行/删除
  if (data.type === 'sequence') {
    return [
      { key: 'edit', label: '编辑参数', icon: Edit, action: 'edit' },
      { key: 'execute', label: '执行 (nextval/setval/currval)', icon: VideoPlay, action: 'execute' },
      { key: 'copy', label: '复制完整名称', icon: DocumentCopy, action: 'copy' },
      { key: 'divider', label: '', action: 'divider' },
      { key: 'delete', label: '删除序列', icon: Delete, action: 'delete', danger: true }
    ]
  }
  return []
}

const handleNodeContextMenu = (event, data) => {
  // 只在序列相关节点上显示自定义菜单
  if (data.type !== 'sequences' && data.type !== 'sequence') {
    return
  }
  event.preventDefault()
  const items = buildContextMenuItems(data)
  if (items.length === 0) return

  contextMenu.value = {
    visible: true,
    left: event.clientX,
    top: event.clientY,
    targetData: data,
    targetNode: null,
    items
  }
}

// 创建/编辑序列对话框共用
const editDialog = ref({
  visible: false,
  mode: 'create', // 'create' | 'edit'
  schema: 'public',
  sequenceName: '',
  initialData: null
})

// 执行序列对话框
const executeDialog = ref({
  visible: false,
  schema: '',
  sequenceName: ''
})

// 打开创建序列对话框
const openCreateDialog = (schema) => {
  editDialog.value = {
    visible: true,
    mode: 'create',
    schema: schema || 'public',
    sequenceName: '',
    initialData: null
  }
}

// 打开编辑序列对话框
const openEditDialog = async (schema, sequenceName) => {
  // 先加载序列元数据，再打开编辑对话框
  try {
    const res = await metadataApi.getSequenceMeta(connStore.currentConnId, schema, sequenceName)
    editDialog.value = {
      visible: true,
      mode: 'edit',
      schema,
      sequenceName,
      initialData: res.data || res
    }
  } catch (err) {
    ElMessage.error((err.response?.data?.message) || err.message || '加载序列信息失败')
  }
}

// 打开执行序列对话框
const openExecuteDialog = (schema, sequenceName) => {
  executeDialog.value = { visible: true, schema, sequenceName }
}

const handleContextMenuAction = (item) => {
  if (item.disabled) return
  const data = contextMenu.value.targetData
  hideContextMenu()
  if (!data) return

  switch (item.action) {
    case 'create':
      openCreateDialog(data.schema || 'public')
      break
    case 'edit':
      openEditDialog(data.schema, data.sequenceName)
      break
    case 'execute':
      openExecuteDialog(data.schema, data.sequenceName)
      break
    case 'copy':
      copyToClipboard(data)
      break
    case 'delete':
      // 删除使用详情对话框
      sequenceDialog.value = { visible: true, schema: data.schema, sequenceName: data.sequenceName }
      nextTick(() => {
        setTimeout(() => {
          const delBtn = document.querySelector('.sequence-detail-delete-btn')
          delBtn?.click()
        }, 600)
      })
      break
  }
}

// 序列创建成功
const onSequenceCreated = async ({ schema, sequenceName }) => {
  // 强制刷新该 schema 下的序列列表
  await metadataStore.loadSequences(connStore.currentConnId, schema, true)
  // 展开该 schema 和其 sequences 节点
  expandSchemaAndSequences(schema)
  // 自动选中新序列
  setTimeout(() => {
    const nodeId = `seq-${schema}-${sequenceName}`
    const node = treeRef.value?.getNode(nodeId)
    if (node) {
      treeRef.value?.setCurrentKey(nodeId)
      sequenceDialog.value = { visible: true, schema, sequenceName }
    }
  }, 500)
}

// 序列删除成功
const onSequenceDeleted = async ({ schema, sequenceName }) => {
  await metadataStore.loadSequences(connStore.currentConnId, schema, true)
  ElMessage.success(`序列 ${schema}.${sequenceName} 已删除`)
}

// 展开 schema 与其下 sequences 节点
const expandSchemaAndSequences = (schemaName) => {
  if (!treeRef.value) return
  // 找到对应 schema 节点
  const root = treeRef.value.getNode('root')
  if (!root) return
  const schemaNode = root.childNodes.find(n => n.data?.schema === schemaName)
  if (!schemaNode) return
  // 展开 schema
  if (!schemaNode.expanded) schemaNode.expand()
  // 等待子节点加载后展开 sequences
  setTimeout(() => {
    const seqNode = schemaNode.childNodes.find(n => n.data?.type === 'sequences')
    if (seqNode && !seqNode.expanded) seqNode.expand()
  }, 300)
}

// ==================== 刷新状态保留 ====================
const defaultExpandedKeys = ref([])

// 在刷新前保存展开节点、当前选中节点
const saveTreeState = () => {
  if (!treeRef.value) return
  try {
    const expanded = treeRef.value.getExpandedKeys ? treeRef.value.getExpandedKeys() : []
    const current = treeRef.value.getCurrentKey ? treeRef.value.getCurrentKey() : null
    sessionStorage.setItem(`pglink-tree-expanded-${connStore.currentConnId}`, JSON.stringify(expanded))
    if (current) {
      sessionStorage.setItem(`pglink-tree-current-${connStore.currentConnId}`, current)
    }
  } catch (e) {
    console.warn('保存树状态失败:', e)
  }
}

// 在刷新后恢复展开节点、当前选中节点
const restoreTreeState = async () => {
  if (!treeRef.value || !connStore.currentConnId) return
  try {
    const saved = sessionStorage.getItem(`pglink-tree-expanded-${connStore.currentConnId}`)
    const currentKey = sessionStorage.getItem(`pglink-tree-current-${connStore.currentConnId}`)
    if (saved) {
      const keys = JSON.parse(saved)
      // 等待节点全部展开完毕后再设置（异步）
      await nextTick()
      // Element Plus 的 el-tree 在 lazy 模式下，setExpandedKeys 会触发 loadNode
      if (treeRef.value.setExpandedKeys) {
        try {
          treeRef.value.setExpandedKeys(keys, true)
        } catch (e) {
          console.warn('setExpandedKeys 部分失败:', e)
        }
      }
      defaultExpandedKeys.value = keys
    }
    if (currentKey) {
      setTimeout(() => {
        try {
          treeRef.value?.setCurrentKey(currentKey)
        } catch {}
      }, 800)
    }
  } catch (e) {
    console.warn('恢复树状态失败:', e)
  }
}

// 刷新树 - 保留展开状态
const refreshTree = async () => {
  if (!connStore.currentConnId) return
  isRefreshing.value = true
  try {
    // 1) 保存刷新前的展开状态与当前选中
    saveTreeState()

    // 2) 清空元数据缓存
    metadataStore.clearCache()

    // 3) 重新加载树
    if (treeRef.value?.reload) {
      treeRef.value.reload()
    }

    // 4) 等待加载完成后恢复展开状态
    await nextTick()
    setTimeout(() => {
      restoreTreeState()
    }, 600)
  } finally {
    setTimeout(() => {
      isRefreshing.value = false
    }, 800)
  }
}

// 全局点击关闭右键菜单
const onDocumentClick = () => hideContextMenu()
onMounted(() => {
  document.addEventListener('click', onDocumentClick)
})
onBeforeUnmount(() => {
  document.removeEventListener('click', onDocumentClick)
})
</script>

<style scoped>
.database-tree {
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  flex: 1;
  min-height: 0;
}

.tree-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid #e4e7ed;
  flex-shrink: 0;
}

.tree-title {
  font-size: 14px;
  font-weight: 600;
  color: #303133;
}

.tree-content {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 8px 0;
  min-height: 0;
  scrollbar-width: thin;
  scrollbar-color: #c0c4cc transparent;
}

.tree-content::-webkit-scrollbar {
  width: 6px;
}

.tree-content::-webkit-scrollbar-track {
  background: transparent;
}

.tree-content::-webkit-scrollbar-thumb {
  background-color: #c0c4cc;
  border-radius: 3px;
}

.tree-content::-webkit-scrollbar-thumb:hover {
  background-color: #909399;
}

.tree-node {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  overflow: hidden;
  padding-right: 4px;
}

.node-icon {
  font-size: 16px;
  color: #909399;
  flex-shrink: 0;
}

.node-label {
  font-size: 13px;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}

.info-icon {
  font-size: 12px;
  color: #c0c4cc;
  cursor: pointer;
  flex-shrink: 0;
  opacity: 0;
  transition: opacity 0.2s, color 0.2s;
}

.tree-node:hover .info-icon {
  opacity: 1;
}

.info-icon:hover {
  color: #409eff;
}

/* Element Plus 树节点样式覆盖 */
:deep(.el-tree-node__content) {
  height: 28px;
  width: 100%;
  overflow: hidden;
}

:deep(.el-tree-node__label) {
  width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
}

/* 右键菜单 */
.context-menu {
  position: fixed;
  z-index: 9999;
  background: #fff;
  border: 1px solid #e4e7ed;
  border-radius: 4px;
  box-shadow: 0 2px 12px 0 rgba(0, 0, 0, 0.15);
  list-style: none;
  margin: 0;
  padding: 4px 0;
  min-width: 180px;
  font-size: 13px;
  user-select: none;
}

.context-menu li {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  cursor: pointer;
  color: #303133;
  transition: background 0.15s;
}

.context-menu li:hover {
  background: #f5f7fa;
  color: #409eff;
}

.context-menu li.is-danger {
  color: #f56c6c;
}

.context-menu li.is-danger:hover {
  background: #fef0f0;
  color: #f56c6c;
}

.context-menu li.is-disabled {
  color: #c0c4cc;
  cursor: not-allowed;
}

.context-menu li .el-icon {
  font-size: 14px;
}
</style>
