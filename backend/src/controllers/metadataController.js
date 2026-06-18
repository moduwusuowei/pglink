/**
 * 元数据查询控制器
 * 提供数据库元数据查询接口（Schema、表、列、索引、视图、函数、序列、触发器、外键、扩展、自定义类型等）
 */
import { getPool } from '../services/connectionPool.js';
import { success, error } from '../utils/response.js';
import { ERROR_CODES } from '../utils/constants.js';

/**
 * 获取数据库列表
 * GET /api/metadata/databases?connId=xxx
 */
export async function listDatabases(req, res, next) {
  try {
    const { connId } = req.query;
    if (!connId) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: connId');
    }

    const pool = getPool(connId);
    if (!pool) {
      return error(res, ERROR_CODES.CONNECTION_REFUSED, '连接不存在或已断开');
    }

    const result = await pool.query(
      `SELECT datname, pg_size_pretty(pg_database_size(datname)) as size
       FROM pg_database
       WHERE datistemplate = false
       ORDER BY datname`
    );

    return success(res, result.rows);
  } catch (err) {
    next(err);
  }
}

/**
 * 获取 Schema 列表
 * GET /api/schema/list?connId=xxx
 */
export async function listSchemas(req, res, next) {
  try {
    const { connId } = req.query;
    if (!connId) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: connId');
    }

    const pool = getPool(connId);
    if (!pool) {
      return error(res, ERROR_CODES.CONNECTION_REFUSED, '连接不存在或已断开');
    }

    const result = await pool.query(
      `SELECT schema_name
       FROM information_schema.schemata
       WHERE schema_name NOT IN ('pg_catalog', 'information_schema', 'pg_toast')
       ORDER BY schema_name`
    );

    return success(res, result.rows);
  } catch (err) {
    next(err);
  }
}

/**
 * 获取表列表
 * GET /api/table/list?connId=xxx&schema=xxx
 */
export async function listTables(req, res, next) {
  try {
    const { connId, schema } = req.query;
    if (!connId) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: connId');
    }

    const pool = getPool(connId);
    if (!pool) {
      return error(res, ERROR_CODES.CONNECTION_REFUSED, '连接不存在或已断开');
    }

    const schemaName = schema || 'public';
    const result = await pool.query(
      `SELECT
         table_schema,
         table_name,
         obj_description((quote_ident(table_schema) || '.' || quote_ident(table_name))::regclass, 'pg_class') as table_comment,
         pg_size_pretty(pg_total_relation_size(quote_ident(table_schema) || '.' || quote_ident(table_name))) as total_size
       FROM information_schema.tables
       WHERE table_schema = $1 AND table_type = 'BASE TABLE'
       ORDER BY table_name`,
      [schemaName]
    );

    return success(res, result.rows);
  } catch (err) {
    next(err);
  }
}

/**
 * 获取表字段详情（对应 GET /api/table/meta）
 * 查询表的列信息、主键、索引、注释等完整元数据
 */
