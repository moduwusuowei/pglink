/**
 * PgLink 错误码常量定义
 * 按模块分类：CONNECTION / SQL_EXEC / METADATA / SYSTEM / PARAM / AUTH / OPS
 */
export const ERROR_CODES = {
  // CONNECTION 1001-1008
  CONNECTION_UNREACHABLE: { code: 1001, category: 'CONNECTION', msg: '网络不通/主机无法访问' },
  CONNECTION_REFUSED: { code: 1002, category: 'CONNECTION', msg: '端口错误/连接被拒绝' },
  CONNECTION_TIMEOUT: { code: 1003, category: 'CONNECTION', msg: '连接超时' },
  AUTH_FAILED: { code: 1004, category: 'CONNECTION', msg: '认证失败/用户名或密码错误' },
  DATABASE_NOT_FOUND: { code: 1005, category: 'CONNECTION', msg: '数据库不存在' },
  SSL_FAILED: { code: 1006, category: 'CONNECTION', msg: 'SSL证书验证失败' },
  SSH_FAILED: { code: 1007, category: 'CONNECTION', msg: 'SSH隧道建立失败' },
  POOL_EXHAUSTED: { code: 1008, category: 'CONNECTION', msg: '连接池已满/无可用连接' },

  // SQL_EXEC 2001-2007
  SQL_SYNTAX_ERROR: { code: 2001, category: 'SQL_EXEC', msg: 'SQL语法错误' },
  SQL_PERMISSION_DENIED: { code: 2002, category: 'SQL_EXEC', msg: '权限不足' },
  SQL_TIMEOUT: { code: 2003, category: 'SQL_EXEC', msg: '执行超时' },
  SQL_CANCELLED: { code: 2004, category: 'SQL_EXEC', msg: '查询已取消' },
  SQL_MAX_ROWS: { code: 2005, category: 'SQL_EXEC', msg: '结果集超出行数限制' },
  SQL_TX_ERROR: { code: 2006, category: 'SQL_EXEC', msg: '事务状态错误' },
  SQL_DDL_CHECK: { code: 2007, category: 'SQL_EXEC', msg: 'DDL安全校验未通过' },

  // METADATA 3001-3009
  SCHEMA_NOT_FOUND: { code: 3001, category: 'METADATA', msg: '指定Schema不存在' },
  TABLE_NOT_FOUND: { code: 3002, category: 'METADATA', msg: '指定表不存在' },
  VIEW_NOT_FOUND: { code: 3003, category: 'METADATA', msg: '指定视图不存在' },
  FUNCTION_NOT_FOUND: { code: 3004, category: 'METADATA', msg: '指定函数不存在' },
  SEQUENCE_NOT_FOUND: { code: 3005, category: 'METADATA', msg: '指定序列不存在' },
  TRIGGER_NOT_FOUND: { code: 3006, category: 'METADATA', msg: '指定触发器不存在' },
  FK_NOT_FOUND: { code: 3007, category: 'METADATA', msg: '指定外键约束不存在' },
  TYPE_NOT_FOUND: { code: 3008, category: 'METADATA', msg: '指定类型不存在' },
  EXTENSION_NOT_FOUND: { code: 3009, category: 'METADATA', msg: '指定扩展不存在' },
  SEQUENCE_ALREADY_EXISTS: { code: 3010, category: 'METADATA', msg: '序列已存在' },
  SEQUENCE_HAS_DEPENDENCY: { code: 3011, category: 'METADATA', msg: '序列正被其他对象使用' },
  SEQUENCE_CURRNVAL_ERROR: { code: 3012, category: 'METADATA', msg: 'currval 尚未在当前会话定义' },

  // SYSTEM 4001-4006
  CONFIG_READ_ERROR: { code: 4001, category: 'SYSTEM', msg: '配置文件读写失败' },
  CRYPTO_ERROR: { code: 4002, category: 'SYSTEM', msg: '加密/解密失败' },
  INTERNAL_ERROR: { code: 4003, category: 'SYSTEM', msg: '内部服务异常' },
  CSV_EXPORT_SPACE: { code: 4004, category: 'SYSTEM', msg: 'CSV导出失败：磁盘空间不足' },
  CSV_EXPORT_PERMISSION: { code: 4005, category: 'SYSTEM', msg: 'CSV导出失败：路径不可写' },
  CSV_EXPORT_ENCODING: { code: 4006, category: 'SYSTEM', msg: 'CSV导出失败：编码错误' },

  // PARAM 5001-5003
  PARAM_MISSING: { code: 5001, category: 'PARAM', msg: '缺少必填参数' },
  PARAM_TYPE_ERROR: { code: 5002, category: 'PARAM', msg: '参数类型错误' },
  PARAM_INVALID: { code: 5003, category: 'PARAM', msg: '参数值不合法' },

  // AUTH 6001-6003
  AUTH_TOKEN_INVALID: { code: 6001, category: 'AUTH', msg: 'Token无效或未提供' },
  AUTH_TOKEN_EXPIRED: { code: 6002, category: 'AUTH', msg: 'Token已过期' },
  AUTH_SERVICE_ERROR: { code: 6003, category: 'AUTH', msg: '认证服务异常' },

  // OPS 7001-7004
  OPS_TERMINATE_FAILED: { code: 7001, category: 'OPS', msg: '会话终止失败' },
  OPS_ANALYZE_FAILED: { code: 7002, category: 'OPS', msg: 'ANALYZE执行失败' },
  OPS_FAVORITE_NOT_FOUND: { code: 7003, category: 'OPS', msg: '收藏脚本不存在' },
  OPS_HISTORY_CLEAN_FAILED: { code: 7004, category: 'OPS', msg: '历史记录清理失败' },
};

/**
 * 默认全局设置
 */
export const DEFAULT_SETTINGS = {
  defaultMaxRows: 1000,
  defaultPageSize: 50,
  historyMaxCount: 500,
  csvDelimiter: ',',
  longTextThreshold: 200,
  longTransactionThreshold: 60000,
  auth: { enabled: false },
};
