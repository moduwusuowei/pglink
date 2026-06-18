import request from '@/utils/request.js'

/**
 * 设置API
 * 提供系统设置管理功能
 */
export const settingsApi = {
  /**
   * 获取系统设置
   * @returns {Promise}
   */
  get: () => request.get('/api/settings'),

  /**
   * 更新系统设置
   * @param {Object} data - 设置项
   * @param {number} [data.defaultMaxRows] - 默认最大返回行数
   * @param {number} [data.defaultPageSize] - 默认分页大小
   * @param {number} [data.historyMaxCount] - 历史记录最大数量
   * @param {string} [data.csvDelimiter] - CSV分隔符
   * @param {number} [data.longTextThreshold] - 长文本截断阈值
   * @param {number} [data.longTransactionThreshold] - 长事务阈值
   * @param {Object} [data.auth] - 认证配置
   * @returns {Promise}
   */
  update: (data) => request.put('/api/settings', data)
}
