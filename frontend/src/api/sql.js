import request from '@/utils/request.js'

/**
 * SQL执行API
 * 提供SQL语句执行、分页查询、事务控制等功能
 */
export const sqlApi = {
  /**
   * 执行SQL语句
   * @param {Object} data
   * @param {string} data.connId - 连接ID
   * @param {string} data.sql - SQL语句
   * @param {number} [data.maxRows] - 最大返回行数
   * @returns {Promise}
   */
  run: (data) => request.post('/api/sql/run', data),

  /**
   * 分页执行SQL查询
   * @param {Object} data
   * @param {string} data.connId - 连接ID
   * @param {string} data.sql - SQL语句
   * @param {number} data.page - 页码（从1开始）
   * @param {number} data.pageSize - 每页大小
   * @returns {Promise}
   */
  runPaged: (data) => request.post('/api/sql/page', data),

  /**
   * 取消正在执行的SQL
   * @param {Object} data
   * @param {string} data.connId - 连接ID
   * @param {string} data.queryId - 查询ID
   * @returns {Promise}
   */
  cancel: (data) => request.post('/api/sql/cancel', data),

  /**
   * 开始事务
   * @param {string} connId - 连接ID
   * @returns {Promise}
   */
  beginTransaction: (connId) => request.post('/api/sql/transaction/begin', { connId }),

  /**
   * 提交事务
   * @param {string} connId - 连接ID
   * @returns {Promise}
   */
  commitTransaction: (connId) => request.post('/api/sql/transaction/commit', { connId }),

  /**
   * 回滚事务
   * @param {string} connId - 连接ID
   * @returns {Promise}
   */
  rollbackTransaction: (connId) => request.post('/api/sql/transaction/rollback', { connId })
}
