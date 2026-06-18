/**
 * SQL 执行控制器
 * 处理 SQL 查询执行请求、分页查询、事务管理
 */
import { getPool } from '../services/connectionPool.js';
import { executeQuery, executeMultipleQueries, getClient, splitSqlStatements } from '../services/sqlExecutor.js';
import { loadConfig, saveConfig } from '../services/configService.js';
import { success, error } from '../utils/response.js';
import { ERROR_CODES } from '../utils/constants.js';

/**
 * 执行 SQL 查询（对应 POST /api/sql/run）
 * 自动检测 ; 分隔的多语句，逐条执行并返回合并结果
 */
export async function runSql(req, res, next) {
  try {
    const { connId, sql, maxRows, timeout } = req.body;

    if (!connId || !sql) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: connId, sql');
    }

    // 获取连接池
    const pool = getPool(connId);
    if (!pool) {
      return error(res, ERROR_CODES.CONNECTION_REFUSED, '连接不存在或已断开，请先连接');
    }

    // 获取全局设置
    const config = loadConfig();
    const settings = config.settings || {};
    const effectiveMaxRows = maxRows || settings.defaultMaxRows || 1000;
    const effectiveTimeout = timeout || 60000;

    // 拆分多语句
    const statements = splitSqlStatements(sql);

    if (statements.length === 0) {
      return error(res, ERROR_CODES.PARAM_MISSING, 'SQL 语句为空');
    }

    let result;
    if (statements.length === 1) {
      // 单条：返回原结构（向后兼容）
      result = await executeQuery(pool, statements[0], {
        maxRows: effectiveMaxRows,
        timeout: effectiveTimeout,
      });
      // 包装为多结果结构，前端统一处理
      if (result.success === false) {
        result.results = [{
          sql: statements[0],
          success: false,
          error: { message: result.error?.msg, code: result.error?.code },
          rows: [],
          rowCount: 0,
          duration: result.duration,
        }];
        result.allSuccess = false;
      } else {
        result.results = [{
          sql: statements[0],
          success: true,
          rows: result.rows,
          rowCount: result.rowCount,
          fields: result.fields,
          duration: result.duration,
          truncated: result.truncated,
        }];
        result.allSuccess = true;
        result.totalDuration = result.duration;
      }
    } else {
      // 多条：逐条执行
      const multi = await executeMultipleQueries(pool, statements, {
        maxRows: effectiveMaxRows,
        timeout: effectiveTimeout,
      });
      result = {
        success: multi.allSuccess,
        allSuccess: multi.allSuccess,
        results: multi.results,
        rowCount: multi.results.reduce((sum, r) => sum + (r.rowCount || 0), 0),
        duration: multi.totalDuration,
        totalDuration: multi.totalDuration,
        statementCount: multi.results.length,
        rows: multi.results[0]?.rows || [],
        fields: multi.results[0]?.fields || [],
        truncated: multi.results.some((r) => r.truncated),
      };
    }

    // 如果执行失败
    if (result.success === false || result.allSuccess === false) {
      const firstError = result.results?.find((r) => r.success === false) || result;
      const errInfo = {
        code: firstError.error?.code || ERROR_CODES.INTERNAL_ERROR.code,
        category: firstError.error?.category || ERROR_CODES.INTERNAL_ERROR.category,
        msg: firstError.error?.message || firstError.error?.msg || 'SQL 执行失败',
      };

      // 失败也记录到历史
      try {
        const cfg = loadConfig();
        cfg.history = cfg.history || [];
        cfg.history.unshift({
          id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
          connId,
          sql,
          duration: result.duration || 0,
          rowCount: 0,
          statementCount: result.statementCount || (firstError.sql ? 1 : 0),
          success: false,
          errorCode: errInfo.code,
          errorMessage: errInfo.msg,
          executedAt: Date.now(),
          timestamp: Date.now(),
        });
        const cfgSettings = cfg.settings || {};
        const maxCount = cfgSettings.historyMaxCount || 500;
        if (cfg.history.length > maxCount) cfg.history = cfg.history.slice(0, maxCount);
        saveConfig(cfg);
      } catch {
        // 忽略历史保存错误
      }

      return error(res, errInfo, {
        statementIndex: result.results?.findIndex((r) => r.success === false) ?? 0,
        statementSql: firstError.sql,
        results: result.results,
      });
    }

    // 记录到历史
    try {
      const historyEntry = {
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
        connId,
        sql,
        duration: result.duration,
        rowCount: result.rowCount,
        statementCount: result.statementCount || 1,
        success: true,
        executedAt: Date.now(),
        timestamp: Date.now(),
      };

      config.history = config.history || [];
      config.history.unshift(historyEntry);

      // 限制历史记录数量
      const maxCount = settings.historyMaxCount || 500;
      if (config.history.length > maxCount) {
        config.history = config.history.slice(0, maxCount);
      }

      saveConfig(config);
    } catch {
      // 历史记录保存失败不影响主流程
    }

    return success(res, result);
  } catch (err) {
    next(err);
  }
}

