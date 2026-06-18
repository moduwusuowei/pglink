/**
 * Token 认证中间件（可选）
 * 检查 Authorization header 中的 Bearer Token
 * 仅在配置中 auth.enabled 为 true 时生效
 */
import { ERROR_CODES } from '../utils/constants.js';
import { error } from '../utils/response.js';

/**
 * 创建认证中间件实例
 * @param {object} settings - 全局设置对象
 * @returns {function} Express 中间件
 */
export default function createAuthMiddleware(settings) {
  return function authMiddleware(req, res, next) {
    // 如果认证未启用，直接跳过
    if (!settings?.auth?.enabled) {
      return next();
    }

    const authHeader = req.headers.authorization;

    // 检查是否提供了 Token
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return error(res, ERROR_CODES.AUTH_TOKEN_INVALID, '缺少 Authorization Bearer Token');
    }

    const token = authHeader.substring(7);

    // 检查 Token 是否为空
    if (!token) {
      return error(res, ERROR_CODES.AUTH_TOKEN_INVALID, 'Token 不能为空');
    }

    // 简单验证：检查 Token 格式（实际项目中应使用 JWT 等标准方案）
    if (token.length < 16) {
      return error(res, ERROR_CODES.AUTH_TOKEN_INVALID, 'Token 格式无效');
    }

    // TODO: 实际项目中应验证 JWT 签名、过期时间等
    // 这里仅做基本格式校验，后续可扩展为完整的 JWT 验证

    next();
  };
}
