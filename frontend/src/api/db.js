import request from '@/utils/request.js'

/**
 * 连接管理API
 * 提供数据库连接的增删改查、测试连接、连接/断开等操作
 */
export const dbApi = {
  /**
   * 添加数据库连接
   * @param {Object} data - 连接配置
   * @param {string} data.name - 连接名称
   * @param {string} data.host - 主机地址
   * @param {number} data.port - 端口号
   * @param {string} data.database - 数据库名
   * @param {string} data.user - 用户名
   * @param {string} data.password - 密码
   * @param {string} [data.sslMode] - SSL模式
   * @returns {Promise}
   */
  add: (data) => request.post('/api/db/add', data),

  /**
   * 更新数据库连接
   * @param {Object} data - 连接配置（需包含id）
   * @returns {Promise}
   */
  update: (data) => request.put('/api/db/update', data),

  /**
   * 删除数据库连接
   * @param {string} id - 连接ID
   * @returns {Promise}
   */
  delete: (id) => request.delete('/api/db/delete', { params: { id } }),

  /**
   * 获取连接列表
   * @returns {Promise}
   */
  list: () => request.get('/api/db/list'),

  /**
   * 测试连接
   * @param {Object} data - 连接配置
   * @returns {Promise}
   */
  test: (data) => request.post('/api/db/test', data),

  /**
   * 连接数据库
   * @param {string} id - 连接ID
   * @returns {Promise}
   */
  connect: (id) => request.post('/api/db/connect', { id }),

  /**
   * 断开数据库连接
   * @param {string} id - 连接ID
   * @returns {Promise}
   */
  disconnect: (id) => request.post('/api/db/disconnect', { id })
}
