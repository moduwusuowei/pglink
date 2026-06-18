import request from '@/utils/request.js'

/**
 * 导出API
 * 提供查询结果导出功能
 */
export const exportApi = {
  /**
   * 导出为CSV格式
   * @param {Object} data
   * @param {string} data.connId - 连接ID
   * @param {string} data.sql - SQL语句
   * @param {string} [data.delimiter] - 分隔符（默认逗号）
   * @param {boolean} [data.header] - 是否包含表头
   * @returns {Promise<Blob>} - 返回Blob数据
   */
  exportCSV: (data) => request.post('/api/export/csv', data, { responseType: 'blob' })
}
