/**
 * 配置管理入口
 * 导出配置文件路径常量
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// 获取当前文件所在目录的父目录（即 backend/）
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 项目根目录（backend/）
export const PROJECT_ROOT = path.resolve(__dirname, '../..');

// 配置文件路径
export const CONFIG_PATH = path.join(PROJECT_ROOT, 'pglink.config.json');

// 日志目录
export const LOGS_DIR = path.join(PROJECT_ROOT, 'logs');

// 前端静态文件目录
export const DIST_DIR = path.join(PROJECT_ROOT, 'frontend', 'dist');

// 默认服务端口
export const DEFAULT_PORT = 3000;
