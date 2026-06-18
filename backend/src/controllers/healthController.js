/**
 * 健康检查控制器
 * 提供服务健康状态检查接口
 */
import { success } from '../utils/response.js';

/**
 * 健康检查（对应 GET /api/health）
 * 返回服务运行状态
 */
export async function healthCheck(req, res, next) {
  try {
    return success(res, {
      status: 'ok',
      timestamp: Date.now(),
    }, '服务运行正常');
  } catch (err) {
    next(err);
  }
}
