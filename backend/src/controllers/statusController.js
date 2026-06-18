/**
 * 运维状态控制器
 * 提供数据库运维相关接口（活跃会话、锁、终止会话、ANALYZE、长事务、连接池状态、数据库信息等）
 */
import { getPool, getPoolStatus } from '../services/connectionPool.js';
import { success, error } from '../utils/response.js';
import { ERROR_CODES } from '../utils/constants.js';

/**
 * 获取活跃会话列表（对应 GET /api/status/session）
 */
export async function getSessions(req, res, next) {
  try {
    const { connId } = req.query;
    if (!connId) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: connId');
    }

    const pool = getPool(connId);
    if (!pool) {
      return error(res, ERROR_CODES.CONNECTION_REFUSED, '连接不存在或已断开');
    }

    const result = await pool.query(
      `SELECT
         pid,
         usename,
         datname,
         client_addr::text,
         state,
         query,
         query_start,
         state_change,
         wait_event_type,
         wait_event,
         EXTRACT(EPOCH FROM (now() - query_start)) * 1000 as duration_ms
       FROM pg_stat_activity
       WHERE datname = current_database() AND pid <> pg_backend_pid()
       ORDER BY query_start`
    );

    return success(res, result.rows);
  } catch (err) {
    next(err);
  }
}

/**
 * 获取活跃会话列表（兼容旧接口）
 * GET /api/status/sessions?connId=xxx
 */
export async function listSessions(req, res, next) {
  return getSessions(req, res, next);
}

/**
 * 终止指定会话（对应 POST /api/status/session/terminate）
 */
export async function terminateSession(req, res, next) {
  try {
    const { connId, pid } = req.body;
    if (!connId || !pid) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: connId, pid');
    }

    const pool = getPool(connId);
    if (!pool) {
      return error(res, ERROR_CODES.CONNECTION_REFUSED, '连接不存在或已断开');
    }

    const result = await pool.query(`SELECT pg_terminate_backend(${parseInt(pid)}) as terminated`);
    const terminated = result.rows[0]?.terminated;

    if (terminated) {
      return success(res, null, `会话 ${pid} 已终止`);
    } else {
      return error(res, ERROR_CODES.OPS_TERMINATE_FAILED, `无法终止会话 ${pid}`);
    }
  } catch (err) {
    next(err);
  }
}

/**
 * 获取锁信息（对应 GET /api/status/locks）
 */
export async function getLocks(req, res, next) {
  try {
    const { connId } = req.query;
    if (!connId) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: connId');
    }

    const pool = getPool(connId);
    if (!pool) {
      return error(res, ERROR_CODES.CONNECTION_REFUSED, '连接不存在或已断开');
    }

    const result = await pool.query(
      `SELECT
         l.locktype,
         l.database,
         l.relation,
         l.page,
         l.tuple,
         l.virtualxid,
         l.transactionid,
         l.classid,
         l.objid,
         l.objsubid,
         l.virtualtransaction,
         l.pid,
         l.mode,
         l.granted,
         a.usename,
         a.query,
         a.query_start
       FROM pg_locks l
       LEFT JOIN pg_stat_activity a ON l.pid = a.pid
       WHERE l.granted = false
       ORDER BY a.query_start`
    );

    return success(res, result.rows);
  } catch (err) {
    next(err);
  }
}

/**
 * 获取锁信息（兼容旧接口）
 * GET /api/status/locks?connId=xxx
 */
export async function listLocks(req, res, next) {
  return getLocks(req, res, next);
}

/**
 * 获取长事务列表（对应 GET /api/status/long-transactions）
 * 查询运行时间超过阈值的事务
 */
