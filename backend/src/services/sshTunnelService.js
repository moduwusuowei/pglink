/**
 * SSH 隧道服务
 * 管理 SSH 隧道连接，用于通过跳板机连接数据库
 */
import { createTunnel } from 'tunnel-ssh';
import { ERROR_CODES } from '../utils/constants.js';
import logger from '../utils/logger.js';

// 活跃的隧道连接存储
const activeTunnels = new Map();

/**
 * 创建 SSH 隧道配置
 * @param {object} config - 连接配置
 * @returns {object} tunnel-ssh 配置
 */
function createTunnelConfig(config) {
  const {
    sshHost,
    sshPort = 22,
    sshUsername,
    sshPassword,
    sshPrivateKey,
    sshPassphrase,
    dbHost,
    dbPort
  } = config;

  const tunnelConfig = {
    autoClose: false,
    forwardOpts: {
      autoClose: true
    }
  };

  const serverOptions = {
    port: 0, // 0 表示自动分配端口
    host: '127.0.0.1'
  };

  const sshOptions = {
    host: sshHost,
    port: sshPort,
    username: sshUsername
  };

  if (sshPassword) {
    sshOptions.password = sshPassword;
  } else if (sshPrivateKey) {
    sshOptions.privateKey = sshPrivateKey;
    if (sshPassphrase) {
      sshOptions.passphrase = sshPassphrase;
    }
  }

  const forwardOptions = {
    srcAddr: '127.0.0.1',
    srcPort: 0,
    dstAddr: dbHost,
    dstPort: dbPort
  };

  return { tunnelConfig, serverOptions, sshOptions, forwardOptions };
}

/**
 * 建立 SSH 隧道
 * @param {string} connectionId - 连接 ID
 * @param {object} config - SSH 配置
 * @returns {Promise<{localPort: number, tunnel: object}>}
 */
export async function createSSHTunnel(connectionId, config) {
  try {
    logger.info(`[sshTunnel] 为连接 ${connectionId} 创建 SSH 隧道`);

    const { tunnelConfig, serverOptions, sshOptions, forwardOptions } = createTunnelConfig(config);

    const [server, conn] = await createTunnel(
      serverOptions,
      sshOptions,
      forwardOptions,
      tunnelConfig
    );

    const localPort = server.address().port;

    // 存储隧道信息
    activeTunnels.set(connectionId, {
      server,
      conn,
      localPort,
      createdAt: new Date()
    });

    logger.info(`[sshTunnel] SSH 隧道创建成功，本地端口: ${localPort}`);
    return { localPort, tunnel: { server, conn } };
  } catch (err) {
    logger.error(`[sshTunnel] 创建 SSH 隧道失败: ${err.message}`);
    throw new Error(`${ERROR_CODES.SSH_ERROR.msg}: ${err.message}`);
  }
}

/**
 * 关闭 SSH 隧道
 * @param {string} connectionId - 连接 ID
 */
export function closeSSHTunnel(connectionId) {
  const tunnelInfo = activeTunnels.get(connectionId);
  if (tunnelInfo) {
    logger.info(`[sshTunnel] 关闭连接 ${connectionId} 的 SSH 隧道`);
    try {
      tunnelInfo.server.close();
      tunnelInfo.conn.end();
    } catch (err) {
      logger.error(`[sshTunnel] 关闭隧道时出错: ${err.message}`);
    }
    activeTunnels.delete(connectionId);
  }
}

/**
 * 获取活跃的 SSH 隧道信息
 * @param {string} connectionId - 连接 ID
 * @returns {object|null} 隧道信息或 null
 */
export function getActiveTunnel(connectionId) {
  return activeTunnels.get(connectionId) || null;
}

/**
 * 检查是否有活跃的 SSH 隧道
 * @param {string} connectionId - 连接 ID
 * @returns {boolean}
 */
export function hasActiveTunnel(connectionId) {
  return activeTunnels.has(connectionId);
}

/**
 * 关闭所有活跃的 SSH 隧道
 */
export function closeAllTunnels() {
  logger.info('[sshTunnel] 关闭所有 SSH 隧道');
  for (const connectionId of activeTunnels.keys()) {
    closeSSHTunnel(connectionId);
  }
}

// 进程退出时关闭所有隧道
process.on('SIGINT', () => {
  closeAllTunnels();
  process.exit();
});

process.on('SIGTERM', () => {
  closeAllTunnels();
  process.exit();
});
