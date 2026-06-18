/**
 * 连接管理控制器
 * 处理数据库连接的增删改查、测试、连接/断开操作
 */
import pg from 'pg';
import { loadConfig, saveConfig, generateConnId } from '../services/configService.js';
import { createPool, getPool, removePool, getPoolStatus } from '../services/connectionPool.js';
import { decrypt } from '../utils/crypto.js';
import { success, error } from '../utils/response.js';
import { ERROR_CODES } from '../utils/constants.js';
import logger from '../utils/logger.js';

/**
 * 新增连接配置
 * POST /api/db/add
 */
export async function addConnection(req, res, next) {
  try {
    const { name, host, port, database, user, password, ssl, sslConfig, color, group, useSSH, sshConfig } = req.body;

    // 参数校验
    if (!name || !host || !database || !user) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: name, host, database, user');
    }

    const config = loadConfig();

    // 生成唯一 ID
    const id = generateConnId();

    // 构建连接配置对象
    const connection = {
      id,
      name,
      host,
      port: port || 5432,
      database,
      user,
      password: password || '',
      ssl: ssl || false,
      sslConfig: sslConfig || null,
      useSSH: useSSH || false,
      sshConfig: sshConfig || null,
      color: color || null,
      group: group || '默认分组',
      createdAt: Date.now(),
      connectedAt: null,
    };

    config.connections.push(connection);
    saveConfig(config);

    // 返回时密码脱敏
    connection.password = '****';
    if (connection.sshConfig) {
      connection.sshConfig = { ...connection.sshConfig, sshPassword: '****', sshPassphrase: '****' };
    }
    return success(res, connection, '连接配置已添加');
  } catch (err) {
    next(err);
  }
}

/**
 * 修改连接配置
 * PUT /api/db/update
 */
export async function updateConnection(req, res, next) {
  try {
    const { id, ...updates } = req.body;

    if (!id) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: id');
    }

    const config = loadConfig();
    const index = config.connections.findIndex((c) => c.id === id);

    if (index === -1) {
      return error(res, ERROR_CODES.PARAM_INVALID, `连接配置不存在: ${id}`);
    }

    // 合并更新字段（不允许更新 id 和 createdAt）
    const conn = config.connections[index];
    const allowedFields = ['name', 'host', 'port', 'database', 'user', 'password', 'ssl', 'sslConfig', 'useSSH', 'sshConfig', 'color', 'group'];
    for (const field of allowedFields) {
      if (updates[field] !== undefined) {
        conn[field] = updates[field];
      }
    }

    conn.updatedAt = Date.now();
    saveConfig(config);

    // 如果连接池已存在且配置变更，需要重建连接池
    const poolExists = getPool(id);
    if (poolExists && (updates.host || updates.port || updates.database || updates.user || updates.password || updates.ssl || updates.useSSH || updates.sshConfig)) {
      await createPool(conn);
    }

    // 返回脱敏后的连接信息
    const result = { ...conn, password: '****' };
    if (result.sshConfig) {
      result.sshConfig = { ...result.sshConfig, sshPassword: '****', sshPassphrase: '****' };
    }
    return success(res, result, '连接配置已更新');
  } catch (err) {
    next(err);
  }
}

/**
 * 删除连接配置
 * DELETE /api/db/delete
 */
export async function deleteConnection(req, res, next) {
  try {
    const id = req.body?.id || req.query?.id;

    if (!id) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: id');
    }

    const config = loadConfig();
    const index = config.connections.findIndex((c) => c.id === id);

    if (index === -1) {
      return error(res, ERROR_CODES.PARAM_INVALID, `连接配置不存在: ${id}`);
    }

    // 从配置中移除
    config.connections.splice(index, 1);
    saveConfig(config);

    // 销毁连接池（如果存在）
    await removePool(id);

    return success(res, null, '连接配置已删除');
  } catch (err) {
    next(err);
  }
}

/**
 * 获取连接列表
 * GET /api/db/list
 */
export async function listConnections(req, res, next) {
  try {
    const config = loadConfig();

    // 密码脱敏，附加连接池状态
    const list = config.connections.map((conn) => {
      const poolStatus = getPoolStatus(conn.id);
      const result = {
        ...conn,
        password: '****',
        status: poolStatus ? 'connected' : 'disconnected',
        poolStatus,
      };
      if (result.sshConfig) {
        result.sshConfig = { ...result.sshConfig, sshPassword: '****', sshPassphrase: '****' };
      }
      return result;
    });

    return success(res, list);
  } catch (err) {
    next(err);
  }
}

/**
 * 测试连接
 * POST /api/db/test
 */
