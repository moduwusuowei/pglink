import { defineStore } from 'pinia'
import { ref, computed, watch } from 'vue'

const STORAGE_KEY = 'pglink.editor.tabs'

function loadPersistedState() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const data = JSON.parse(raw)
    if (!data || !Array.isArray(data.tabs) || data.tabs.length === 0) return null
    return data
  } catch {
    return null
  }
}

function persistState(state) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // 忽略存储失败
  }
}

/**
 * 编辑器状态管理Store
 * 管理SQL编辑器标签页、SQL内容、执行结果等
 */
export const useEditorStore = defineStore('editor', () => {
  // ==================== State ====================
  const persisted = loadPersistedState()
  // 标签页列表
  const tabs = ref(
    persisted?.tabs?.map((t) => ({
      id: t.id,
      name: t.name || '未命名',
      sql: t.sql || '',
      result: null,
    })) || [{ id: 1, name: '未命名', sql: '', result: null }]
  )
  // 当前激活的标签页ID（若持久化的 activeTabId 不存在则回退到第一个）
  const _persistedActive = persisted?.activeTabId
  const _activeValid = _persistedActive && tabs.value.find((t) => t.id === _persistedActive)
  const activeTabId = ref(_activeValid ? _persistedActive : tabs.value[0].id)
  // 标签页计数器（用于生成唯一ID）
  const tabCounter = ref(persisted?.tabCounter || (tabs.value.length > 0 ? Math.max(...tabs.value.map((t) => t.id)) : 1))
  // 执行状态
  const executing = ref(false)
  // 执行进度
  const executionProgress = ref(0)

  // 持久化：tabs/activeTabId/tabCounter（不持久化 result，避免大体积 + 过时数据）
  watch(
    [tabs, activeTabId, tabCounter],
    () => {
      persistState({
        tabs: tabs.value.map((t) => ({ id: t.id, name: t.name, sql: t.sql })),
        activeTabId: activeTabId.value,
        tabCounter: tabCounter.value,
      })
    },
    { deep: true }
  )

  // ==================== Getters ====================
  // 当前激活的标签页
  const activeTab = computed(() => tabs.value.find(t => t.id === activeTabId.value))

  // 当前标签页的SQL内容
  const activeSql = computed(() => activeTab.value?.sql || '')

  // 当前标签页的执行结果
  const activeResult = computed(() => activeTab.value?.result)

  // 标签页数量
  const tabCount = computed(() => tabs.value.length)

  // ==================== Actions ====================

  /**
   * 添加新标签页
   * @param {Object} options - 可选配置
   * @param {string} [options.name] - 标签页名称
   * @param {string} [options.sql] - 初始SQL内容
   */
  function addTab(options = {}) {
    tabCounter.value++
    const newTab = {
      id: tabCounter.value,
      name: options.name || '未命名',
      sql: options.sql || '',
      result: null
    }
    tabs.value.push(newTab)
    activeTabId.value = newTab.id
    return newTab.id
  }

  /**
   * 关闭标签页
   * @param {number} id - 标签页ID
   */
  function closeTab(id) {
    const index = tabs.value.findIndex(t => t.id === id)
    if (index === -1) return

    tabs.value.splice(index, 1)

    // 如果关闭的是当前激活的标签页，切换到相邻标签页
    if (activeTabId.value === id) {
      if (tabs.value.length === 0) {
        // 如果没有标签页了，创建一个新的
        addTab()
      } else {
        // 切换到前一个或后一个标签页
        const newIndex = Math.max(0, index - 1)
        activeTabId.value = tabs.value[newIndex]?.id
      }
    }
  }

  /**
   * 关闭当前标签页之外的全部标签页
   * @param {number} id - 当前标签页ID
   */
  function closeOtherTabs(id) {
    const keep = tabs.value.find((t) => t.id === id)
    if (!keep) return
    tabs.value = [keep]
    activeTabId.value = keep.id
  }

  /**
   * 关闭指定标签页右侧的所有标签页
   * @param {number} id - 标签页ID
   */
  function closeRightTabs(id) {
    const index = tabs.value.findIndex((t) => t.id === id)
    if (index === -1 || index === tabs.value.length - 1) return
    const before = tabs.value.slice(0, index + 1)
    const wasActiveRemoved = before.find((t) => t.id === activeTabId.value) === undefined
    tabs.value = before
    if (wasActiveRemoved) {
      activeTabId.value = before[before.length - 1].id
    }
  }

  /**
   * 关闭指定标签页左侧的所有标签页
   * @param {number} id - 标签页ID
   */
  function closeLeftTabs(id) {
    const index = tabs.value.findIndex((t) => t.id === id)
    if (index <= 0) return
    const after = tabs.value.slice(index)
    const wasActiveRemoved = after.find((t) => t.id === activeTabId.value) === undefined
    tabs.value = after
    if (wasActiveRemoved) {
      activeTabId.value = after[0].id
    }
  }

  /**
   * 设置当前激活的标签页
   * @param {number} id - 标签页ID
   */
  function setActiveTab(id) {
    const tab = tabs.value.find(t => t.id === id)
    if (tab) {
      activeTabId.value = id
    }
  }

  /**
   * 更新标签页的SQL内容
   * @param {number} id - 标签页ID
   * @param {string} sql - SQL内容
   */
  function updateTabSql(id, sql) {
    const tab = tabs.value.find(t => t.id === id)
    if (tab) {
      tab.sql = sql
    }
  }

  /**
   * 设置标签页的执行结果
   * @param {number} id - 标签页ID
   * @param {Object} result - 执行结果
   */
  function setTabResult(id, result) {
    const tab = tabs.value.find(t => t.id === id)
    if (tab) {
      tab.result = result
      // 根据SQL自动命名标签页
      if (tab.name === '未命名' && result.sql) {
        const firstLine = result.sql.split('\n')[0].trim()
        tab.name = firstLine.slice(0, 20) || '查询'
      }
    }
  }

  /**
   * 重命名标签页
   * @param {number} id - 标签页ID
   * @param {string} name - 新名称
   */
  function renameTab(id, name) {
    const tab = tabs.value.find(t => t.id === id)
    if (tab) {
      tab.name = name
    }
  }

  /**
   * 清空标签页的执行结果
   * @param {number} id - 标签页ID
   */
  function clearTabResult(id) {
    const tab = tabs.value.find(t => t.id === id)
    if (tab) {
      tab.result = null
    }
  }

  /**
   * 设置执行状态
   * @param {boolean} status - 执行状态
   */
  function setExecuting(status) {
    executing.value = status
    if (!status) {
      executionProgress.value = 0
    }
  }

  /**
   * 设置执行进度
   * @param {number} progress - 进度值（0-100）
   */
  function setExecutionProgress(progress) {
    executionProgress.value = progress
  }

  /**
   * 获取选中的SQL（如果编辑器支持选中文本）
   * @returns {string|null}
   */
  function getSelectedSql() {
    // 这里可以通过CodeMirror实例获取选中的文本
    // 暂时返回null，需要在组件中实现
    return null
  }

  return {
    // State
    tabs,
    activeTabId,
    executing,
    executionProgress,
    // Getters
    activeTab,
    activeSql,
    activeResult,
    tabCount,
    // Actions
    addTab,
    closeTab,
    closeOtherTabs,
    closeRightTabs,
    closeLeftTabs,
    setActiveTab,
    updateTabSql,
    setTabResult,
    renameTab,
    clearTabResult,
    setExecuting,
    setExecutionProgress,
    getSelectedSql
  }
})
