import request from '@/utils/request.js'

/**
 * 元数据查询API
 * 提供数据库Schema、表、视图、函数等元数据查询功能
 */
export const metadataApi = {
  /**
   * 获取Schema列表
   * @param {string} connId - 连接ID
   * @returns {Promise}
   */
  getSchemas: (connId) => request.get('/api/schema/list', { params: { connId } }),

  /**
   * 获取表列表
   * @param {string} connId - 连接ID
   * @param {string} schema - Schema名称
   * @returns {Promise}
   */
  getTables: (connId, schema) => request.get('/api/table/list', { params: { connId, schema } }),

  /**
   * 获取表元数据
   * @param {string} connId - 连接ID
   * @param {string} schema - Schema名称
   * @param {string} tableName - 表名
   * @returns {Promise}
   */
  getTableMeta: (connId, schema, tableName) => request.get('/api/table/meta', { params: { connId, schema, tableName } }),

  /**
   * 获取视图列表
   * @param {string} connId - 连接ID
   * @param {string} schema - Schema名称
   * @returns {Promise}
   */
  getViews: (connId, schema) => request.get('/api/view/list', { params: { connId, schema } }),

  /**
   * 获取视图元数据
   * @param {string} connId - 连接ID
   * @param {string} schema - Schema名称
   * @param {string} viewName - 视图名
   * @returns {Promise}
   */
  getViewMeta: (connId, schema, viewName) => request.get('/api/view/meta', { params: { connId, schema, viewName } }),

  /**
   * 获取函数/存储过程列表
   * @param {string} connId - 连接ID
   * @param {string} schema - Schema名称
   * @param {string} [type] - 类型过滤（function/procedure）
   * @returns {Promise}
   */
  getFunctions: (connId, schema, type) => request.get('/api/function/list', { params: { connId, schema, type } }),

  /**
   * 获取函数元数据
   * @param {string} connId - 连接ID
   * @param {string} schema - Schema名称
   * @param {string} functionName - 函数名
   * @returns {Promise}
   */
  getFunctionMeta: (connId, schema, functionName) => request.get('/api/function/meta', { params: { connId, schema, functionName } }),

  /**
   * 获取表索引
   * @param {string} connId - 连接ID
   * @param {string} schema - Schema名称
   * @param {string} tableName - 表名
   * @returns {Promise}
   */
  getIndexes: (connId, schema, tableName) => request.get('/api/table/index', { params: { connId, schema, tableName } }),

  /**
   * 获取序列列表
   * @param {string} connId - 连接ID
   * @param {string} schema - Schema名称
   * @returns {Promise}
   */
  getSequences: (connId, schema) => request.get('/api/sequence/list', { params: { connId, schema } }),

  /**
   * 获取序列元数据
   * @param {string} connId - 连接ID
   * @param {string} schema - Schema名称
   * @param {string} sequenceName - 序列名称
   * @returns {Promise}
   */
  getSequenceMeta: (connId, schema, sequenceName) => request.get('/api/sequence/meta', { params: { connId, schema, sequenceName } }),

  /**
   * 创建序列
   * @param {object} params - { connId, schema, sequenceName, start, increment, minValue, maxValue, cache, cycle, comment }
   * @returns {Promise}
   */
  createSequence: (params) => request.post('/api/sequence/create', params),

  /**
   * 删除序列
   * @param {object} params - { connId, schema, sequenceName, cascade }
   * @returns {Promise}
   */
  dropSequence: (params) => request.post('/api/sequence/drop', params),

  /**
   * 修改序列参数
   * @param {object} params - { connId, schema, sequenceName, increment, minValue, maxValue, cache, cycle, restart, comment }
   * @returns {Promise}
   */
  alterSequence: (params) => request.post('/api/sequence/alter', params),

  /**
   * 执行序列操作
   * @param {object} params - { connId, schema, sequenceName, action, value, isCalled }
   *   action: 'nextval' | 'setval' | 'currval'
   * @returns {Promise}
   */
  executeSequence: (params) => request.post('/api/sequence/execute', params),

  /**
   * 获取表触发器
   * @param {string} connId - 连接ID
   * @param {string} schema - Schema名称
   * @param {string} tableName - 表名
   * @returns {Promise}
   */
  getTriggers: (connId, schema, tableName) => request.get('/api/table/trigger', { params: { connId, schema, tableName } }),

  /**
   * 获取表外键
   * @param {string} connId - 连接ID
   * @param {string} schema - Schema名称
   * @param {string} tableName - 表名
   * @returns {Promise}
   */
  getForeignKeys: (connId, schema, tableName) => request.get('/api/table/foreign-key', { params: { connId, schema, tableName } }),

  /**
   * 获取扩展列表
   * @param {string} connId - 连接ID
   * @param {string} [type] - 类型过滤
   * @returns {Promise}
   */
  getExtensions: (connId, type) => request.get('/api/extension/list', { params: { connId, type } }),

  /**
   * 获取自定义类型列表
   * @param {string} connId - 连接ID
   * @param {string} schema - Schema名称
   * @param {string} [type] - 类型过滤
   * @returns {Promise}
   */
  getTypes: (connId, schema, type) => request.get('/api/type/list', { params: { connId, schema, type } })
}
