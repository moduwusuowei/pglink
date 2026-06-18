/**
 * SQL 执行引擎
 * 封装 SQL 查询执行逻辑，支持超时控制、行数限制、事务管理
 */
import pg from 'pg';
import { decrypt } from '../utils/crypto.js';
import { ERROR_CODES } from '../utils/constants.js';

/**
 * 执行 SQL 查询
 * @param {pg.Pool|pg.Client} poolOrClient - 连接池或客户端
 * @param {string} sql - SQL 语句
 * @param {object} [options] - 执行选项
 * @param {number} [options.maxRows=1000] - 最大返回行数
 * @param {number} [options.timeout=60000] - 超时时间（毫秒）
 * @param {Array} [options.params] - 参数化查询参数
 * @returns {Promise<object>} 执行结果 { rows, rowCount, duration, fields }
 */
export async function executeQuery(poolOrClient, sql, options = {}) {
  const { maxRows = 1000, timeout = 60000, params = [] } = options;
  const startTime = Date.now();

  // 设置语句超时
  let client;
  let needRelease = false;

  try {
    // 如果传入的是 Pool，获取一个客户端
    if (poolOrClient instanceof pg.Pool) {
      client = await poolOrClient.connect();
      needRelease = true;
    } else {
      client = poolOrClient;
    }

    // 设置超时
    await client.query(`SET statement_timeout = ${timeout}`);

    // 执行查询
    const result = await client.query(sql, params);
    const duration = Date.now() - startTime;

    // 检查行数限制
    if (result.rows && result.rows.length > maxRows) {
      result.rows = result.rows.slice(0, maxRows);
      result.truncated = true;
    }

    // 提取字段信息
    const fields = result.fields
      ? result.fields.map((f) => ({ name: f.name, dataTypeID: f.dataTypeID }))
      : [];

    return {
      rows: result.rows || [],
      rowCount: result.rowCount || 0,
      duration,
      fields,
      truncated: result.truncated || false,
    };
  } catch (err) {
    const duration = Date.now() - startTime;

    // 映射 PostgreSQL 错误到自定义错误码
    const mappedError = mapPgError(err);

    return {
      success: false,
      error: mappedError,
      duration,
      rows: [],
      rowCount: 0,
    };
  } finally {
    if (needRelease && client) {
      client.release();
    }
  }
}

/**
 * 执行 SQL 并返回客户端（用于事务场景）
 * @param {pg.Pool} pool - 连接池
 * @returns {Promise<{client: pg.Client, release: function}>}
 */
export async function getClient(pool) {
  const client = await pool.connect();
  return {
    client,
    release: () => client.release(),
  };
}

/**
 * 拆分 SQL 文本为单条语句
 * 处理字符串字面量（'...'）、美元引号字符串（$tag$...$tag$）、行注释（--）与块注释（/* ... *\/）
 * @param {string} input - 完整 SQL 文本
 * @returns {string[]} - 单条语句数组（已 trim）
 */
export function splitSqlStatements(input) {
  if (!input || typeof input !== 'string') return [];
  const stmts = [];
  let buf = '';
  let i = 0;
  const len = input.length;
  let inSingle = false;        // ' string
  let inDouble = false;        // " identifier
  let inLineComment = false;   // -- comment
  let inBlockComment = false;  // /* comment */
  let dollarTag = null;        // $tag$ dollar-quoted string

  while (i < len) {
    const ch = input[i];
    const next = input[i + 1];

    if (inLineComment) {
      if (ch === '\n') inLineComment = false;
      buf += ch;
      i++;
      continue;
    }
    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        buf += '*/';
        i += 2;
        inBlockComment = false;
        continue;
      }
      buf += ch;
      i++;
      continue;
    }
    if (dollarTag) {
      // 匹配 $tag$
      if (ch === '$' && input.startsWith(dollarTag, i)) {
        buf += dollarTag;
        i += dollarTag.length;
        dollarTag = null;
        continue;
      }
      buf += ch;
      i++;
      continue;
    }
    if (inSingle) {
      buf += ch;
      if (ch === "'" && next === "'") { buf += "'"; i += 2; continue; }
      if (ch === "'") inSingle = false;
      i++;
      continue;
    }
    if (inDouble) {
      buf += ch;
      if (ch === '"' && next === '"') { buf += '"'; i += 2; continue; }
      if (ch === '"') inDouble = false;
      i++;
      continue;
    }

    if (ch === '-' && next === '-') { inLineComment = true; buf += '--'; i += 2; continue; }
    if (ch === '/' && next === '*') { inBlockComment = true; buf += '/*'; i += 2; continue; }
    if (ch === "'") { inSingle = true; buf += ch; i++; continue; }
    if (ch === '"') { inDouble = true; buf += ch; i++; continue; }
    if (ch === '$') {
      // 检查是否是 $tag$ 起始
      const m = /^\$[A-Za-z0-9_]*\$/.exec(input.slice(i));
      if (m) {
        dollarTag = m[0];
        buf += dollarTag;
        i += dollarTag.length;
        continue;
      }
    }
    if (ch === ';') {
      const trimmed = buf.trim();
      if (trimmed) stmts.push(trimmed);
      buf = '';
      i++;
      continue;
    }
    buf += ch;
    i++;
  }
  const tail = buf.trim();
  if (tail) stmts.push(tail);
  return stmts;
}

