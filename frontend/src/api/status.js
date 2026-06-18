import request from '@/utils/request.js'

/**
 * 运维监控API
 * 提供数据库会话、锁、长事务等运维监控功能
 */
export const statusApi = {
  /**
   * 获取会话列表
   * @param {string} connId - 连接ID
   * @returns {Promise}
   */
  getSessions: (connId) => request.get('/api/status/session', { params: { connId } }),

  /**
   * 终止会话
   * @param {string} connId - 连接ID
   * @param {number} pid - 进程ID
   * @returns {Promise}
   */
  terminateSession: (connId, pid) => request.post('/api/status/session/terminate', { connId, pid }),

  /**
   * 获取锁信息
   * @param {string} connId - 连接ID
   * @returns {Promise}
   */
  getLocks: (connId) => request.get('/api/status/locks', { params: { connId } }),

  /**
   * 获取长事务
   * @param {string} connId - 连接ID
   * @param {number} [threshold] - 阈值（毫秒）
   * @returns {Promise}
   */
  getLongTransactions: (connId, threshold) => request.get('/api/status/long-transactions', { params: { connId, threshold } }),

  /**
   * 获取连接池信息
   * @param {string} connId - 连接ID
   * @returns {Promise}
   */
  getPoolInfo: (connId) => request.get('/api/status/pool', { params: { connId } }),

  /**
   * 分析表（ANALYZE）
   * @param {string} connId - 连接ID
   * @param {string} schema - Schema名称
   * @param {string} tableName - 表名
   * @returns {Promise}
   */
  analyzeTable: (connId, schema, tableName) => request.post('/api/status/analyze', { connId, schema, tableName }),

  /**
   * 获取数据库信息
   * @param {string} connId - 连接ID
   * @returns {Promise}
   */
  getDatabaseInfo: (connId) => request.get('/api/status/info', { params: { connId } })
}
