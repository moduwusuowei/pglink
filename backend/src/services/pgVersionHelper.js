/**
 * PostgreSQL 版本兼容辅助模块
 * 集中管理跨版本（PG 10/11/12/13/14/15/16/17）的元数据查询差异
 *
 * 关键版本差异点：
 * - PG 10：没有 prokind 列（需用 proisagg + proiswindow）；包含 pg_temp_* 临时 schema
 * - PG 11：prokind 列引入（'f'=function, 'p'=procedure, 'a'=aggregate, 'w'=window）
 * - PG 12：移除 relhasoids 列；attgenerated 列引入；conparentid 列引入
 * - PG 13：pg_sequence 视图引入
 * - PG 14/15/16/17：基本兼容 PG 13
 */

import { pool as defaultPool } from '../db/pool.js';

const versionCache = new Map();

/**
 * 获取 PostgreSQL 大版本号（如 10、11、12、13、14、15、16、17）
 * 通过 SHOW server_version_num 计算（10.23 → 100023 → 10）
 * @param {object} [pool=defaultPool] - pg 连接池
 * @returns {Promise<number>} PostgreSQL 大版本号
 */
export async function getMajorVersion(pool = defaultPool) {
  if (versionCache.has(pool)) {
    return versionCache.get(pool);
  }
  const result = await pool.query('SHOW server_version_num');
  const verNum = parseInt(result.rows[0]?.server_version_num || '0', 10);
  const major = Math.floor(verNum / 10000);
  versionCache.set(pool, major);
  return major;
}

/**
 * 获取 PostgreSQL 完整版本字符串（如 PostgreSQL 10.23 ...）
 * @param {object} [pool=defaultPool] - pg 连接池
 * @returns {Promise<string>} 版本字符串
 */
export async function getVersionString(pool = defaultPool) {
  const result = await pool.query('SELECT version()');
  return result.rows[0]?.version || '';
}

/**
 * 判断是否使用 pg_sequence 单数视图（PG 13+ 才有）
 * @param {object} [pool=defaultPool] - pg 连接池
 * @returns {Promise<boolean>}
 */
export async function usePgSequenceView(pool = defaultPool) {
  const v = await getMajorVersion(pool);
  return v >= 13;
}

/**
 * 判断是否使用 prokind 列（PG 11+ 才有）
 * PG 10 中需用 proisagg + proiswindow 组合判断
 * @param {object} [pool=defaultPool] - pg 连接池
 * @returns {Promise<boolean>}
 */
export async function useProKind(pool = defaultPool) {
  const v = await getMajorVersion(pool);
  return v >= 11;
}

/**
 * 获取函数/过程的 kind 表达式（兼容 PG 10/11+）
 * 返回的 SQL 片段可直接用于 SELECT 列表
 * @param {object} [pool=defaultPool] - pg 连接池
 * @returns {Promise<string>} SQL 表达式
 */
export async function getProKindExpression(pool = defaultPool) {
  const v = await getMajorVersion(pool);
  if (v >= 11) {
    return `CASE p.prokind
              WHEN 'f' THEN 'FUNCTION'
              WHEN 'p' THEN 'PROCEDURE'
              WHEN 'a' THEN 'AGGREGATE'
              WHEN 'w' THEN 'WINDOW'
              ELSE 'UNKNOWN'
            END`;
  }
  // PG 10 fallback：prokind 不存在，用 proisagg + proiswindow
  return `CASE
            WHEN p.proisagg THEN 'AGGREGATE'
            WHEN p.proiswindow THEN 'WINDOW'
            ELSE 'FUNCTION'
          END`;
}

/**
 * 排除系统 schema 的 SQL 片段
 * PG 10 还会列出 pg_temp_1, pg_toast_temp_1 等临时 schema
 * @param {object} [pool=defaultPool] - pg 连接池
 * @returns {Promise<string>} WHERE 条件片段
 */
export async function getSchemaExclusion(pool = defaultPool) {
  const v = await getMajorVersion(pool);
  if (v >= 11) {
    return `nspname NOT IN ('pg_catalog', 'information_schema', 'pg_toast')`;
  }
  // PG 10 还需要排除 pg_temp_*
  return `(nspname NOT IN ('pg_catalog', 'information_schema', 'pg_toast')
            AND nspname NOT LIKE 'pg_temp_%'
            AND nspname NOT LIKE 'pg_toast_temp_%')`;
}

/**
 * 清除版本缓存（用于连接池重建等场景）
 * @param {object} [pool] - 指定 pool；不传则清空所有
 */
export function clearVersionCache(pool) {
  if (pool) {
    versionCache.delete(pool);
  } else {
    versionCache.clear();
  }
}
