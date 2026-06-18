/**
 * 设置控制器
 * 管理全局配置设置
 */
import { loadConfig, saveConfig } from '../services/configService.js';
import { DEFAULT_SETTINGS } from '../utils/constants.js';
import { success, error } from '../utils/response.js';
import { ERROR_CODES } from '../utils/constants.js';

/**
 * 获取全局设置
 * GET /api/settings
 */
export async function getSettings(req, res, next) {
  try {
    const config = loadConfig();
    const settings = config.settings || { ...DEFAULT_SETTINGS };
    return success(res, settings);
  } catch (err) {
    next(err);
  }
}

/**
 * 修改全局设置
 * PUT /api/settings
 */
export async function updateSettings(req, res, next) {
  try {
    const updates = req.body;
    if (!updates || typeof updates !== 'object') {
      return error(res, ERROR_CODES.PARAM_TYPE_ERROR, '请求体必须为 JSON 对象');
    }

    const config = loadConfig();

    // 合并设置（深拷贝避免引用问题）
    config.settings = {
      ...(config.settings || { ...DEFAULT_SETTINGS }),
      ...updates,
    };

    // 处理嵌套的 auth 对象
    if (updates.auth && typeof updates.auth === 'object') {
      config.settings.auth = {
        ...(config.settings.auth || { enabled: false }),
        ...updates.auth,
      };
    }

    saveConfig(config);

    return success(res, config.settings, '设置已保存');
  } catch (err) {
    next(err);
  }
}

/**
 * 重置设置为默认值
 * POST /api/settings/reset
 */
export async function resetSettings(req, res, next) {
  try {
    const config = loadConfig();
    config.settings = { ...DEFAULT_SETTINGS };
    saveConfig(config);

    return success(res, config.settings, '设置已重置为默认值');
  } catch (err) {
    next(err);
  }
}