export async function getTableMeta(req, res, next) {
  try {
    const { connId, schema, table } = req.query;
    if (!connId || !table) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: connId, table');
    }

    const pool = getPool(connId);
    if (!pool) {
      return error(res, ERROR_CODES.CONNECTION_REFUSED, '连接不存在或已断开');
    }

    const schemaName = schema || 'public';
    const startTime = Date.now();

    // 查询列信息
    const columnsResult = await pool.query(
      `SELECT
         c.column_name,
         c.data_type,
         c.character_maximum_length,
         c.numeric_precision,
         c.numeric_scale,
         c.is_nullable,
         c.column_default,
         c.ordinal_position,
         col_description((quote_ident($1) || '.' || quote_ident($2))::regclass, c.ordinal_position) as column_comment
       FROM information_schema.columns c
       WHERE c.table_schema = $1 AND c.table_name = $2
       ORDER BY c.ordinal_position`,
      [schemaName, table]
    );

    // 查询主键信息
    const pkResult = await pool.query(
      `SELECT
         kcu.column_name,
         tc.constraint_name
       FROM information_schema.table_constraints tc
       JOIN information_schema.key_column_usage kcu
         ON tc.constraint_name = kcu.constraint_name
         AND tc.table_schema = kcu.table_schema
       WHERE tc.table_schema = $1
         AND tc.table_name = $2
         AND tc.constraint_type = 'PRIMARY KEY'`,
      [schemaName, table]
    );

    // 查询索引信息
    const indexesResult = await pool.query(
      `SELECT
         i.relname as index_name,
         a.attname as column_name,
         am.amname as index_type,
         ix.indisunique as is_unique,
         ix.indisprimary as is_primary
       FROM pg_index ix
       JOIN pg_class t ON t.oid = ix.indrelid
       JOIN pg_class i ON i.oid = ix.indexrelid
       JOIN pg_am am ON am.oid = i.relam
       JOIN pg_namespace n ON n.oid = t.relnamespace
       JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(ix.indkey)
       WHERE n.nspname = $1 AND t.relname = $2
       ORDER BY i.relname, a.attnum`,
      [schemaName, table]
    );

    const duration = Date.now() - startTime;

    return success(res, {
      schema: schemaName,
      table,
      columns: columnsResult.rows,
      primaryKey: pkResult.rows.map((r) => r.column_name),
      indexes: indexesResult.rows,
      duration,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * 获取视图列表
 * GET /api/view/list?connId=xxx&schema=xxx
 */
export async function listViews(req, res, next) {
  try {
    const { connId, schema } = req.query;
    if (!connId) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: connId');
    }

    const pool = getPool(connId);
    if (!pool) {
      return error(res, ERROR_CODES.CONNECTION_REFUSED, '连接不存在或已断开');
    }

    const schemaName = schema || 'public';
    const result = await pool.query(
      `SELECT table_schema, table_name
       FROM information_schema.views
       WHERE table_schema = $1
       ORDER BY table_name`,
      [schemaName]
    );

    return success(res, result.rows);
  } catch (err) {
    next(err);
  }
}

/**
 * 获取视图定义详情（对应 GET /api/view/meta）
 * 查询视图的列信息和视图定义 SQL
 */
export async function getViewMeta(req, res, next) {
  try {
    const { connId, schema, view } = req.query;
    if (!connId || !view) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: connId, view');
    }

    const pool = getPool(connId);
    if (!pool) {
      return error(res, ERROR_CODES.CONNECTION_REFUSED, '连接不存在或已断开');
    }

    const schemaName = schema || 'public';
    const startTime = Date.now();

    // 查询视图列信息
    const columnsResult = await pool.query(
      `SELECT
         column_name,
         data_type,
         character_maximum_length,
         numeric_precision,
         numeric_scale,
         is_nullable,
         ordinal_position
       FROM information_schema.columns
       WHERE table_schema = $1 AND table_name = $2
       ORDER BY ordinal_position`,
      [schemaName, view]
    );

    // 查询视图定义
    const defResult = await pool.query(
      `SELECT pg_get_viewdef(c.oid, true) as view_definition
       FROM pg_class c
       JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = $1 AND c.relname = $2`,
      [schemaName, view]
    );

    const duration = Date.now() - startTime;

    return success(res, {
      schema: schemaName,
      view,
      columns: columnsResult.rows,
      definition: defResult.rows[0]?.view_definition || '',
      duration,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * 获取表的列信息
 * GET /api/metadata/columns?connId=xxx&schema=xxx&table=xxx
 */
export async function listColumns(req, res, next) {
  try {
    const { connId, schema, table } = req.query;
    if (!connId || !table) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: connId, table');
    }

    const pool = getPool(connId);
    if (!pool) {
      return error(res, ERROR_CODES.CONNECTION_REFUSED, '连接不存在或已断开');
    }

    const schemaName = schema || 'public';
    const result = await pool.query(
      `SELECT
         column_name,
         data_type,
         character_maximum_length,
         numeric_precision,
         numeric_scale,
         is_nullable,
         column_default,
         col_description((quote_ident($1) || '.' || quote_ident($2))::regclass, ordinal_position) as column_comment,
         ordinal_position
       FROM information_schema.columns
       WHERE table_schema = $1 AND table_name = $2
       ORDER BY ordinal_position`,
      [schemaName, table]
    );

    return success(res, result.rows);
  } catch (err) {
    next(err);
  }
}

/**
 * 获取表的索引信息
 * GET /api/table/index?connId=xxx&schema=xxx&table=xxx
 */
export async function listIndexes(req, res, next) {
  try {
    const { connId, schema, table } = req.query;
    if (!connId || !table) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: connId, table');
    }

    const pool = getPool(connId);
    if (!pool) {
      return error(res, ERROR_CODES.CONNECTION_REFUSED, '连接不存在或已断开');
    }

    const schemaName = schema || 'public';
    const result = await pool.query(
      `SELECT
         i.relname as index_name,
         a.attname as column_name,
         am.amname as index_type,
         ix.indisunique as is_unique,
         ix.indisprimary as is_primary
       FROM pg_index ix
       JOIN pg_class t ON t.oid = ix.indrelid
       JOIN pg_class i ON i.oid = ix.indexrelid
       JOIN pg_am am ON am.oid = i.relam
       JOIN pg_namespace n ON n.oid = t.relnamespace
       JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(ix.indkey)
       WHERE n.nspname = $1 AND t.relname = $2
       ORDER BY i.relname, a.attnum`,
      [schemaName, table]
    );

    return success(res, result.rows);
  } catch (err) {
    next(err);
  }
}

/**
 * 获取表的约束信息
 * GET /api/metadata/constraints?connId=xxx&schema=xxx&table=xxx
 */
export async function listConstraints(req, res, next) {
  try {
    const { connId, schema, table } = req.query;
    if (!connId || !table) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: connId, table');
    }

    const pool = getPool(connId);
    if (!pool) {
      return error(res, ERROR_CODES.CONNECTION_REFUSED, '连接不存在或已断开');
    }

    const schemaName = schema || 'public';
    const result = await pool.query(
      `SELECT
         tc.constraint_name,
         tc.constraint_type,
         kcu.column_name,
         ccu.table_name as foreign_table_name,
         ccu.column_name as foreign_column_name
       FROM information_schema.table_constraints tc
       JOIN information_schema.key_column_usage kcu
         ON tc.constraint_name = kcu.constraint_name AND tc.table_schema = kcu.table_schema
       LEFT JOIN information_schema.constraint_column_usage ccu
         ON ccu.constraint_name = tc.constraint_name AND ccu.table_schema = tc.table_schema
       WHERE tc.table_schema = $1 AND tc.table_name = $2
       ORDER BY tc.constraint_type, tc.constraint_name`,
      [schemaName, table]
    );

    return success(res, result.rows);
  } catch (err) {
    next(err);
  }
}

/**
 * 获取函数/存储过程列表
 * GET /api/function/list?connId=xxx&schema=xxx
 */
export async function listFunctions(req, res, next) {
  try {
    const { connId, schema } = req.query;
    if (!connId) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: connId');
    }

    const pool = getPool(connId);
    if (!pool) {
      return error(res, ERROR_CODES.CONNECTION_REFUSED, '连接不存在或已断开');
    }

    const schemaName = schema || 'public';
    const result = await pool.query(
      `SELECT
         p.proname as function_name,
         pg_get_function_arguments(p.oid) as arguments,
         pg_get_function_result(p.oid) as return_type,
         l.lanname as language
       FROM pg_proc p
       JOIN pg_namespace n ON n.oid = p.pronamespace
       JOIN pg_language l ON l.oid = p.prolang
       WHERE n.nspname = $1
       ORDER BY p.proname`,
      [schemaName]
    );

    return success(res, result.rows);
  } catch (err) {
    next(err);
  }
}

/**
 * 获取函数详情（对应 GET /api/function/meta）
 * 查询函数的完整定义、参数、返回类型、源代码等
 */
export async function getFunctionMeta(req, res, next) {
  try {
    const { connId, schema, function: funcName } = req.query;
    if (!connId || !funcName) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: connId, function');
    }

    const pool = getPool(connId);
    if (!pool) {
      return error(res, ERROR_CODES.CONNECTION_REFUSED, '连接不存在或已断开');
    }

    const schemaName = schema || 'public';
    const startTime = Date.now();

    // 查询函数详情
    const result = await pool.query(
      `SELECT
         p.proname as function_name,
         pg_get_function_arguments(p.oid) as arguments,
         pg_get_function_result(p.oid) as return_type,
         l.lanname as language,
         p.provolatile as volatility,
         p.proisstrict as is_strict,
         p.prosecdef as security_definer,
         p.prosrc as source_code,
         pg_get_functiondef(p.oid) as function_definition
       FROM pg_proc p
       JOIN pg_namespace n ON n.oid = p.pronamespace
       JOIN pg_language l ON l.oid = p.prolang
       WHERE n.nspname = $1 AND p.proname = $2`,
      [schemaName, funcName]
    );

    if (result.rows.length === 0) {
      return error(res, ERROR_CODES.FUNCTION_NOT_FOUND, `函数不存在: ${schemaName}.${funcName}`);
    }

    const duration = Date.now() - startTime;

    return success(res, {
      ...result.rows[0],
      duration,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * 获取序列列表（对应 GET /api/sequence/list）
 * 查询指定 Schema 下的所有序列
 */
export async function listSequences(req, res, next) {
  try {
    const { connId, schema } = req.query;
    if (!connId) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: connId');
    }

    const pool = getPool(connId);
    if (!pool) {
      return error(res, ERROR_CODES.CONNECTION_REFUSED, '连接不存在或已断开');
    }

    const schemaName = schema || 'public';
    const startTime = Date.now();

    const result = await pool.query(
      `SELECT
         c.relname as sequence_name,
         n.nspname as schema_name,
         pg_size_pretty(pg_relation_size(c.oid)) as size
       FROM pg_class c
       JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE c.relkind = 'S' AND n.nspname = $1
       ORDER BY c.relname`,
      [schemaName]
    );

    const duration = Date.now() - startTime;

    return success(res, {
      sequences: result.rows,
      duration,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * 获取序列详情（对应 GET /api/sequence/meta）
 * 查询序列的完整属性、当前值、DDL、依赖关系
 * 兼容 PostgreSQL 10-12 和 13+（pg_sequence 视图是 13+ 引入的）
 */
export async function getSequenceMeta(req, res, next) {
  try {
    const { connId, schema, sequenceName } = req.query;
    if (!connId || !sequenceName) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: connId, sequenceName');
    }

    const pool = getPool(connId);
    if (!pool) {
      return error(res, ERROR_CODES.CONNECTION_REFUSED, '连接不存在或已断开');
    }

    const schemaName = schema || 'public';
    const startTime = Date.now();

    // 检测 PostgreSQL 大版本（pg_sequence 视图是 13+ 才有）
    const verResult = await pool.query('SHOW server_version_num');
    const verNum = parseInt(verResult.rows[0]?.server_version_num || '0', 10);
    const majorVer = Math.floor(verNum / 10000);
    const usePgSequenceView = majorVer >= 13;

    let seq;

    if (usePgSequenceView) {
      // PostgreSQL 13+：使用 pg_sequence 视图
      const seqResult = await pool.query(
        `SELECT
           c.relname as name,
           n.nspname as schema,
           t.typname as data_type,
           s.seqstart as start_value,
           s.seqmin as min_value,
           s.seqmax as max_value,
           s.seqincrement as increment_by,
           s.seqcache as cache_size,
           s.seqcycle as cycle,
           (s.last_value IS NOT NULL) as has_current,
           s.last_value as current_value,
           obj_description(c.oid, 'pg_class') as comment
         FROM pg_class c
         JOIN pg_namespace n ON n.oid = c.relnamespace
         JOIN pg_sequence s ON s.seqrelid = c.oid
         JOIN pg_type t ON t.oid = s.seqtypid
         WHERE c.relkind = 'S' AND n.nspname = $1 AND c.relname = $2`,
        [schemaName, sequenceName]
      );

      if (seqResult.rows.length === 0) {
        return error(res, ERROR_CODES.SEQUENCE_NOT_FOUND, `序列不存在: ${schemaName}.${sequenceName}`);
      }
      seq = seqResult.rows[0];
    } else {
      // PostgreSQL 10-12 兼容方案：
      // 1. 从 pg_class 拿基本信息（类型固定为 bigint，参数走 reloptions 解析，默认为空则用默认）
      // 2. 通过查询序列伪视图拿 current_value（last_value）
      const seqResult = await pool.query(
        `SELECT
           c.relname as name,
           n.nspname as schema,
           'bigint' as data_type,
           c.reloptions,
           obj_description(c.oid, 'pg_class') as comment
         FROM pg_class c
         JOIN pg_namespace n ON n.oid = c.relnamespace
         WHERE c.relkind = 'S' AND n.nspname = $1 AND c.relname = $2`,
        [schemaName, sequenceName]
      );

      if (seqResult.rows.length === 0) {
        return error(res, ERROR_CODES.SEQUENCE_NOT_FOUND, `序列不存在: ${schemaName}.${sequenceName}`);
      }
      const basic = seqResult.rows[0];

      // 解析 reloptions（PG 10 中默认创建的序列 reloptions 为 null，使用默认值）
      const opts = parseRelOptions(basic);

      // 通过查询序列伪视图拿 last_value（不消耗序列值，只读）
      let hasCurrent = false;
      let currentValue = null;
      try {
        const seqViewResult = await pool.query(
          `SELECT last_value, is_called FROM "${schemaName}"."${sequenceName}"`
        );
        if (seqViewResult.rows.length > 0) {
          hasCurrent = true;
          currentValue = seqViewResult.rows[0].last_value;
        }
      } catch {
        // 序列伪视图查询失败，忽略（保持默认值）
      }

      seq = {
        ...basic,
        start_value: opts.start,
        min_value: opts.minvalue,
        max_value: opts.maxvalue,
        increment_by: opts.increment,
        cache_size: opts.cache,
        cycle: opts.cycle,
        has_current: hasCurrent,
        current_value: currentValue
      };
    }

    // 查询依赖关系（哪些表/字段使用了此序列）
    const depsResult = await pool.query(
      `SELECT
         d.refobjid::regclass::text as table_name,
         a.attname as column_name,
         'OWNED BY' as type
       FROM pg_depend d
       JOIN pg_class c ON c.oid = d.objid
       JOIN pg_namespace n ON n.oid = c.relnamespace
       JOIN pg_class tc ON tc.oid = d.refobjid
       JOIN pg_attribute a ON a.attrelid = tc.oid AND a.attnum = d.refobjsubid
       WHERE d.classid = 'pg_class'::regclass
         AND d.refclassid = 'pg_class'::regclass
         AND c.relkind = 'S'
         AND n.nspname = $1
         AND c.relname = $2`,
      [schemaName, sequenceName]
    );

    // 构造 DDL
    const ddl = generateSequenceDDL(seq);

    const duration = Date.now() - startTime;

    return success(res, {
      name: seq.name,
      schema: seq.schema,
      dataType: seq.data_type,
      currentValue: seq.has_current ? seq.current_value : '未使用',
      startValue: seq.start_value,
      minValue: seq.min_value,
      maxValue: seq.max_value,
      increment: seq.increment_by,
      cacheSize: seq.cache_size,
      cycle: seq.cycle,
      comment: seq.comment || '',
      ddl,
      dependencies: depsResult.rows,
      duration
    });
  } catch (err) {
    next(err);
  }
}

/**
 * 构造序列的 DDL 语句
 */
function generateSequenceDDL(seq) {
  const lines = [];
  lines.push(`-- Sequence: ${seq.schema}.${seq.name}`);
  lines.push(`-- DROP SEQUENCE IF EXISTS ${seq.schema}.${seq.name};`);
  lines.push('');
  lines.push(`CREATE SEQUENCE ${seq.schema}.${seq.name}`);
  lines.push(`    INCREMENT BY ${seq.increment_by}`);
  lines.push(`    MINVALUE ${seq.min_value}`);
  lines.push(`    MAXVALUE ${seq.max_value}`);
  lines.push(`    START WITH ${seq.start_value}`);
  lines.push(`    CACHE ${seq.cache_size}`);
  lines.push(`    ${seq.cycle ? 'CYCLE' : 'NO CYCLE'};`);
  if (seq.comment) {
    lines.push('');
    lines.push(`COMMENT ON SEQUENCE ${seq.schema}.${seq.name} IS '${seq.comment}';`);
  }
  return lines.join('\n');
}

/**
 * 解析 pg_class.reloptions 字符串数组，提取序列参数
 * PostgreSQL 10-12 中默认创建的序列 reloptions 为 null，此处使用系统默认值
 * 返回字符串类型以避免 BigInt JSON 序列化问题（前端用 String 显示即可）
 * @param {object} row - pg_class 查询结果行（含 reloptions 字段）
 * @returns {object} - { start, minvalue, maxvalue, increment, cache, cycle }
 */
function parseRelOptions(row) {
  // PostgreSQL 序列默认值（与 CREATE SEQUENCE 不带任何参数时的系统默认一致）
  const defaults = {
    start: '1',
    minvalue: '1',
    maxvalue: '9223372036854775807',  // bigint 上限
    increment: '1',
    cache: '1',
    cycle: false
  };

  const options = row?.reloptions;
  if (!options || !Array.isArray(options) || options.length === 0) {
    return defaults;
  }

  const result = { ...defaults };
  for (const opt of options) {
    // reloptions 格式为 "key=value"，序列参数常见的有：
    // start, increment, minvalue, maxvalue, cache, cycle
    const idx = opt.indexOf('=');
    if (idx < 0) continue;
    const key = opt.substring(0, idx).trim().toLowerCase();
    const value = opt.substring(idx + 1).trim();

    if (key === 'start') result.start = value;
    else if (key === 'increment') result.increment = value;
    else if (key === 'minvalue') result.minvalue = value;
    else if (key === 'maxvalue') result.maxvalue = value;
    else if (key === 'cache') result.cache = value;
    else if (key === 'cycle') result.cycle = (value === '1' || value === 'true' || value === 'on');
  }
  return result;
}

/**
 * 校验序列名合法性（防止 SQL 注入）
 * 只允许字母数字下划线，长度 1-63
 */
function isValidIdentifier(name) {
  return typeof name === 'string' && /^[a-zA-Z_][a-zA-Z0-9_]{0,62}$/.test(name);
}

/**
 * 校验 schema 名合法性
 */
function isValidSchema(name) {
  return typeof name === 'string' && /^[a-zA-Z_][a-zA-Z0-9_]{0,62}$/.test(name);
}

/**
 * 转义单引号（用于 COMMENT ON SEQUENCE 等场景）
 */
function escapeSingleQuote(s) {
  if (s == null) return '';
  return String(s).replace(/'/g, "''");
}

/**
 * 创建序列（对应 POST /api/sequence/create）
 * 请求体：{ connId, schema, sequenceName, start, increment, minValue, maxValue, cache, cycle, dataType, comment }
 */
export async function createSequence(req, res, next) {
  try {
    const {
      connId, schema, sequenceName,
      start, increment, minValue, maxValue, cache, cycle, comment
    } = req.body || {};

    if (!connId || !sequenceName) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: connId, sequenceName');
    }
    if (!isValidIdentifier(sequenceName)) {
      return error(res, ERROR_CODES.PARAM_INVALID, '序列名不合法：只允许字母、数字、下划线，且不能以数字开头');
    }
    const schemaName = schema || 'public';
    if (!isValidSchema(schemaName)) {
      return error(res, ERROR_CODES.PARAM_INVALID, 'Schema 名不合法');
    }

    const pool = getPool(connId);
    if (!pool) {
      return error(res, ERROR_CODES.CONNECTION_REFUSED, '连接不存在或已断开');
    }

    // 检查序列是否已存在
    const exists = await pool.query(
      `SELECT 1 FROM pg_class c
       JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE c.relkind = 'S' AND n.nspname = $1 AND c.relname = $2`,
      [schemaName, sequenceName]
    );
    if (exists.rows.length > 0) {
      return error(res, ERROR_CODES.SEQUENCE_ALREADY_EXISTS, `序列已存在: ${schemaName}.${sequenceName}`);
    }

    // 构建 CREATE SEQUENCE 语句
    const parts = [`CREATE SEQUENCE "${schemaName}"."${sequenceName}"`];
    if (increment !== undefined && increment !== null && String(increment) !== '') {
      const inc = parseInt(increment, 10);
      if (isNaN(inc) || inc === 0) {
        return error(res, ERROR_CODES.PARAM_INVALID, '增量（INCREMENT）必须为非零整数');
      }
      parts.push(`INCREMENT BY ${inc}`);
    }
    if (minValue !== undefined && minValue !== null && String(minValue) !== '') {
      parts.push(`MINVALUE ${parseInt(minValue, 10)}`);
    }
    if (maxValue !== undefined && maxValue !== null && String(maxValue) !== '') {
      parts.push(`MAXVALUE ${parseInt(maxValue, 10)}`);
    }
    if (start !== undefined && start !== null && String(start) !== '') {
      parts.push(`START WITH ${parseInt(start, 10)}`);
    }
    if (cache !== undefined && cache !== null && String(cache) !== '') {
      parts.push(`CACHE ${parseInt(cache, 10)}`);
    }
    if (cycle === true || cycle === 'true' || cycle === 1 || cycle === '1') {
      parts.push('CYCLE');
    } else {
      parts.push('NO CYCLE');
    }

    const ddl = parts.join('\n  ');
    await pool.query(ddl);

    // 设置注释
    if (comment && String(comment).trim() !== '') {
      await pool.query(
        `COMMENT ON SEQUENCE "${schemaName}"."${sequenceName}" IS $1`,
        [String(comment)]
      );
    }

    return success(res, {
      schema: schemaName,
      sequenceName,
      ddl,
      message: `序列 ${schemaName}.${sequenceName} 创建成功`
    });
  } catch (err) {
    if (err.code === '42P07') {
      return error(res, ERROR_CODES.SEQUENCE_ALREADY_EXISTS, '序列已存在');
    }
    next(err);
  }
}

/**
 * 删除序列（对应 POST /api/sequence/drop）
 * 请求体：{ connId, schema, sequenceName, cascade }
 */
export async function dropSequence(req, res, next) {
  try {
    const { connId, schema, sequenceName, cascade } = req.body || {};

    if (!connId || !sequenceName) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: connId, sequenceName');
    }
    const schemaName = schema || 'public';

    const pool = getPool(connId);
    if (!pool) {
      return error(res, ERROR_CODES.CONNECTION_REFUSED, '连接不存在或已断开');
    }

    // 检查序列是否存在
    const exists = await pool.query(
      `SELECT 1 FROM pg_class c
       JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE c.relkind = 'S' AND n.nspname = $1 AND c.relname = $2`,
      [schemaName, sequenceName]
    );
    if (exists.rows.length === 0) {
      return error(res, ERROR_CODES.SEQUENCE_NOT_FOUND, `序列不存在: ${schemaName}.${sequenceName}`);
    }

    // 检查依赖关系
    const deps = await pool.query(
      `SELECT d.refobjid::regclass::text as table_name, a.attname as column_name
       FROM pg_depend d
       JOIN pg_class c ON c.oid = d.objid
       JOIN pg_namespace n ON n.oid = c.relnamespace
       JOIN pg_class tc ON tc.oid = d.refobjid
       JOIN pg_attribute a ON a.attrelid = tc.oid AND a.attnum = d.refobjsubid
       WHERE d.classid = 'pg_class'::regclass
         AND d.refclassid = 'pg_class'::regclass
         AND c.relkind = 'S'
         AND n.nspname = $1
         AND c.relname = $2`,
      [schemaName, sequenceName]
    );

    const hasDependency = deps.rows.length > 0;
    if (hasDependency && !cascade) {
      return error(res, ERROR_CODES.SEQUENCE_HAS_DEPENDENCY, '序列正被表/列使用，无法删除', {
        dependencies: deps.rows,
        suggestion: '如确认强制删除，请使用 CASCADE 选项（会同时移除表的 OWNED BY 关联，列默认值将变为普通值）'
      });
    }

    const dropSql = cascade
      ? `DROP SEQUENCE "${schemaName}"."${sequenceName}" CASCADE`
      : `DROP SEQUENCE "${schemaName}"."${sequenceName}"`;

    await pool.query(dropSql);

    return success(res, {
      schema: schemaName,
      sequenceName,
      cascade: !!cascade,
      droppedDependencies: hasDependency ? deps.rows : [],
      message: `序列 ${schemaName}.${sequenceName} 已删除`
    });
  } catch (err) {
    next(err);
  }
}

/**
 * 编辑序列参数（对应 POST /api/sequence/alter）
 * 请求体：{ connId, schema, sequenceName, increment, minValue, maxValue, cache, cycle, restart, comment }
 */
export async function alterSequence(req, res, next) {
  try {
    const {
      connId, schema, sequenceName,
      increment, minValue, maxValue, cache, cycle, restart, comment
    } = req.body || {};

    if (!connId || !sequenceName) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: connId, sequenceName');
    }
    const schemaName = schema || 'public';

    const pool = getPool(connId);
    if (!pool) {
      return error(res, ERROR_CODES.CONNECTION_REFUSED, '连接不存在或已断开');
    }

    // 检查序列是否存在
    const exists = await pool.query(
      `SELECT 1 FROM pg_class c
       JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE c.relkind = 'S' AND n.nspname = $1 AND c.relname = $2`,
      [schemaName, sequenceName]
    );
    if (exists.rows.length === 0) {
      return error(res, ERROR_CODES.SEQUENCE_NOT_FOUND, `序列不存在: ${schemaName}.${sequenceName}`);
    }

    const alterParts = [`ALTER SEQUENCE "${schemaName}"."${sequenceName}"`];

    if (increment !== undefined && increment !== null && String(increment) !== '') {
      const inc = parseInt(increment, 10);
      if (isNaN(inc) || inc === 0) {
        return error(res, ERROR_CODES.PARAM_INVALID, '增量（INCREMENT）必须为非零整数');
      }
      alterParts.push(`INCREMENT BY ${inc}`);
    }
    if (minValue !== undefined && minValue !== null && String(minValue) !== '') {
      alterParts.push(`MINVALUE ${parseInt(minValue, 10)}`);
    }
    if (maxValue !== undefined && maxValue !== null && String(maxValue) !== '') {
      alterParts.push(`MAXVALUE ${parseInt(maxValue, 10)}`);
    }
    if (cache !== undefined && cache !== null && String(cache) !== '') {
      alterParts.push(`CACHE ${parseInt(cache, 10)}`);
    }
    if (cycle === true || cycle === 'true' || cycle === 1 || cycle === '1') {
      alterParts.push('CYCLE');
    } else if (cycle === false || cycle === 'false' || cycle === 0 || cycle === '0') {
      alterParts.push('NO CYCLE');
    }
    if (restart !== undefined && restart !== null && String(restart) !== '') {
      alterParts.push(`RESTART WITH ${parseInt(restart, 10)}`);
    } else if (restart === 'true' || restart === true) {
      alterParts.push('RESTART');
    }

    if (alterParts.length === 1) {
      // 只更新注释
      if (comment === undefined || comment === null) {
        return error(res, ERROR_CODES.PARAM_INVALID, '未提供任何可修改的参数');
      }
    } else {
      await pool.query(alterParts.join('\n  '));
    }

    if (comment !== undefined && comment !== null) {
      await pool.query(
        `COMMENT ON SEQUENCE "${schemaName}"."${sequenceName}" IS $1`,
        [String(comment)]
      );
    }

    return success(res, {
      schema: schemaName,
      sequenceName,
      ddl: alterParts.length > 1 ? alterParts.join('\n  ') : '',
      message: `序列 ${schemaName}.${sequenceName} 已更新`
    });
  } catch (err) {
    next(err);
  }
}

/**
 * 执行序列操作（对应 POST /api/sequence/execute）
 * 操作类型：nextval（获取下一个值）、setval（设置当前值）、currval（获取当前会话值）
 * 请求体：{ connId, schema, sequenceName, action, value, isCalled }
 */
export async function executeSequence(req, res, next) {
  try {
    const { connId, schema, sequenceName, action, value, isCalled } = req.body || {};

    if (!connId || !sequenceName || !action) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: connId, sequenceName, action');
    }
    if (!['nextval', 'setval', 'currval'].includes(action)) {
      return error(res, ERROR_CODES.PARAM_INVALID, `不支持的操作: ${action}（仅支持 nextval/setval/currval）`);
    }

    const schemaName = schema || 'public';
    const pool = getPool(connId);
    if (!pool) {
      return error(res, ERROR_CODES.CONNECTION_REFUSED, '连接不存在或已断开');
    }

    // 检查序列是否存在
    const exists = await pool.query(
      `SELECT 1 FROM pg_class c
       JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE c.relkind = 'S' AND n.nspname = $1 AND c.relname = $2`,
      [schemaName, sequenceName]
    );
    if (exists.rows.length === 0) {
      return error(res, ERROR_CODES.SEQUENCE_NOT_FOUND, `序列不存在: ${schemaName}.${sequenceName}`);
    }

    const seqRef = `"${schemaName}"."${sequenceName}"`;
    let result;

    if (action === 'nextval') {
      // nextval：原子获取下一个值（一定会消耗序列）
      const r = await pool.query(`SELECT nextval($1) AS value`, [seqRef]);
      result = {
        action: 'nextval',
        value: r.rows[0].value,
        message: `nextval(${seqRef}) = ${r.rows[0].value}（已消耗一个值）`
      };
    } else if (action === 'setval') {
      // setval：设置当前值
      if (value === undefined || value === null || String(value) === '') {
        return error(res, ERROR_CODES.PARAM_MISSING, 'setval 操作必须提供 value 参数');
      }
      const v = parseInt(value, 10);
      if (isNaN(v)) {
        return error(res, ERROR_CODES.PARAM_INVALID, 'value 必须为整数');
      }
      // isCalled：下一次 nextval 是否递增
      // isCalled=true（默认）：下一次 nextval 返回 v+1
      // isCalled=false：下一次 nextval 返回 v
      const called = isCalled === false || isCalled === 'false' || isCalled === 0 ? false : true;
      const r = await pool.query(`SELECT setval($1, $2, $3) AS value`, [seqRef, v, called]);
      result = {
        action: 'setval',
        value: r.rows[0].value,
        isCalled: called,
        message: `setval(${seqRef}, ${v}, ${called}) = ${r.rows[0].value}`
      };
    } else {
      // currval：获取当前会话值（必须在当前会话中至少调用过一次 nextval）
      try {
        const r = await pool.query(`SELECT currval($1) AS value`, [seqRef]);
        result = {
          action: 'currval',
          value: r.rows[0].value,
          message: `currval(${seqRef}) = ${r.rows[0].value}（当前会话内）`
        };
      } catch (e) {
        if (e.code === '55000') {
          return error(res, ERROR_CODES.SEQUENCE_CURRNVAL_ERROR, 'currval 尚未在此会话中定义（需要先调用 nextval）');
        }
        throw e;
      }
    }

    return success(res, {
      schema: schemaName,
      sequenceName,
      ...result
    });
  } catch (err) {
    next(err);
  }
}

/**
 * 获取表的触发器列表（对应 GET /api/table/trigger）
 * 查询指定表上的所有触发器
 */
export async function listTriggers(req, res, next) {
  try {
    const { connId, schema, table } = req.query;
    if (!connId || !table) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: connId, table');
    }

    const pool = getPool(connId);
    if (!pool) {
      return error(res, ERROR_CODES.CONNECTION_REFUSED, '连接不存在或已断开');
    }

    const schemaName = schema || 'public';
    const startTime = Date.now();

    const result = await pool.query(
      `SELECT
         t.tgname as trigger_name,
         pg_get_triggerdef(t.oid) as trigger_definition,
         CASE t.tgtype & 2
           WHEN 2 THEN 'BEFORE'
           ELSE 'AFTER'
         END as timing,
         CASE t.tgtype & 4
           WHEN 4 THEN 'INSERT'
           WHEN 8 THEN 'DELETE'
           WHEN 16 THEN 'UPDATE'
           ELSE 'UNKNOWN'
         END as event,
         CASE t.tgtype & 1
           WHEN 1 THEN 'ROW'
           ELSE 'STATEMENT'
         END as level,
         p.proname as function_name
       FROM pg_trigger t
       JOIN pg_class c ON c.oid = t.tgrelid
       JOIN pg_namespace n ON n.oid = c.relnamespace
       JOIN pg_proc p ON p.oid = t.tgfoid
       WHERE n.nspname = $1 AND c.relname = $2 AND NOT t.tgisinternal
       ORDER BY t.tgname`,
      [schemaName, table]
    );

    const duration = Date.now() - startTime;

    return success(res, {
      triggers: result.rows,
      duration,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * 获取表的外键列表（对应 GET /api/table/foreign-key）
 * 查询指定表上的所有外键约束
 */
export async function listForeignKeys(req, res, next) {
  try {
    const { connId, schema, table } = req.query;
    if (!connId || !table) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: connId, table');
    }

    const pool = getPool(connId);
    if (!pool) {
      return error(res, ERROR_CODES.CONNECTION_REFUSED, '连接不存在或已断开');
    }

    const schemaName = schema || 'public';
    const startTime = Date.now();

    const result = await pool.query(
      `SELECT
         tc.constraint_name,
         tc.constraint_type,
         kcu.column_name,
         ccu.table_schema as foreign_table_schema,
         ccu.table_name as foreign_table_name,
         ccu.column_name as foreign_column_name,
         rc.update_rule,
         rc.delete_rule
       FROM information_schema.table_constraints tc
       JOIN information_schema.key_column_usage kcu
         ON tc.constraint_name = kcu.constraint_name
         AND tc.table_schema = kcu.table_schema
       JOIN information_schema.constraint_column_usage ccu
         ON ccu.constraint_name = tc.constraint_name
         AND ccu.table_schema = tc.table_schema
       JOIN information_schema.referential_constraints rc
         ON rc.constraint_name = tc.constraint_name
         AND rc.constraint_schema = tc.table_schema
       WHERE tc.table_schema = $1
         AND tc.table_name = $2
         AND tc.constraint_type = 'FOREIGN KEY'
       ORDER BY tc.constraint_name`,
      [schemaName, table]
    );

    const duration = Date.now() - startTime;

    return success(res, {
      foreignKeys: result.rows,
      duration,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * 获取扩展列表（对应 GET /api/extension/list）
 * 查询已安装的 PostgreSQL 扩展
 */
export async function listExtensions(req, res, next) {
  try {
    const { connId } = req.query;
    if (!connId) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: connId');
    }

    const pool = getPool(connId);
    if (!pool) {
      return error(res, ERROR_CODES.CONNECTION_REFUSED, '连接不存在或已断开');
    }

    const startTime = Date.now();

    const result = await pool.query(
      `SELECT
         e.extname as extension_name,
         e.extversion as version,
         n.nspname as schema_name,
         e.extrelocatable as is_relocatable
       FROM pg_extension e
       JOIN pg_namespace n ON n.oid = e.extnamespace
       ORDER BY e.extname`
    );

    const duration = Date.now() - startTime;

    return success(res, {
      extensions: result.rows,
      duration,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * 获取自定义类型列表（对应 GET /api/type/list）
 * 查询用户自定义的复合类型和枚举类型
 */
export async function listCustomTypes(req, res, next) {
  try {
    const { connId, schema } = req.query;
    if (!connId) {
      return error(res, ERROR_CODES.PARAM_MISSING, '缺少必填参数: connId');
    }

    const pool = getPool(connId);
    if (!pool) {
      return error(res, ERROR_CODES.CONNECTION_REFUSED, '连接不存在或已断开');
    }

    const schemaName = schema || 'public';
    const startTime = Date.now();

    // 查询枚举类型
    const enumResult = await pool.query(
      `SELECT
         t.typname as type_name,
         n.nspname as schema_name,
         e.enumlabel as value,
         'enum' as type_category
       FROM pg_type t
       JOIN pg_namespace n ON n.oid = t.typnamespace
       JOIN pg_enum e ON e.enumtypid = t.oid
       WHERE n.nspname = $1
       ORDER BY t.typname, e.enumsortorder`,
      [schemaName]
    );

    // 查询复合类型
    const compositeResult = await pool.query(
      `SELECT
         t.typname as type_name,
         n.nspname as schema_name,
         a.attname as attribute_name,
         pg_catalog.format_type(a.atttypid, a.atttypmod) as attribute_type,
         'composite' as type_category
       FROM pg_type t
       JOIN pg_namespace n ON n.oid = t.typnamespace
       JOIN pg_class c ON c.oid = t.typrelid
       JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
       WHERE n.nspname = $1 AND t.typtype = 'c'
       ORDER BY t.typname, a.attnum`,
      [schemaName]
    );

    const duration = Date.now() - startTime;

    // 合并枚举类型的值
    const enumTypes = {};
    for (const row of enumResult.rows) {
      if (!enumTypes[row.type_name]) {
        enumTypes[row.type_name] = {
          type_name: row.type_name,
          schema_name: row.schema_name,
          type_category: 'enum',
          values: [],
        };
      }
      enumTypes[row.type_name].values.push(row.value);
    }

    return success(res, {
      enumTypes: Object.values(enumTypes),
      compositeTypes: compositeResult.rows,
      duration,
    });
  } catch (err) {
    next(err);
  }
}
