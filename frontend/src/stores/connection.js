import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { dbApi } from '@/api'

/**
 * 连接状态管理Store
 * 管理数据库连接列表、当前连接状态等
 */
export const useConnectionStore = defineStore('connection', () => {
  // ==================== State ====================
  // 连接列表
  const connections = ref([])
  // 当前选中的连接
  const currentConnection = ref(null)
  // 加载状态
  const loading = ref(false)
  // 连接状态映射（connId -> boolean）
  const connectionStatus = ref({})

  // ==================== Getters ====================
  // 连接列表（计算属性）
  const connectionList = computed(() => connections.value)

  // 当前连接ID
  const currentConnId = computed(() => currentConnection.value?.id)

  // 当前连接的数据库名
  const currentDatabase = computed(() => currentConnection.value?.database)

  // 是否有活动连接
  const hasActiveConnection = computed(() => !!currentConnection.value)

  // 当前连接的 PostgreSQL 主版本号（如 13、15、17），未连接或未获取时为 null
  const currentMajorVersion = computed(() => {
    const v = currentConnection.value?.majorVersion
    return typeof v === 'number' && v > 0 ? v : null
  })

  // 当前连接的完整版本字符串
  const currentServerVersion = computed(() => currentConnection.value?.serverVersion || null)

  // ==================== Actions ====================

  /**
   * 加载连接列表
   * 会自动恢复上次激活的连接（并重新建立后端连接池，因为后端连接池是进程级缓存）
   */
  async function loadConnections() {
    loading.value = true
    try {
      const res = await dbApi.list()
      connections.value = res.data || []

      // 从本地存储恢复当前连接
      const savedConnId = localStorage.getItem('pglink_current_connection')
      if (savedConnId) {
        const conn = connections.value.find(c => c.id === savedConnId)
        if (conn) {
          // 关键修复：必须调用 connect 让后端重建连接池
          // 否则后端 getPool(connId) 会返回 null，导致 metadata 查询失败
          try {
            const res = await dbApi.connect(savedConnId)
            if (res?.data) {
              if (res.data.serverVersion !== undefined) conn.serverVersion = res.data.serverVersion
              if (res.data.majorVersion !== undefined) conn.majorVersion = res.data.majorVersion
              conn.versionCheckedAt = Date.now()
            }
            currentConnection.value = conn
          } catch (err) {
            // 恢复失败（如连接信息过期），清空本地记录
            console.warn('[connection] 恢复历史连接失败:', err.message)
            localStorage.removeItem('pglink_current_connection')
            currentConnection.value = null
          }
        } else {
          // 保存的 connId 已不存在
          localStorage.removeItem('pglink_current_connection')
        }
      }
    } catch (error) {
      console.error('加载连接列表失败:', error)
      connections.value = []
    } finally {
      loading.value = false
    }
  }

  /**
   * 切换到指定连接
   * @param {string} id - 连接ID
   */
  async function switchConnection(id) {
    if (currentConnection.value?.id === id) return

    try {
      const res = await dbApi.connect(id)
      // 把后端返回的最新版本号/池状态合并到本地 conn（避免下次刷新才看到）
      const target = connections.value.find(c => c.id === id)
      if (target && res?.data) {
        if (res.data.serverVersion !== undefined) target.serverVersion = res.data.serverVersion
        if (res.data.majorVersion !== undefined) target.majorVersion = res.data.majorVersion
        target.versionCheckedAt = Date.now()
      }
      currentConnection.value = target || connections.value.find(c => c.id === id) || null
      // 保存到本地存储
      localStorage.setItem('pglink_current_connection', id)
    } catch (error) {
      console.error('切换连接失败:', error)
      throw error
    }
  }

  /**
   * 断开当前连接
   */
  async function disconnect() {
    if (!currentConnection.value) return

    try {
      await dbApi.disconnect(currentConnection.value.id)
    } catch (error) {
      console.error('断开连接失败:', error)
    } finally {
      currentConnection.value = null
      localStorage.removeItem('pglink_current_connection')
    }
  }

  /**
   * 添加新连接
   * @param {Object} data - 连接配置
   */
  async function addConnection(data) {
    const res = await dbApi.add(data)
    await loadConnections()
    return res.data
  }

  /**
   * 更新连接
   * @param {Object} data - 连接配置
   */
  async function updateConnection(data) {
    await dbApi.update(data)
    await loadConnections()
  }

  /**
   * 删除连接
   * @param {string} id - 连接ID
   */
  async function deleteConnection(id) {
    await dbApi.delete(id)
    if (currentConnection.value?.id === id) {
      currentConnection.value = null
      localStorage.removeItem('pglink_current_connection')
    }
    await loadConnections()
  }

  /**
   * 测试连接
   * @param {Object} data - 连接配置
   */
  async function testConnection(data) {
    return await dbApi.test(data)
  }

  /**
   * 设置连接状态
   * @param {string} connId - 连接ID
   * @param {boolean} status - 状态
   */
  function setConnectionStatus(connId, status) {
    connectionStatus.value[connId] = status
  }

  return {
    // State
    connections,
    currentConnection,
    loading,
    connectionStatus,
    // Getters
    connectionList,
    currentConnId,
    currentDatabase,
    currentMajorVersion,
    currentServerVersion,
    hasActiveConnection,
    // Actions
    loadConnections,
    switchConnection,
    disconnect,
    addConnection,
    updateConnection,
    deleteConnection,
    testConnection,
    setConnectionStatus
  }
})
