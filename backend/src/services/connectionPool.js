/**
 * 连接池管理服务
 * 按 connId 缓存 pg.Pool 实例，提供创建、获取、销毁连接池的能力
 */
import pg from 'pg';
import { decrypt } from '../utils/crypto.js';
import { createSSHTunnel, closeSSHTunnel, getActiveTunnel, hasActiveTunnel } from './sshTunnelService.js';
import logger from '../utils/logger.js';

// 连接池缓存 Map<connId, pg.Pool>
const pools = new Map();
// 存储 SSH 隧道与连接池的关联
const tunnelConnections = new Map();

/**
 * 创建连接池
 * @param {object} connConfig - 连接配置
 * @param {string} connConfig.id - 连接 ID
 * @param {string} connConfig.host - 主机地址
 * @param {number} connConfig.port - 端口号
 * @param {string} connConfig.database - 数据库名
 * @param {string} connConfig.user - 用户名
 * @param {string} connConfig.password - 密码（明文或密文）
 * @param {boolean} [connConfig.ssl] - 是否启用 SSL
 * @param {object} [connConfig.sslConfig] - SSL 配置
 * @param {boolean} [connConfig.useSSH] - 是否使用 SSH 隧道
 * @param {object} [connConfig.sshConfig] - SSH 配置
 * @param {number} [connConfig.maxConnections=10] - 最大连接数
 * @param {number} [connConfig.idleTimeoutMillis=30000] - 空闲超时
 * @param {number} [connConfig.connectionTimeoutMillis=5000] - 连接超时
 * @returns {Promise<pg.Pool>} 创建的连接池实例
 */
export async function createPool(connConfig) {
  // 如果已存在，先销毁旧的
  if (pools.has(connConfig.id)) {
    await removePool(connConfig.id);
  }

  // 解密密码
  let password = connConfig.password || '';
  if (password && password !== '****') {
    try {
      // 尝试解密，如果已经是明文则保持不变
      password = decrypt(password);
    } catch {
      // 解密失败，说明可能是明文密码，直接使用
      password = connConfig.password;
    }
  }

  let dbHost = connConfig.host || 'localhost';
  let dbPort = connConfig.port || 5432;

  // 如果使用 SSH 隧道，先建立隧道
  if (connConfig.useSSH && connConfig.sshConfig) {
    const sshConfig = {
      ...connConfig.sshConfig,
      dbHost,
      dbPort
    };

    // 解密 SSH 密码和私钥密码短语（如果有的话）
    if (sshConfig.sshPassword && sshConfig.sshPassword !== '****') {
      try {
        sshConfig.sshPassword = decrypt(sshConfig.sshPassword);
      } catch {
        // 保持原样
      }
    }

    if (sshConfig.sshPassphrase && sshConfig.sshPassphrase !== '****') {
      try {
        sshConfig.sshPassphrase = decrypt(sshConfig.sshPassphrase);
      } catch {
        // 保持原样
      }
    }

    const { localPort } = await createSSHTunnel(connConfig.id, sshConfig);
    dbHost = '127.0.0.1';
    dbPort = localPort;
    tunnelConnections.set(connConfig.id, true);
    logger.info(`[connectionPool] SSH 隧道已建立，本地端口: ${localPort}`);
  }

  // 构建 pg.Pool 配置
  const poolConfig = {
    host: dbHost,
    port: dbPort,
    database: connConfig.database || 'postgres',
    user: connConfig.user || 'postgres',
    password,
    max: connConfig.maxConnections || 10,
    idleTimeoutMillis: connConfig.idleTimeoutMillis || 30000,
    connectionTimeoutMillis: connConfig.connectionTimeoutMillis || 5000,
  };

  // SSL 配置
  if (connConfig.ssl) {
    poolConfig.ssl = connConfig.sslConfig || {
      rejectUnauthorized: false,
    };
  }

  const pool = new pg.Pool(poolConfig);

  // 监听连接池错误，防止未处理的 Promise 拒绝
  pool.on('error', (err) => {
    logger.error(`[connectionPool] 连接池 ${connConfig.id} 错误: ${err.message}`);
  });

  pools.set(connConfig.id, pool);
  logger.info(`[connectionPool] 已创建连接池: ${connConfig.id} (${dbHost}:${dbPort}/${connConfig.database})`);

  return pool;
}

/**
 * 获取连接池
 * @param {string} connId - 连接 ID
 * @returns {pg.Pool|undefined} 连接池实例
 */
export function getPool(connId) {
  return pools.get(connId);
}

/**
 * 销毁连接池
 * @param {string} connId - 连接 ID
 * @returns {boolean} 是否成功销毁
 */
export async function removePool(connId) {
  const pool = pools.get(connId);
  if (!pool) {
    return false;
  }

  try {
    await pool.end();
    pools.delete(connId);

    // 关闭关联的 SSH 隧道
    if (tunnelConnections.has(connId)) {
      closeSSHTunnel(connId);
      tunnelConnections.delete(connId);
    }

    // 清理版本缓存（连接池销毁，对应的版本号缓存失效）
    try {
      const { clearVersionCache } = await import('./pgVersionHelper.js');
      clearVersionCache(pool);
    } catch {
      // 模块加载失败不影响主流程
    }

    logger.info(`[connectionPool] 已销毁连接池: ${connId}`);
    return true;
  } catch (err) {
    logger.error(`[connectionPool] 销毁连接池 ${connId} 失败: ${err.message}`);
    return false;
  }
}

/**
 * 获取连接池状态
 * @param {string} connId - 连接 ID
 * @returns {object|null} 连接池状态 { total, active, idle, waiting, max }
 */
export function getPoolStatus(connId) {
  const pool = pools.get(connId);
  if (!pool) {
    return null;
  }

  return {
    total: pool.totalCount,
    active: pool.activeCount,
    idle: pool.idleCount,
    waiting: pool.waitingCount,
    max: pool.options.max,
  };
}

/**
 * 获取所有连接池 ID
 * @returns {string[]} 连接 ID 列表
 */
export function getAllPoolIds() {
  return Array.from(pools.keys());
}

/**
 * 销毁所有连接池
 */
export async function removeAllPools() {
  const ids = getAllPoolIds();
  for (const id of ids) {
    await removePool(id);
  }
}

/**
 * 检查连接是否使用 SSH 隧道
 * @param {string} connId - 连接 ID
 * @returns {boolean}
 */
export function isUsingTunnel(connId) {
  return tunnelConnections.has(connId);
}