/**
 * 执行 SQL 查询（兼容旧接口）
 * POST /api/sql/execute
 */
export async function executeSql(req, res, next) {
  return runSql(req, res, next);
}

/**
 * 分页执行 SQL 查询（对应 POST /api/sql/page）
 * 支持分页参数：page（页码，从1开始）、pageSize（每页行数）
 */
export async function runPagedSql(req, res, next) {
  try {
    const { connId, sql, page, pageSize, timeout } = req.body;

    if (!connId || !sql) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: connId, sql');
    }

    // 获取连接池
    const pool = getPool(connId);
    if (!pool) {
      return error(res, ERROR_CODES.CONNECTION_REFUSED, '连接不存在或已断开，请先连接');
    }

    // 获取全局设置
    const config = loadConfig();
    const settings = config.settings || {};

    const pageNum = Math.max(1, parseInt(page) || 1);
    const size = Math.max(1, Math.min(10000, parseInt(pageSize) || settings.defaultPageSize || 50));
    const offset = (pageNum - 1) * size;

    // 构建分页 SQL
    const pagedSql = `SELECT * FROM (${sql}) AS _paged_subquery LIMIT $1 OFFSET $2`;

    // 执行分页查询
    const result = await executeQuery(pool, pagedSql, {
      maxRows: size,
      timeout: timeout || 60000,
      params: [size, offset],
    });

    // 如果执行失败
    if (result.success === false) {
      return error(res, result.error, result.error.msg);
    }

    // 查询总行数
    const countSql = `SELECT count(*) AS total FROM (${sql}) AS _count_subquery`;
    const countResult = await executeQuery(pool, countSql, {
      maxRows: 1,
      timeout: 30000,
    });

    const total = countResult.success === false ? 0 : (countResult.rows[0]?.total || 0);

    return success(res, {
      rows: result.rows,
      fields: result.fields,
      rowCount: result.rowCount,
      total,
      page: pageNum,
      pageSize: size,
      totalPages: Math.ceil(total / size),
      duration: result.duration,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * 取消正在执行的查询（对应 POST /api/sql/cancel）
 */
export async function cancelQuery(req, res, next) {
  try {
    const { connId, pid } = req.body;

    if (!connId || !pid) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: connId, pid');
    }

    const pool = getPool(connId);
    if (!pool) {
      return error(res, ERROR_CODES.CONNECTION_REFUSED, '连接不存在或已断开');
    }

    // 使用 pg_cancel_backend 终止查询
    const result = await pool.query(`SELECT pg_cancel_backend(${parseInt(pid)})`);
    const cancelled = result.rows[0]?.pg_cancel_backend;

    if (cancelled) {
      return success(res, null, '查询已取消');
    } else {
      return error(res, ERROR_CODES.OPS_TERMINATE_FAILED, '无法取消该查询，可能已执行完毕');
    }
  } catch (err) {
    next(err);
  }
}

/**
 * 开启事务（对应 POST /api/sql/transaction/begin）
 * 从连接池获取一个专用客户端并开启事务
 */
export async function beginTransaction(req, res, next) {
  try {
    const { connId } = req.body;

    if (!connId) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: connId');
    }

    const pool = getPool(connId);
    if (!pool) {
      return error(res, ERROR_CODES.CONNECTION_REFUSED, '连接不存在或已断开，请先连接');
    }

    // 获取专用客户端
    const { client } = await getClient(pool);

    // 开启事务
    await client.query('BEGIN');

    return success(res, {
      connId,
      message: '事务已开启',
    }, '事务已开启');
  } catch (err) {
    next(err);
  }
}

/**
 * 提交事务（对应 POST /api/sql/transaction/commit）
 */
export async function commitTransaction(req, res, next) {
  try {
    const { connId, sql } = req.body;

    if (!connId) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: connId');
    }

    const pool = getPool(connId);
    if (!pool) {
      return error(res, ERROR_CODES.CONNECTION_REFUSED, '连接不存在或已断开');
    }

    // 获取专用客户端执行提交
    const { client, release } = await getClient(pool);

    try {
      // 如果有待执行的 SQL，先执行
      if (sql) {
        await client.query(sql);
      }
      await client.query('COMMIT');
      return success(res, null, '事务已提交');
    } catch (err) {
      // 执行失败时回滚
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      release();
    }
  } catch (err) {
    next(err);
  }
}

/**
 * 回滚事务（对应 POST /api/sql/transaction/rollback）
 */
export async function rollbackTransaction(req, res, next) {
  try {
    const { connId } = req.body;

    if (!connId) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: connId');
    }

    const pool = getPool(connId);
    if (!pool) {
      return error(res, ERROR_CODES.CONNECTION_REFUSED, '连接不存在或已断开');
    }

    // 获取专用客户端执行回滚
    const { client, release } = await getClient(pool);

    try {
      await client.query('ROLLBACK');
      return success(res, null, '事务已回滚');
    } finally {
      release();
    }
  } catch (err) {
    next(err);
  }
}
