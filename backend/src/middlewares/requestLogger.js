/**
 * 请求日志中间件
 * 记录每个请求的方法、路径、状态码和耗时
 */
export default function requestLogger(req, res, next) {
  const startTime = Date.now();
  const { method, originalUrl } = req;

  // 监听响应完成事件
  res.on('finish', () => {
    const duration = Date.now() - startTime;
    const { statusCode } = res;
    const timestamp = new Date().toISOString();

    // 根据状态码选择日志级别
    const level = statusCode >= 500 ? 'ERROR' : statusCode >= 400 ? 'WARN' : 'INFO';

    console.log(
      `[${level}] ${timestamp} ${method} ${originalUrl} ${statusCode} ${duration}ms`
    );
  });

  next();
}
