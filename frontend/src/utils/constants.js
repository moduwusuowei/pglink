/**
 * 错误码映射（与后端对应）
 */
export const ERROR_CODES = {
  // 成功
  SUCCESS: 0,
  // 通用错误
  UNKNOWN_ERROR: 1000,
  INVALID_PARAMS: 1001,
  UNAUTHORIZED: 1002,
  FORBIDDEN: 1003,
  NOT_FOUND: 1004,
  // 数据库连接错误
  DB_CONNECTION_FAILED: 2001,
  DB_NOT_FOUND: 2002,
  DB_ALREADY_EXISTS: 2003,
  // SQL执行错误
  SQL_SYNTAX_ERROR: 3001,
  SQL_EXECUTION_ERROR: 3002,
  SQL_TIMEOUT: 3003,
  // 元数据错误
  METADATA_FETCH_ERROR: 4001,
  OBJECT_NOT_FOUND: 4002
}

/**
 * 错误码对应的消息
 */
export const ERROR_MESSAGES = {
  [ERROR_CODES.UNKNOWN_ERROR]: '未知错误',
  [ERROR_CODES.INVALID_PARAMS]: '参数错误',
  [ERROR_CODES.UNAUTHORIZED]: '未授权',
  [ERROR_CODES.FORBIDDEN]: '禁止访问',
  [ERROR_CODES.NOT_FOUND]: '资源不存在',
  [ERROR_CODES.DB_CONNECTION_FAILED]: '数据库连接失败',
  [ERROR_CODES.DB_NOT_FOUND]: '数据库不存在',
  [ERROR_CODES.DB_ALREADY_EXISTS]: '数据库已存在',
  [ERROR_CODES.SQL_SYNTAX_ERROR]: 'SQL语法错误',
  [ERROR_CODES.SQL_EXECUTION_ERROR]: 'SQL执行错误',
  [ERROR_CODES.SQL_TIMEOUT]: 'SQL执行超时',
  [ERROR_CODES.METADATA_FETCH_ERROR]: '获取元数据失败',
  [ERROR_CODES.OBJECT_NOT_FOUND]: '对象不存在'
}

/**
 * 默认配置
 */
export const DEFAULT_CONFIG = {
  // 默认最大返回行数
  defaultMaxRows: 1000,
  // 默认分页大小
  defaultPageSize: 50,
  // 历史记录最大数量
  historyMaxCount: 500,
  // CSV分隔符
  csvDelimiter: ',',
  // 长文本截断阈值
  longTextThreshold: 200,
  // 长事务阈值（毫秒）
  longTransactionThreshold: 60000
}

/**
 * 数据库对象类型图标映射
 */
export const OBJECT_ICONS = {
  // 连接
  connection: 'Link',
  // Schema
  schema: 'Folder',
  // 表
  table: 'Grid',
  // 视图
  view: 'View',
  // 函数
  function: 'Coin',
  // 存储过程
  procedure: 'VideoPlay',
  // 触发器
  trigger: 'Bell',
  // 索引
  index: 'DocumentCopy',
  // 序列
  sequence: 'Sort',
  // 外键
  foreignKey: 'Connection',
  // 扩展
  extension: 'Box',
  // 类型
  type: 'Collection',
  // 列
  column: 'Minus',
  // 主键
  primaryKey: 'Key',
  // 约束
  constraint: 'Lock'
}

/**
 * SQL关键字高亮颜色（用于结果展示）
 */
export const SQL_KEYWORDS = [
  'SELECT', 'INSERT', 'UPDATE', 'DELETE', 'FROM', 'WHERE', 'AND', 'OR',
  'JOIN', 'LEFT', 'RIGHT', 'INNER', 'OUTER', 'ON', 'GROUP', 'BY',
  'ORDER', 'HAVING', 'LIMIT', 'OFFSET', 'UNION', 'ALL', 'DISTINCT',
  'CREATE', 'DROP', 'ALTER', 'TABLE', 'INDEX', 'VIEW', 'FUNCTION',
  'TRIGGER', 'SEQUENCE', 'DATABASE', 'SCHEMA', 'VALUES', 'SET',
  'BEGIN', 'COMMIT', 'ROLLBACK', 'TRANSACTION'
]

/**
 * 编辑器主题配置
 */
export const EDITOR_THEMES = {
  light: 'light',
  dark: 'dark'
}

/**
 * 本地存储键名
 */
export const STORAGE_KEYS = {
  // 连接列表
  CONNECTIONS: 'pglink_connections',
  // 设置
  SETTINGS: 'pglink_settings',
  // Token
  TOKEN: 'pglink_token',
  // 当前连接ID
  CURRENT_CONNECTION: 'pglink_current_connection'
}
