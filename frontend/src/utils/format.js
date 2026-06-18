import { format } from 'sql-formatter'

/**
 * 格式化SQL语句
 * @param {string} sql - 原始SQL语句
 * @param {Object} options - 格式化选项
 * @returns {string} - 格式化后的SQL
 */
export function formatSQL(sql, options = {}) {
  if (!sql || typeof sql !== 'string') {
    return ''
  }

  try {
    const defaultOptions = {
      language: 'postgresql',
      keywordCase: 'upper',
      indentStyle: 'standard',
      tabWidth: 2,
      useTabs: false,
      ...options
    }

    return format(sql.trim(), defaultOptions)
  } catch (error) {
    console.error('SQL格式化失败:', error)
    // 格式化失败时返回原始SQL
    return sql
  }
}

/**
 * 压缩SQL（去除多余空白）
 * @param {string} sql - 原始SQL
 * @returns {string} - 压缩后的SQL
 */
export function minifySQL(sql) {
  if (!sql) return ''
  return sql
    .replace(/\s+/g, ' ')
    .replace(/\s*([,();])\s*/g, '$1')
    .trim()
}

/**
 * 提取SQL语句中的表名
 * @param {string} sql - SQL语句
 * @returns {string[]} - 表名数组
 */
export function extractTableNames(sql) {
  if (!sql) return []

  const tables = []
  const upperSql = sql.toUpperCase()

  // 匹配 FROM 子句
  const fromRegex = /FROM\s+(\w+)(?:\s*\.\s*(\w+))?/gi
  let match
  while ((match = fromRegex.exec(sql)) !== null) {
    const tableName = match[2] || match[1]
    if (tableName && !tables.includes(tableName)) {
      tables.push(tableName)
    }
  }

  // 匹配 JOIN 子句
  const joinRegex = /JOIN\s+(\w+)(?:\s*\.\s*(\w+))?/gi
  while ((match = joinRegex.exec(sql)) !== null) {
    const tableName = match[2] || match[1]
    if (tableName && !tables.includes(tableName)) {
      tables.push(tableName)
    }
  }

  // 匹配 INTO 子句（INSERT）
  const intoRegex = /INTO\s+(\w+)(?:\s*\.\s*(\w+))?/gi
  while ((match = intoRegex.exec(sql)) !== null) {
    const tableName = match[2] || match[1]
    if (tableName && !tables.includes(tableName)) {
      tables.push(tableName)
    }
  }

  // 匹配 UPDATE 子句
  const updateRegex = /UPDATE\s+(\w+)(?:\s*\.\s*(\w+))?/gi
  while ((match = updateRegex.exec(sql)) !== null) {
    const tableName = match[2] || match[1]
    if (tableName && !tables.includes(tableName)) {
      tables.push(tableName)
    }
  }

  return tables
}

/**
 * 判断SQL类型
 * @param {string} sql - SQL语句
 * @returns {string} - SQL类型：SELECT/INSERT/UPDATE/DELETE/DDL/DCL/OTHER
 */
export function getSQLType(sql) {
  if (!sql) return 'OTHER'

  const upperSql = sql.trim().toUpperCase()

  if (upperSql.startsWith('SELECT')) return 'SELECT'
  if (upperSql.startsWith('INSERT')) return 'INSERT'
  if (upperSql.startsWith('UPDATE')) return 'UPDATE'
  if (upperSql.startsWith('DELETE')) return 'DELETE'

  // DDL
  if (/^(CREATE|DROP|ALTER|TRUNCATE)\s+/i.test(upperSql)) return 'DDL'

  // DCL
  if (/^(GRANT|REVOKE)\s+/i.test(upperSql)) return 'DCL'

  // TCL
  if (/^(BEGIN|COMMIT|ROLLBACK|SAVEPOINT)\s+/i.test(upperSql)) return 'TCL'

  return 'OTHER'
}

/**
 * 格式化数字（添加千分位）
 * @param {number} num - 数字
 * @returns {string}
 */
export function formatNumber(num) {
  if (num === null || num === undefined) return '-'
  return num.toLocaleString('zh-CN')
}

/**
 * 格式化文件大小
 * @param {number} bytes - 字节数
 * @returns {string}
 */
export function formatFileSize(bytes) {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

/**
 * 格式化持续时间
 * @param {number} ms - 毫秒数
 * @returns {string}
 */
export function formatDuration(ms) {
  if (ms < 1000) {
    return ms.toFixed(0) + ' ms'
  }
  if (ms < 60000) {
    return (ms / 1000).toFixed(2) + ' s'
  }
  const minutes = Math.floor(ms / 60000)
  const seconds = ((ms % 60000) / 1000).toFixed(1)
  return `${minutes}m ${seconds}s`
}
