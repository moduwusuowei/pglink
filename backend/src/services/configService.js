/**
 * 配置文件读写服务
 * 负责加载、保存、初始化 pglink.config.json
 * 密码字段在保存时加密，读取时解密
 */
import fs from 'node:fs';
import path from 'node:path';
import { CONFIG_PATH } from '../config/index.js';
import { DEFAULT_SETTINGS } from '../utils/constants.js';
import { encrypt, decrypt } from '../utils/crypto.js';
import { v4 as uuidv4 } from 'uuid';

/**
 * 返回默认配置结构
 * @returns {object} 默认配置对象
 */
export function getDefaultConfig() {
  return {
    version: '2.1.0',
    connections: [],
    settings: { ...DEFAULT_SETTINGS },
    favorites: [],
    history: [],
  };
}

/**
 * 读取配置文件
 * @returns {object} 配置对象（密码已解密）
 */
export function loadConfig() {
  try {
    if (!fs.existsSync(CONFIG_PATH)) {
      return getDefaultConfig();
    }

    const raw = fs.readFileSync(CONFIG_PATH, 'utf8');
    const config = JSON.parse(raw);

    // 解密所有连接的密码字段
    if (Array.isArray(config.connections)) {
      config.connections = config.connections.map((conn) => {
        if (conn.password && conn.password !== '****') {
          try {
            conn.password = decrypt(conn.password);
          } catch {
            // 解密失败保持原样
          }
        }
        return conn;
      });
    }

    return config;
  } catch (err) {
    throw new Error(`配置文件读取失败: ${err.message}`);
  }
}

/**
 * 保存配置文件
 * @param {object} config - 配置对象（密码应为明文，保存时自动加密）
 */
export function saveConfig(config) {
  try {
    // 深拷贝，避免修改原始对象
    const data = JSON.parse(JSON.stringify(config));

    // 加密所有连接的密码字段
    if (Array.isArray(data.connections)) {
      data.connections = data.connections.map((conn) => {
        if (conn.password && conn.password !== '****') {
          try {
            conn.password = encrypt(conn.password);
          } catch {
            // 加密失败保持原样
          }
        }
        return conn;
      });
    }

    // 确保目录存在
    const dir = path.dirname(CONFIG_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    fs.writeFileSync(CONFIG_PATH, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    throw new Error(`配置文件保存失败: ${err.message}`);
  }
}

/**
 * 初始化配置文件（不存在则创建默认配置）
 * @returns {object} 配置对象
 */
export function initConfig() {
  if (!fs.existsSync(CONFIG_PATH)) {
    const defaultConfig = getDefaultConfig();
    saveConfig(defaultConfig);
    console.log(`[config] 已创建默认配置文件: ${CONFIG_PATH}`);
    return defaultConfig;
  }

  const config = loadConfig();
  console.log(`[config] 已加载配置文件: ${CONFIG_PATH}`);
  return config;
}

/**
 * 生成唯一连接 ID
 * @returns {string} UUID
 */
export function generateConnId() {
  return uuidv4();
}
