/**
 * 导出控制器
 * 处理查询结果导出为 CSV 文件
 */
import fs from 'node:fs';
import path from 'node:path';
import { createObjectCsvWriter } from 'csv-writer';
import { LOGS_DIR } from '../config/index.js';
import { getPool } from '../services/connectionPool.js';
import { executeQuery } from '../services/sqlExecutor.js';
import { loadConfig } from '../services/configService.js';
import { success, error } from '../utils/response.js';
import { ERROR_CODES } from '../utils/constants.js';

/**
 * 导出查询结果为 CSV
 * POST /api/export/csv
 */
export async function exportCsv(req, res, next) {
  try {
    const { connId, sql, columns, fileName } = req.body;

    if (!connId || !sql || !columns) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: connId, sql, columns');
    }

    const pool = getPool(connId);
    if (!pool) {
      return error(res, ERROR_CODES.CONNECTION_REFUSED, '连接不存在或已断开');
    }

    // 获取全局设置
    const config = loadConfig();
    const settings = config.settings || {};
    const delimiter = settings.csvDelimiter || ',';

    // 执行查询（导出时不限制行数）
    const result = await executeQuery(pool, sql, {
      maxRows: 1000000, // 导出时允许更多行
      timeout: 120000,  // 更长的超时
    });

    if (result.success === false) {
      return error(res, result.error, result.error.msg);
    }

    if (!result.rows || result.rows.length === 0) {
      return error(res, ERROR_CODES.PARAM_INVALID, '查询结果为空，无数据可导出');
    }

    // 确保导出目录存在
    if (!fs.existsSync(LOGS_DIR)) {
      fs.mkdirSync(LOGS_DIR, { recursive: true });
    }

    // 生成文件名
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const safeFileName = fileName || `export_${timestamp}`;
    const filePath = path.join(LOGS_DIR, `${safeFileName}.csv`);

    // 构建 CSV 写入器
    const csvWriter = createObjectCsvWriter({
      path: filePath,
      header: columns.map((col) => ({
        id: col,
        title: col,
      })),
      fieldDelimiter: delimiter,
    });

    // 写入数据
    await csvWriter.writeRecords(result.rows);

    // 检查文件大小
    const stats = fs.statSync(filePath);

    return success(res, {
      filePath,
      fileName: `${safeFileName}.csv`,
      fileSize: stats.size,
      rowCount: result.rows.length,
    }, 'CSV 导出成功');
  } catch (err) {
    // 检查是否为磁盘空间不足
    if (err.code === 'ENOSPC') {
      return error(res, ERROR_CODES.CSV_EXPORT_SPACE, err.message);
    }
    // 检查是否为权限问题
    if (err.code === 'EACCES') {
      return error(res, ERROR_CODES.CSV_EXPORT_PERMISSION, err.message);
    }
    next(err);
  }
}

/**
 * 下载 CSV 文件
 * GET /api/export/download?file=xxx.csv
 */
export async function downloadFile(req, res, next) {
  try {
    const { file } = req.query;
    if (!file) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: file');
    }

    // 安全检查：防止路径遍历
    const safeName = path.basename(file);
    const filePath = path.join(LOGS_DIR, safeName);

    if (!fs.existsSync(filePath)) {
      return error(res, ERROR_CODES.PARAM_INVALID, '文件不存在');
    }

    // 设置下载响应头
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(safeName)}"`);

    // 流式传输文件
    const fileStream = fs.createReadStream(filePath);
    fileStream.pipe(res);
  } catch (err) {
    next(err);
  }
}