/**
 * 批量执行多条 SQL 语句
 * @param {pg.Pool} pool - 连接池
 * @param {string[]} statements - 拆分后的 SQL 语句数组
 * @param {object} [options] - { maxRows, timeout }
 * @returns {Promise<{results:Array, totalDuration:number, allSuccess:boolean}>}
 */
export async function executeMultipleQueries(pool, statements, options = {}) {
  const { maxRows = 1000, timeout = 60000 } = options;
  if (!Array.isArray(statements) || statements.length === 0) {
    return { results: [], totalDuration: 0, allSuccess: true };
  }

  // 单条也走单条函数，保证行为一致
  if (statements.length === 1) {
    const r = await executeQuery(pool, statements[0], { maxRows, timeout });
    return {
      results: [{ sql: statements[0], ...r, success: r.success !== false }],
      totalDuration: r.duration,
      allSuccess: r.success !== false,
    };
  }

  const startAll = Date.now();
  const results = [];
  let allSuccess = true;
  // 批处理：复用同一个 client
  let client;
  let needRelease = false;
  try {
    if (pool && typeof pool.connect === 'function') {
      client = await pool.connect();
      needRelease = true;
    } else {
      client = pool;
    }
    await client.query(`SET statement_timeout = ${timeout}`);

    for (const sql of statements) {
      const startTime = Date.now();
      try {
        const result = await client.query(sql);
        const duration = Date.now() - startTime;
        let rows = result.rows || [];
        let truncated = false;
        if (rows.length > maxRows) {
          rows = rows.slice(0, maxRows);
          truncated = true;
        }
        const fields = result.fields
          ? result.fields.map((f) => ({ name: f.name, dataTypeID: f.dataTypeID }))
          : [];
        results.push({
          sql,
          rows,
          rowCount: result.rowCount || rows.length || 0,
          duration,
          fields,
          truncated,
          success: true,
        });
      } catch (err) {
        const duration = Date.now() - startTime;
        const mappedError = mapPgError(err);
        allSuccess = false;
        results.push({
          sql,
          success: false,
          error: {
            code: mappedError.code,
            category: mappedError.category,
            message: err.message,
            position: err.position,
            hint: err.hint,
            detail: err.detail,
            routine: err.routine,
          },
          duration,
          rows: [],
          rowCount: 0,
        });
        // 出错即停止后续执行
        break;
      }
    }
  } finally {
    if (needRelease && client) {
      client.release();
    }
  }
  return {
    results,
    totalDuration: Date.now() - startAll,
    allSuccess,
  };
}

/**
 * 映射 PostgreSQL 错误到自定义错误码
 * @param {Error} err - PostgreSQL 错误
 * @returns {object} 自定义错误信息
 */
function mapPgError(err) {
  const code = err.code || '';

  switch (code) {
    case 'ECONNREFUSED':
    case 'ENOTFOUND':
      return ERROR_CODES.CONNECTION_REFUSED;
    case '57P01': // admin_shutdown
    case '57P02': // crash_shutdown
      return ERROR_CODES.CONNECTION_UNREACHABLE;
    case '08001': // sqlclient_unable_to_establish_sqlconnection
    case '08004': // server_rejected_establishment_of_sqlconnection
      return ERROR_CODES.CONNECTION_REFUSED;
    case '28P01': // invalid_password
      return ERROR_CODES.AUTH_FAILED;
    case '3D000': // invalid_catalog_name
      return ERROR_CODES.DATABASE_NOT_FOUND;
    case '42601': // syntax_error
      return ERROR_CODES.SQL_SYNTAX_ERROR;
    case '42501': // insufficient_privilege
      return ERROR_CODES.SQL_PERMISSION_DENIED;
    case '57014': // query_canceled
      return ERROR_CODES.SQL_CANCELLED;
    case '0A000': // feature_not_supported
    case '2BP01': // dependent_objects_still_exist
      return ERROR_CODES.SQL_DDL_CHECK;
    case '3F000': // invalid_schema_name
      return ERROR_CODES.SCHEMA_NOT_FOUND;
    case '42P01': // undefined_table
      return ERROR_CODES.TABLE_NOT_FOUND;
    default:
      // 检查是否为超时错误
      if (err.message && (err.message.includes('timeout') || err.message.includes('TIMED OUT'))) {
        return ERROR_CODES.SQL_TIMEOUT;
      }
      return ERROR_CODES.INTERNAL_ERROR;
  }
}
