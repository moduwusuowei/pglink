/**
 * PgLink 后端入口文件
 * 创建 Express 应用，注册中间件和路由，启动 HTTP 服务
 */
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { config } from 'dotenv';

// 加载环境变量
config();

// 导入配置
import { DEFAULT_PORT, DIST_DIR, LOGS_DIR } from './config/index.js';

// 导入中间件
import requestLogger from './middlewares/requestLogger.js';
import errorHandler from './middlewares/errorHandler.js';
import createAuthMiddleware from './middlewares/auth.js';

// 导入路由
import router from './routes/index.js';

// 导入服务
import { initConfig } from './services/configService.js';
import { removeAllPools } from './services/connectionPool.js';
import logger from './utils/logger.js';

// ==================== 初始化 ====================

// 确保日志目录存在
if (!fs.existsSync(LOGS_DIR)) {
  fs.mkdirSync(LOGS_DIR, { recursive: true });
}

// 初始化配置文件（不存在则创建默认配置）
let appConfig;
try {
  appConfig = initConfig();
} catch (err) {
  logger.error('[app] 配置文件初始化失败:', err.message);
  appConfig = { settings: {} };
}

const settings = appConfig.settings || {};

// ==================== 创建 Express 应用 ====================

const app = express();

// Helmet 安全头
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'", "'unsafe-inline'"]
    }
  },
  crossOriginEmbedderPolicy: false
}));

// 限流中间件
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 分钟
  max: 1000, // 每个 IP 最多 1000 个请求
  message: {
    code: 429,
    success: false,
    message: '请求过于频繁，请稍后再试'
  },
  standardHeaders: true,
  legacyHeaders: false
});
app.use('/api/', limiter);

// CORS 跨域支持
const corsOrigins = process.env.CORS_ORIGINS ? process.env.CORS_ORIGINS.split(',') : true;
app.use(cors({ origin: corsOrigins }));

// JSON 请求体解析（限制 10MB）
app.use(express.json({ limit: '10mb' }));

// URL 编码请求体解析
app.use(express.urlencoded({ extended: true }));

// 请求日志中间件
app.use(requestLogger);

// Token 认证中间件（可选，根据配置决定是否启用）
app.use(createAuthMiddleware(settings));

// API 路由
app.use(router);

// 健康检查接口
app.get('/api/health', (req, res) => {
  res.json({
    code: 0,
    success: true,
    message: 'PgLink 服务运行中',
    data: {
      version: '2.1.0',
      uptime: process.uptime(),
      timestamp: Date.now(),
    },
  });
});

// 托管前端静态文件（dist 目录）
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  // SPA 路由回退：非 API 请求返回 index.html
  app.get('*', (req, res) => {
    if (!req.path.startsWith('/api/')) {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    }
  });
}

// 全局异常处理中间件（必须放在最后）
app.use(errorHandler);

// ==================== 启动服务 ====================

const PORT = process.env.PORT || DEFAULT_PORT;

const server = app.listen(PORT, () => {
  logger.info('========================================');
  logger.info(`  PgLink Backend v2.1.0`);
  logger.info(`  服务已启动: http://localhost:${PORT}`);
  logger.info(`  配置文件: ${new URL('./pglink.config.json', import.meta.url).pathname}`);
  logger.info('========================================');
});

// ==================== 优雅关闭 ====================

async function gracefulShutdown(signal) {
  logger.info(`\n[app] 收到 ${signal} 信号，开始优雅关闭...`);

  // 停止接收新请求
  server.close(() => {
    logger.info('[app] HTTP 服务器已关闭');
  });

  // 销毁所有连接池
  try {
    await removeAllPools();
    logger.info('[app] 所有连接池已销毁');
  } catch (err) {
    logger.error('[app] 连接池清理失败:', err.message);
  }

  process.exit(0);
}

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

// 未捕获异常处理
process.on('uncaughtException', (err) => {
  logger.error('[app] 未捕获的异常:', err);
});

process.on('unhandledRejection', (reason) => {
  logger.error('[app] 未处理的 Promise 拒绝:', reason);
});

export default app;
