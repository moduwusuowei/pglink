/**
 * 数据导出工具
 * 提供 CSV / JSON / SQL 格式的纯前端导出能力
 */

/**
 * 转义 CSV 字段
 * - 用双引号包裹
 * - 字段中的双引号转义为两个双引号
 * - 对象/数组序列化为 JSON 字符串
 */
function escapeCSV(value, delimiter = ',') {
  if (value === null || value === undefined) {
    return ''
  }
  let str
  if (typeof value === 'object') {
    try {
      str = JSON.stringify(value)
    } catch {
      str = String(value)
    }
  } else {
    str = String(value)
  }
  // 添加 UTF-8 BOM 以便 Excel 正确显示中文
  if (str.includes('"') || str.includes(delimiter) || str.includes('\n') || str.includes('\r')) {
    return '"' + str.replace(/"/g, '""') + '"'
  }
  return str
}

/**
 * 导出为 CSV 字符串
 * @param {Array<Object>} rows - 数据行
 * @param {Array<{name: string}>} columns - 列定义
 * @param {string} delimiter - 分隔符，默认逗号
 * @returns {string} - CSV 文本（带 UTF-8 BOM）
 */
export function buildCSV(rows, columns, delimiter = ',') {
  const header = columns.map((c) => escapeCSV(c.name, delimiter)).join(delimiter)
  const body = rows
    .map((row) => columns.map((c) => escapeCSV(row[c.name], delimiter)).join(delimiter))
    .join('\r\n')
  return '\uFEFF' + header + '\r\n' + body
}

/**
 * 导出为 JSON 字符串
 */
export function buildJSON(rows, columns) {
  const data = rows.map((row) => {
    const obj = {}
    columns.forEach((c) => {
      obj[c.name] = row[c.name]
    })
    return obj
  })
  return JSON.stringify(data, null, 2)
}

/**
 * 导出为 INSERT SQL 脚本
 */
export function buildInsertSQL(rows, columns, tableName = 'exported_table') {
  if (rows.length === 0) return '-- 暂无数据'

  const colNames = columns.map((c) => `"${c.name}"`).join(', ')
  const lines = [`-- 共 ${rows.length} 行`, `-- 表名: ${tableName}`, '']

  rows.forEach((row, idx) => {
    const values = columns
      .map((c) => {
        const v = row[c.name]
        if (v === null || v === undefined) return 'NULL'
        if (typeof v === 'number') return String(v)
        if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE'
        return `'${String(v).replace(/'/g, "''")}'`
      })
      .join(', ')
    lines.push(`INSERT INTO ${tableName} (${colNames}) VALUES (${values});`)
  })

  return lines.join('\n')
}

/**
 * 触发浏览器下载
 */
export function downloadFile(content, fileName, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  // 释放 URL
  setTimeout(() => URL.revokeObjectURL(url), 100)
}

/**
 * 导出为 CSV 文件
 */
export function exportToCSV(rows, columns, fileName = 'export.csv', delimiter = ',') {
  const csv = buildCSV(rows, columns, delimiter)
  downloadFile(csv, fileName, 'text/csv;charset=utf-8')
}

/**
 * 导出为 JSON 文件
 */
export function exportToJSON(rows, columns, fileName = 'export.json') {
  const json = buildJSON(rows, columns)
  downloadFile(json, fileName, 'application/json;charset=utf-8')
}

/**
 * 导出为 INSERT SQL 脚本
 */
export function exportToSQL(rows, columns, fileName = 'export.sql', tableName) {
  const sql = buildInsertSQL(rows, columns, tableName)
  downloadFile(sql, fileName, 'application/sql;charset=utf-8')
}

/**
 * 生成时间戳文件名后缀
 */
export function getTimestampSuffix() {
  const d = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return (
    d.getFullYear() +
    pad(d.getMonth() + 1) +
    pad(d.getDate()) +
    '_' +
    pad(d.getHours()) +
    pad(d.getMinutes()) +
    pad(d.getSeconds())
  )
}
