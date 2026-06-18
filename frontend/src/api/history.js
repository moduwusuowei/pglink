import request from '@/utils/request.js'

/**
 * SQL历史与收藏API
 * 提供SQL执行历史记录和收藏管理功能
 */
export const historyApi = {
  /**
   * 获取SQL执行历史
   * @param {Object} params
   * @param {string} params.connId - 连接ID
   * @param {number} [params.limit] - 返回数量限制
   * @param {number} [params.offset] - 偏移量
   * @returns {Promise}
   */
  getHistory: (params) => request.get('/api/sql/history', { params }),

  /**
   * 清空SQL执行历史
   * @param {Object} params
   * @param {string} [params.connId] - 连接ID（不传则清空所有）
   * @returns {Promise}
   */
  clearHistory: (params) => request.delete('/api/sql/history', { params }),

  /**
   * 添加收藏
   * @param {Object} data
   * @param {string} data.connId - 连接ID
   * @param {string} data.name - 收藏名称
   * @param {string} data.sql - SQL语句
   * @param {string} [data.description] - 描述
   * @returns {Promise}
   */
  addFavorite: (data) => request.post('/api/sql/favorite', data),

  /**
   * 更新收藏
   * @param {Object} data
   * @param {string} data.id - 收藏ID
   * @param {string} [data.name] - 收藏名称
   * @param {string} [data.sql] - SQL语句
   * @param {string} [data.description] - 描述
   * @returns {Promise}
   */
  updateFavorite: (data) => request.put('/api/sql/favorite', data),

  /**
   * 获取收藏列表
   * @param {Object} params
   * @param {string} [params.connId] - 连接ID
   * @returns {Promise}
   */
  getFavorites: (params) => request.get('/api/sql/favorite', { params }),

  /**
   * 删除收藏
   * @param {string} id - 收藏ID
   * @returns {Promise}
   */
  deleteFavorite: (id) => request.delete('/api/sql/favorite', { params: { id } })
}
