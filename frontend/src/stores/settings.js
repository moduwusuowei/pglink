import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { settingsApi } from '@/api'
import { DEFAULT_CONFIG } from '@/utils/constants.js'

/**
 * 全局设置管理Store
 * 管理系统设置、用户偏好等
 */
export const useSettingsStore = defineStore('settings', () => {
  // ==================== State ====================
  // 设置对象
  const settings = ref({
    // 默认最大返回行数
    defaultMaxRows: DEFAULT_CONFIG.defaultMaxRows,
    // 默认分页大小
    defaultPageSize: DEFAULT_CONFIG.defaultPageSize,
    // 历史记录最大数量
    historyMaxCount: DEFAULT_CONFIG.historyMaxCount,
    // CSV分隔符
    csvDelimiter: DEFAULT_CONFIG.csvDelimiter,
    // 长文本截断阈值
    longTextThreshold: DEFAULT_CONFIG.longTextThreshold,
    // 长事务阈值（毫秒）
    longTransactionThreshold: DEFAULT_CONFIG.longTransactionThreshold,
    // 认证配置
    auth: { enabled: false },
    // 编辑器设置
    editor: {
      theme: 'light',
      fontSize: 14,
      tabSize: 2,
      wordWrap: true
    }
  })

  // 加载状态
  const loading = ref(false)

  // ==================== Getters ====================
  // 是否启用认证
  const isAuthEnabled = computed(() => settings.value.auth?.enabled || false)

  // 编辑器主题
  const editorTheme = computed(() => settings.value.editor?.theme || 'light')

  // ==================== Actions ====================

  /**
   * 加载系统设置
   */
  async function loadSettings() {
    loading.value = true
    try {
      const res = await settingsApi.get()
      if (res.data) {
        settings.value = { ...settings.value, ...res.data }
      }
      // 同时从本地存储加载编辑器设置
      const localEditorSettings = localStorage.getItem('pglink_editor_settings')
      if (localEditorSettings) {
        settings.value.editor = { ...settings.value.editor, ...JSON.parse(localEditorSettings) }
      }
    } catch (error) {
      console.error('加载设置失败:', error)
      // 使用默认设置
    } finally {
      loading.value = false
    }
  }

  /**
   * 保存系统设置
   * @param {Object} data - 设置数据
   */
  async function saveSettings(data) {
    try {
      await settingsApi.update(data)
      settings.value = { ...settings.value, ...data }
      return true
    } catch (error) {
      console.error('保存设置失败:', error)
      throw error
    }
  }

  /**
   * 更新本地编辑器设置
   * @param {Object} editorSettings - 编辑器设置
   */
  function updateEditorSettings(editorSettings) {
    settings.value.editor = { ...settings.value.editor, ...editorSettings }
    localStorage.setItem('pglink_editor_settings', JSON.stringify(settings.value.editor))
  }

  /**
   * 获取最大返回行数
   * @returns {number}
   */
  function getMaxRows() {
    return settings.value.defaultMaxRows || DEFAULT_CONFIG.defaultMaxRows
  }

  /**
   * 获取分页大小
   * @returns {number}
   */
  function getPageSize() {
    return settings.value.defaultPageSize || DEFAULT_CONFIG.defaultPageSize
  }

  /**
   * 获取CSV分隔符
   * @returns {string}
   */
  function getCSVDelimiter() {
    return settings.value.csvDelimiter || DEFAULT_CONFIG.csvDelimiter
  }

  return {
    // State
    settings,
    loading,
    // Getters
    isAuthEnabled,
    editorTheme,
    // Actions
    loadSettings,
    saveSettings,
    updateEditorSettings,
    getMaxRows,
    getPageSize,
    getCSVDelimiter
  }
})