export async function getLongTransactions(req, res, next) {
  try {
    const { connId, threshold } = req.query;
    if (!connId) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: connId');
    }

    const pool = getPool(connId);
    if (!pool) {
      return error(res, ERROR_CODES.CONNECTION_REFUSED, '连接不存在或已断开');
    }

    // 默认阈值 60 秒（60000 毫秒）
    const thresholdMs = parseInt(threshold) || 60000;
    const thresholdSec = thresholdMs / 1000;

    const result = await pool.query(
      `SELECT
         pid,
         usename,
         datname,
         state,
         query,
         query_start,
         xact_start,
         state_change,
         EXTRACT(EPOCH FROM (now() - query_start)) * 1000 as query_duration_ms,
         EXTRACT(EPOCH FROM (now() - xact_start)) * 1000 as transaction_duration_ms,
         wait_event_type,
         wait_event
       FROM pg_stat_activity
       WHERE datname = current_database()
         AND pid <> pg_backend_pid()
         AND state IN ('idle in transaction', 'active')
         AND xact_start IS NOT NULL
         AND EXTRACT(EPOCH FROM (now() - xact_start)) > $1
       ORDER BY xact_start`,
      [thresholdSec]
    );

    return success(res, {
      transactions: result.rows,
      threshold: thresholdMs,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * 获取连接池状态信息（对应 GET /api/status/pool）
 * 调用 connectionPool.getPoolStatus 获取连接池状态
 */
export async function getPoolInfo(req, res, next) {
  try {
    const { connId } = req.query;
    if (!connId) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: connId');
    }

    const poolStatus = getPoolStatus(connId);
    if (!poolStatus) {
      return error(res, ERROR_CODES.CONNECTION_REFUSED, '连接不存在或已断开');
    }

    return success(res, poolStatus);
  } catch (err) {
    next(err);
  }
}

/**
 * 执行 ANALYZE（对应 POST /api/status/analyze）
 */
export async function analyzeTable(req, res, next) {
  try {
    const { connId, schema, table } = req.body;
    if (!connId || !table) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: connId, table');
    }

    const pool = getPool(connId);
    if (!pool) {
      return error(res, ERROR_CODES.CONNECTION_REFUSED, '连接不存在或已断开');
    }

    const schemaName = schema || 'public';
    const fullTableName = `"${schemaName}"."${table}"`;

    await pool.query(`ANALYZE ${fullTableName}`);

    return success(res, null, `ANALYZE ${fullTableName} 执行成功`);
  } catch (err) {
    next(err);
  }
}

/**
 * 获取数据库详细信息（对应 GET /api/status/info）
 * 查询数据库版本、大小、活跃连接数、运行时间等
 */
export async function getDatabaseInfo(req, res, next) {
  try {
    const { connId } = req.query;
    if (!connId) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: connId');
    }

    const pool = getPool(connId);
    if (!pool) {
      return error(res, ERROR_CODES.CONNECTION_REFUSED, '连接不存在或已断开');
    }

    // 查询数据库基本信息
    const versionResult = await pool.query(`SELECT version()`);
    // 查询数据库大小
    const sizeResult = await pool.query(
      `SELECT
         pg_size_pretty(pg_database_size(current_database())) as database_size,
         pg_database_size(current_database()) as database_size_bytes
      `
    );
    // 查询活跃连接数
    const connResult = await pool.query(
      `SELECT count(*) as active_connections FROM pg_stat_activity WHERE datname = current_database()`
    );
    // 查询数据库运行时间
    const uptimeResult = await pool.query(
      `SELECT
         pg_postmaster_start_time() as start_time,
         now() - pg_postmaster_start_time() as uptime
      `
    );

    return success(res, {
      version: versionResult.rows[0]?.version || 'unknown',
      databaseSize: sizeResult.rows[0]?.database_size || 'unknown',
      databaseSizeBytes: parseInt(sizeResult.rows[0]?.database_size_bytes) || 0,
      activeConnections: parseInt(connResult.rows[0]?.active_connections) || 0,
      startTime: uptimeResult.rows[0]?.start_time || null,
      uptime: uptimeResult.rows[0]?.uptime || null,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * 获取数据库大小信息（兼容旧接口）
 * GET /api/status/size?connId=xxx
 */
export async function getDatabaseSize(req, res, next) {
  try {
    const { connId } = req.query;
    if (!connId) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: connId');
    }

    const pool = getPool(connId);
    if (!pool) {
      return error(res, ERROR_CODES.CONNECTION_REFUSED, '连接不存在或已断开');
    }

    const result = await pool.query(
      `SELECT
         pg_size_pretty(pg_database_size(current_database())) as database_size,
         (SELECT count(*) FROM pg_stat_activity WHERE datname = current_database()) as active_connections
      `
    );

    return success(res, result.rows[0]);
  } catch (err) {
    next(err);
  }
}
