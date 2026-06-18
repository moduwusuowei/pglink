/**
 * 统一响应封装工具
 * 提供成功和失败的标准响应格式
 */

/**
 * 成功响应
 * @param {object} res - Express response 对象
 * @param {*} data - 响应数据
 * @param {string} [message='操作成功'] - 提示消息
 */
export function success(res, data = null, message = '操作成功') {
  return res.json({
    code: 0,
    success: true,
    message,
    data,
    timestamp: Date.now(),
  });
}

/**
 * 错误响应
 * 业务级别的错误统一返回 HTTP 200 + 业务错误码(code != 0)，
 * 避免 axios 错误拦截器把响应当成网络错误吞掉响应体。
 * 真正的 HTTP 错误（如 401/404/500）由 express 框架或 serverError() 处理。
 * @param {object} res - Express response 对象
 * @param {object} errorInfo - 错误信息对象 { code, category, msg }
 * @param {string} [detail] - 详细错误信息（可选，用于调试）
 */
export function error(res, errorInfo, detail = null) {
  return res.json({
    code: errorInfo.code,
    success: false,
    category: errorInfo.category,
    message: errorInfo.msg,
    detail,
    timestamp: Date.now(),
  });
}

/**
 * 内部服务器错误响应（500）
 * @param {object} res - Express response 对象
 * @param {string} [message='内部服务异常'] - 错误消息
 */
export function serverError(res, message = '内部服务异常') {
  return res.status(500).json({
    code: 500,
    success: false,
    category: 'SYSTEM',
    message,
    timestamp: Date.now(),
  });
}