export async function testConnection(req, res, next) {
  try {
    const { host, port, database, user, password, ssl, sslConfig } = req.body;

    if (!host || !database || !user) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: host, database, user');
    }

    // 解密密码
    let decryptedPassword = password || '';
    if (decryptedPassword && decryptedPassword !== '****') {
      try {
        decryptedPassword = decrypt(decryptedPassword);
      } catch {
        // 可能是明文密码，直接使用
        decryptedPassword = password;
      }
    }

    // 创建临时客户端测试连接
    const client = new pg.Client({
      host,
      port: port || 5432,
      database,
      user,
      password: decryptedPassword,
      ssl: ssl ? (sslConfig || { rejectUnauthorized: false }) : undefined,
      connectionTimeoutMillis: 5000,
    });

    const startTime = Date.now();
    await client.connect();
    const duration = Date.now() - startTime;

    // 获取服务器版本信息
    const versionResult = await client.query('SELECT version()');
    const serverVersion = versionResult.rows[0]?.version || 'unknown';

    await client.end();

    return success(res, {
      success: true,
      duration,
      serverVersion,
    }, '连接测试成功');
  } catch (err) {
    // 映射错误码
    let errorInfo = ERROR_CODES.CONNECTION_UNREACHABLE;
    if (err.code === 'ECONNREFUSED' || err.code === 'ENOTFOUND') {
      errorInfo = ERROR_CODES.CONNECTION_REFUSED;
    } else if (err.code === '28P01') {
      errorInfo = ERROR_CODES.AUTH_FAILED;
    } else if (err.code === '3D000') {
      errorInfo = ERROR_CODES.DATABASE_NOT_FOUND;
    } else if (err.message?.includes('timeout') || err.message?.includes('TIMED OUT')) {
      errorInfo = ERROR_CODES.CONNECTION_TIMEOUT;
    }

    return error(res, errorInfo, err.message);
  }
}

/**
 * 建立连接（创建连接池）
 * POST /api/db/connect
 */
export async function connect(req, res, next) {
  try {
    const { id } = req.body;

    if (!id) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: id');
    }

    const config = loadConfig();
    const conn = config.connections.find((c) => c.id === id);

    if (!conn) {
      return error(res, ERROR_CODES.PARAM_INVALID, `连接配置不存在: ${id}`);
    }

    // 创建连接池（现在是异步的）
    const pool = await createPool(conn);

    // 测试连接是否可用，并获取服务器版本（连接时获取一次，持久化到配置）
    const client = await pool.connect();
    const versionResult = await client.query('SELECT version()');
    const serverVersion = versionResult.rows[0]?.version || 'unknown';
    client.release();

    // 解析大版本号（如 "PostgreSQL 10.23 ..." → 10）
    let majorVersion = null;
    const verNumResult = await pool.query('SHOW server_version_num');
    const verNum = parseInt(verNumResult.rows[0]?.server_version_num || '0', 10);
    if (verNum > 0) majorVersion = Math.floor(verNum / 10000);

    // 持久化：连接时间 + 版本号
    conn.connectedAt = Date.now();
    conn.serverVersion = serverVersion;
    conn.majorVersion = majorVersion;
    conn.versionCheckedAt = Date.now();
    saveConfig(config);

    return success(res, {
      id: conn.id,
      serverVersion,
      majorVersion,
      poolStatus: getPoolStatus(conn.id),
    }, '连接已建立');
  } catch (err) {
    logger.error('[dbController] 连接失败:', err);
    // 连接失败时清理连接池
    await removePool(req.body.id);

    let errorInfo = ERROR_CODES.CONNECTION_UNREACHABLE;
    if (err.code === 'ECONNREFUSED' || err.code === 'ENOTFOUND') {
      errorInfo = ERROR_CODES.CONNECTION_REFUSED;
    } else if (err.code === '28P01') {
      errorInfo = ERROR_CODES.AUTH_FAILED;
    } else if (err.code === '3D000') {
      errorInfo = ERROR_CODES.DATABASE_NOT_FOUND;
    }

    return error(res, errorInfo, err.message);
  }
}

/**
 * 断开连接（销毁连接池）
 * POST /api/db/disconnect
 */
export async function disconnect(req, res, next) {
  try {
    const { id } = req.body;

    if (!id) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: id');
    }

    const removed = await removePool(id);

    if (!removed) {
      return error(res, ERROR_CODES.PARAM_INVALID, `连接不存在或已断开: ${id}`);
    }

    // 更新配置中的连接时间
    const config = loadConfig();
    const conn = config.connections.find((c) => c.id === id);
    if (conn) {
      conn.connectedAt = null;
      // 断开时清空版本缓存（重新连接时会重新获取）
      delete conn.serverVersion;
      delete conn.majorVersion;
      delete conn.versionCheckedAt;
      saveConfig(config);
    }

    return success(res, null, '连接已断开');
  } catch (err) {
    next(err);
  }
}
