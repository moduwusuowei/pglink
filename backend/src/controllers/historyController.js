/**
 * SQL 历史与收藏控制器
 * 管理 SQL 执行历史记录和收藏脚本
 */
import { loadConfig, saveConfig } from '../services/configService.js';
import { success, error } from '../utils/response.js';
import { ERROR_CODES } from '../utils/constants.js';

/**
 * 获取 SQL 执行历史（对应 GET /api/sql/history）
 * 支持分页和关键字搜索
 * 参数：keyword（关键字搜索）、status（success/error）、page（页码）、pageSize（每页数量）
 */
export async function getHistory(req, res, next) {
  try {
    const { connId, keyword, status, page, pageSize } = req.query;
    const config = loadConfig();
    let history = config.history || [];

    // 按连接 ID 过滤
    if (connId) {
      history = history.filter((h) => h.connId === connId);
    }

    // 按关键字过滤（匹配 SQL 内容）
    if (keyword) {
      const kw = keyword.toLowerCase();
      history = history.filter((h) => h.sql && h.sql.toLowerCase().includes(kw));
    }

    // 按执行状态过滤
    if (status) {
      history = history.filter((h) => h.success === (status === 'success'));
    }

    // 分页处理
    const pageNum = Math.max(1, parseInt(page) || 1);
    const size = Math.max(1, Math.min(500, parseInt(pageSize) || 50));
    const total = history.length;
    const offset = (pageNum - 1) * size;
    const pagedHistory = history.slice(offset, offset + size);

    return success(res, {
      list: pagedHistory,
      total,
      page: pageNum,
      pageSize: size,
      totalPages: Math.ceil(total / size),
    });
  } catch (err) {
    next(err);
  }
}

/**
 * 获取 SQL 执行历史（兼容旧接口）
 * GET /api/history/list?connId=xxx&limit=50
 */
export async function listHistory(req, res, next) {
  try {
    const { connId, limit } = req.query;
    const config = loadConfig();
    let history = config.history || [];

    // 按连接 ID 过滤
    if (connId) {
      history = history.filter((h) => h.connId === connId);
    }

    // 限制返回数量
    const count = parseInt(limit) || 50;
    history = history.slice(0, count);

    return success(res, history);
  } catch (err) {
    next(err);
  }
}

/**
 * 清空 SQL 执行历史（对应 DELETE /api/sql/history）
 */
export async function clearHistory(req, res, next) {
  try {
    const connId = req.body?.connId || req.query?.connId;
    const config = loadConfig();

    if (connId) {
      // 清除指定连接的历史
      config.history = (config.history || []).filter((h) => h.connId !== connId);
    } else {
      // 清除全部历史
      config.history = [];
    }

    saveConfig(config);
    return success(res, null, '历史记录已清除');
  } catch (err) {
    next(err);
  }
}

/**
 * 删除单条历史记录（兼容旧接口）
 * DELETE /api/history/delete
 */
export async function deleteHistoryItem(req, res, next) {
  try {
    const id = req.body?.id || req.query?.id;
    if (!id) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: id');
    }

    const config = loadConfig();
    const index = (config.history || []).findIndex((h) => h.id === id);

    if (index === -1) {
      return error(res, ERROR_CODES.OPS_HISTORY_CLEAN_FAILED, '历史记录不存在');
    }

    config.history.splice(index, 1);
    saveConfig(config);

    return success(res, null, '历史记录已删除');
  } catch (err) {
    next(err);
  }
}

/**
 * 添加收藏脚本（对应 POST /api/sql/favorite）
 * 请求体：{ connId, name, sql, description }
 */
export async function addFavorite(req, res, next) {
  try {
    const { connId, name, sql, description } = req.body;

    if (!name || !sql) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: name, sql');
    }

    const config = loadConfig();
    config.favorites = config.favorites || [];

    // 生成唯一 ID
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

    const favorite = {
      id,
      connId: connId || null,
      name,
      sql,
      description: description || '',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    config.favorites.push(favorite);
    saveConfig(config);

    return success(res, favorite, '收藏脚本已添加');
  } catch (err) {
    next(err);
  }
}

/**
 * 更新收藏脚本（对应 PUT /api/sql/favorite）
 * 请求体：{ id, name, sql, description }
 */
export async function updateFavorite(req, res, next) {
  try {
    const { id, name, sql, description } = req.body;

    if (!id) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: id');
    }

    const config = loadConfig();
    const favorites = config.favorites || [];
    const index = favorites.findIndex((f) => f.id === id);

    if (index === -1) {
      return error(res, ERROR_CODES.OPS_FAVORITE_NOT_FOUND, '收藏脚本不存在');
    }

    // 更新字段
    if (name !== undefined) favorites[index].name = name;
    if (sql !== undefined) favorites[index].sql = sql;
    if (description !== undefined) favorites[index].description = description;
    favorites[index].updatedAt = Date.now();

    saveConfig(config);

    return success(res, favorites[index], '收藏脚本已更新');
  } catch (err) {
    next(err);
  }
}

/**
 * 获取收藏脚本列表（对应 GET /api/sql/favorite）
 * 支持按连接 ID 过滤
 */
export async function getFavorites(req, res, next) {
  try {
    const { connId } = req.query;
    const config = loadConfig();
    let favorites = config.favorites || [];

    // 按连接 ID 过滤
    if (connId) {
      favorites = favorites.filter((f) => f.connId === connId);
    }

    return success(res, favorites);
  } catch (err) {
    next(err);
  }
}

/**
 * 删除收藏脚本（对应 DELETE /api/sql/favorite）
 * 请求体：{ id }
 */
export async function deleteFavorite(req, res, next) {
  try {
    const id = req.body?.id || req.query?.id;

    if (!id) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: id');
    }

    const config = loadConfig();
    const favorites = config.favorites || [];
    const index = favorites.findIndex((f) => f.id === id);

    if (index === -1) {
      return error(res, ERROR_CODES.OPS_FAVORITE_NOT_FOUND, '收藏脚本不存在');
    }

    favorites.splice(index, 1);
    config.favorites = favorites;
    saveConfig(config);

    return success(res, null, '收藏脚本已删除');
  } catch (err) {
    next(err);
  }
}
