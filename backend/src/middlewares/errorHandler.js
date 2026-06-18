/**
 * 全局异常处理中间件
 * 捕获所有未处理的错误，返回统一错误结构
 */
import { serverError } from '../utils/response.js';

export default function errorHandler(err, req, res, next) {
  // 已经设置过响应头的情况，交给 Express 默认处理
  if (res.headersSent) {
    return next(err);
  }

  console.error(`[errorHandler] ${new Date().toISOString()} ${req.method} ${req.path}`);
  console.error(err.stack || err.message);

  // 如果是自定义的业务错误（带有 code/category 属性）
  if (err.code && err.category) {
    return res.status(err.httpStatus || 400).json({
      code: err.code,
      success: false,
      category: err.category,
      message: err.message,
      detail: process.env.NODE_ENV === 'development' ? err.stack : undefined,
      timestamp: Date.now(),
    });
  }

  // 其他未预期的错误
  return serverError(res, err.message || '内部服务异常');
}
