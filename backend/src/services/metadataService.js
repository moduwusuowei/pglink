/**
 * 元数据查询服务
 * 封装所有 PostgreSQL 系统表和 information_schema 查询
 * 提供 Schema、表、视图、函数、索引、序列、触发器、外键、扩展、自定义类型等元数据查询
 *
 * 兼容 PostgreSQL 10/11/12/13/14/15/16/17
 * - PG 10：没有 prokind 列（用 proisagg/proiswindow 替代）；包含 pg_temp_* 临时 schema
 * - PG 11+：使用 prokind 列
 * - PG 13+：可选使用 pg_sequence 视图（已在 metadataController.js 中处理）
 */

import { getMajorVersion, getProKindExpression, getSchemaExclusion } from './pgVersionHelper.js';

/**
 * 获取 Schema 列表
 * 查询 pg_namespace，排除系统 schema
 * @param {object} pool - pg 连接池
 * @returns {Array} Schema 列表 [{ schemaName, description }]
 */
export async function getSchemas(pool) {
  const schemaFilter = await getSchemaExclusion(pool);
  const sql = `
    SELECT
      nspname AS "schemaName",
      pg_catalog.obj_description(oid, 'pg_namespace') AS "description"
    FROM pg_catalog.pg_namespace
    WHERE ${schemaFilter}
    ORDER BY nspname
  `;
  const result = await pool.query(sql);
  return result.rows;
}

/**
 * 获取表列表
 * 查询 pg_tables + pg_class 获取行数、大小、注释、分区表信息
 * @param {object} pool - pg 连接池
 * @param {string} schema - Schema 名称
 * @returns {Array} 表列表
 */
export async function getTables(pool, schema) {
  const sql = `
    SELECT
      t.schemaname AS "schema",
      t.tablename AS "tableName",
      pg_catalog.obj_description(c.oid) AS "comment",
      pg_catalog.pg_size_pretty(pg_catalog.pg_table_size(c.oid)) AS "size",
      c.reltuples::bigint AS "estimatedRows",
      CASE
        WHEN c.relispartition THEN true
        ELSE false
      END AS "isPartition",
      CASE
        WHEN EXISTS (
          SELECT 1 FROM pg_inherits i
          WHERE i.inhrelid = c.oid
        ) THEN true
        ELSE false
      END AS "isPartitioned",
      CASE
        WHEN c.relhastriggers THEN true
        ELSE false
      END AS "hasTriggers"
    FROM pg_catalog.pg_tables t
    JOIN pg_catalog.pg_class c ON c.relname = t.tablename
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace AND n.nspname = t.schemaname
    WHERE t.schemaname = $1
      AND c.relkind = 'r'
    ORDER BY t.tablename
  `;
  const result = await pool.query(sql, [schema]);
  return result.rows;
}

/**
 * 获取表元数据
 * 查询 information_schema.columns 获取字段详情，包含分区表识别
 * @param {object} pool - pg 连接池
 * @param {string} schema - Schema 名称
 * @param {string} tableName - 表名
 * @returns {object} 表元数据 { columns, partitionInfo }
 */
export async function getTableMeta(pool, schema, tableName) {
  // 查询字段详情
  const columnSql = `
    SELECT
      c.ordinal_position AS "ordinal",
      c.column_name AS "name",
      c.data_type AS "dataType",
      c.udt_name AS "udtName",
      c.character_maximum_length AS "maxLength",
      c.numeric_precision AS "numericPrecision",
      c.numeric_scale AS "numericScale",
      c.is_nullable AS "nullable",
      c.column_default AS "defaultValue",
      pg_catalog.col_description(
        (SELECT oid FROM pg_catalog.pg_class 
         WHERE relname = c.table_name 
         AND relnamespace = (SELECT oid FROM pg_catalog.pg_namespace WHERE nspname = c.table_schema)),
        c.ordinal_position
      ) AS "comment",
      CASE
        WHEN tc.constraint_type = 'PRIMARY KEY' THEN true
        ELSE false
      END AS "isPrimaryKey",
      CASE
        WHEN tc.constraint_type = 'UNIQUE' THEN true
        ELSE false
      END AS "isUnique"
    FROM information_schema.columns c
    LEFT JOIN information_schema.key_column_usage kcu
      ON kcu.table_schema = c.table_schema
      AND kcu.table_name = c.table_name
      AND kcu.column_name = c.column_name
    LEFT JOIN information_schema.table_constraints tc
      ON tc.constraint_name = kcu.constraint_name
      AND tc.table_schema = kcu.table_schema
      AND tc.constraint_type IN ('PRIMARY KEY', 'UNIQUE')
    WHERE c.table_schema = $1
      AND c.table_name = $2
    ORDER BY c.ordinal_position
  `;
  const columnResult = await pool.query(columnSql, [schema, tableName]);

  // 查询分区表信息
  const partitionSql = `
    SELECT
      CASE
        WHEN c.relispartition THEN 'partition'
        WHEN EXISTS (
          SELECT 1 FROM pg_inherits i WHERE i.inhrelid = c.oid
        ) THEN 'partitioned_table'
        ELSE 'none'
      END AS "partitionType",
      CASE
        WHEN c.relispartition THEN (
          SELECT pg_get_expr(c.relpartbound, c.oid)
        )
        ELSE NULL
      END AS "partitionBound",
      CASE
        WHEN EXISTS (
          SELECT 1 FROM pg_inherits i WHERE i.inhrelid = c.oid
        ) THEN (
          SELECT pg_get_partkeydef(c.oid)
        )
        ELSE NULL
      END AS "partitionKey"
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = $1 AND c.relname = $2
  `;
  const partitionResult = await pool.query(partitionSql, [schema, tableName]);

  return {
    columns: columnResult.rows,
    partitionInfo: partitionResult.rows[0] || { partitionType: 'none', partitionBound: null, partitionKey: null },
  };
}

/**
 * 获取视图列表
 * @param {object} pool - pg 连接池
 * @param {string} schema - Schema 名称
 * @returns {Array} 视图列表
 */
export async function getViews(pool, schema) {
  const sql = `
    SELECT
      schemaname AS "schema",
      viewname AS "viewName",
      viewowner AS "owner",
      pg_catalog.obj_description(c.oid) AS "comment"
    FROM pg_catalog.pg_views v
    JOIN pg_catalog.pg_class c ON c.relname = v.viewname
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace AND n.nspname = v.schemaname
    WHERE v.schemaname = $1
    ORDER BY v.viewname
  `;
  const result = await pool.query(sql, [schema]);
  return result.rows;
}

/**
 * 获取视图元数据
 * 查询 information_schema.columns + pg_views 的定义
 * @param {object} pool - pg 连接池
 * @param {string} schema - Schema 名称
 * @param {string} viewName - 视图名
 * @returns {object} 视图元数据 { columns, definition }
 */
export async function getViewMeta(pool, schema, viewName) {
  // 查询视图字段
  const columnSql = `
    SELECT
      c.ordinal_position AS "ordinal",
      c.column_name AS "name",
      c.data_type AS "dataType",
      c.udt_name AS "udtName",
      c.is_nullable AS "nullable",
      c.column_default AS "defaultValue"
    FROM information_schema.columns c
    WHERE c.table_schema = $1
      AND c.table_name = $2
      AND EXISTS (
        SELECT 1 FROM information_schema.views v
        WHERE v.table_schema = c.table_schema
          AND v.table_name = c.table_name
      )
    ORDER BY c.ordinal_position
  `;
  const columnResult = await pool.query(columnSql, [schema, viewName]);

  // 查询视图定义
  const defSql = `
    SELECT
      pg_get_viewdef(c.oid, true) AS "definition",
      pg_catalog.obj_description(c.oid) AS "comment"
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = $1
      AND c.relname = $2
      AND c.relkind = 'v'
  `;
  const defResult = await pool.query(defSql, [schema, viewName]);

  return {
    columns: columnResult.rows,
    definition: defResult.rows[0]?.definition || null,
    comment: defResult.rows[0]?.comment || null,
  };
}

/**
 * 获取函数/存储过程列表
 * 支持类型筛选：FUNCTION/PROCEDURE/AGGREGATE/WINDOW
 * @param {object} pool - pg 连接池
 * @param {string} schema - Schema 名称
 * @param {string} [type] - 函数类型筛选
 * @returns {Array} 函数列表
 */
export async function getFunctions(pool, schema, type) {
  const v = await getMajorVersion(pool);
  const useProKind = v >= 11;
  const proKindExpr = await getProKindExpression(pool);
  let typeFilter = '';
  const params = [schema];

  if (type) {
    if (useProKind) {
      switch (type.toUpperCase()) {
        case 'FUNCTION':
          typeFilter = `AND p.prokind = 'f'`;
          break;
        case 'PROCEDURE':
          typeFilter = `AND p.prokind = 'p'`;
          break;
        case 'AGGREGATE':
          typeFilter = `AND p.prokind = 'a'`;
          break;
        case 'WINDOW':
          typeFilter = `AND p.prokind = 'w'`;
          break;
        default:
          break;
      }
    } else {
      // PG 10: 用 proisagg / proiswindow 替代
      switch (type.toUpperCase()) {
        case 'FUNCTION':
          typeFilter = `AND NOT p.proisagg AND NOT p.proiswindow`;
          break;
        case 'AGGREGATE':
          typeFilter = `AND p.proisagg`;
          break;
        case 'WINDOW':
          typeFilter = `AND p.proiswindow`;
          break;
        case 'PROCEDURE':
          // PG 10 还没有 PROCEDURE 概念
          typeFilter = `AND 1=0`;
          break;
        default:
          break;
      }
    }
  }

  const sql = `
    SELECT
      n.nspname AS "schema",
      p.proname AS "functionName",
      pg_catalog.pg_get_function_identity_arguments(p.oid) AS "arguments",
      ${proKindExpr} AS "type",
      pg_catalog.pg_get_function_result(p.oid) AS "returnType",
      pg_catalog.obj_description(p.oid, 'pg_proc') AS "comment",
      p.provolatile AS "volatility",
      p.proisstrict AS "isStrict",
      p.prosecdef AS "isSecurityDefiner",
      l.lanname AS "language"
    FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    JOIN pg_catalog.pg_language l ON l.oid = p.prolang
    WHERE n.nspname = $1
      AND p.prorettype <> 'pg_catalog.cstring'::pg_catalog.regtype
      ${typeFilter}
    ORDER BY p.proname
  `;
  const result = await pool.query(sql, params);
  return result.rows;
}

/**
 * 获取函数元数据
 * 查询参数、返回类型、源码
 * @param {object} pool - pg 连接池
 * @param {string} schema - Schema 名称
 * @param {string} functionName - 函数名
 * @returns {object} 函数元数据
 */
export async function getFunctionMeta(pool, schema, functionName) {
  const proKindExpr = await getProKindExpression(pool);
  // 查询函数基本信息
  const infoSql = `
    SELECT
      n.nspname AS "schema",
      p.proname AS "functionName",
      pg_catalog.pg_get_function_identity_arguments(p.oid) AS "arguments",
      pg_catalog.pg_get_function_result(p.oid) AS "returnType",
      ${proKindExpr} AS "type",
      pg_catalog.obj_description(p.oid, 'pg_proc') AS "comment",
      p.provolatile AS "volatility",
      p.proisstrict AS "isStrict",
      p.prosecdef AS "isSecurityDefiner",
      l.lanname AS "language",
      p.prosrc AS "sourceCode",
      p.proowner AS "ownerOid"
    FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    JOIN pg_catalog.pg_language l ON l.oid = p.prolang
    WHERE n.nspname = $1
      AND p.proname = $2
    ORDER BY p.oid
  `;
  const infoResult = await pool.query(infoSql, [schema, functionName]);

  // 查询函数参数详情
  const paramsSql = `
    SELECT
      p.proname AS "functionName",
      arg.name AS "paramName",
      pg_catalog.pg_get_function_arg_default(p.oid, arg.argnum) AS "defaultValue",
      pg_catalog.format_type(arg.argtypid, arg.argtypmod) AS "paramType",
      CASE arg.argmode
        WHEN 'i' THEN 'IN'
        WHEN 'o' THEN 'OUT'
        WHEN 'b' THEN 'INOUT'
        WHEN 'v' THEN 'VARIADIC'
        WHEN 't' THEN 'TABLE'
        ELSE NULL
      END AS "paramMode"
    FROM pg_catalog.pg_proc p
    CROSS JOIN LATERAL pg_catalog.unnest(p.proargnames, p.proargtypes, p.proargmodes) AS arg(name, argtypid, argmode)
    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = $1
      AND p.proname = $2
    ORDER BY arg.argnum
  `;
  const paramsResult = await pool.query(paramsSql, [schema, functionName]);

  return {
    functions: infoResult.rows,
    parameters: paramsResult.rows,
  };
}

/**
 * 获取索引列表
 * 查询 pg_indexes + pg_class 获取索引大小
 * @param {object} pool - pg 连接池
 * @param {string} schema - Schema 名称
 * @param {string} tableName - 表名
 * @returns {Array} 索引列表
 */
export async function getIndexes(pool, schema, tableName) {
  const sql = `
    SELECT
      n.nspname AS "schema",
      t.relname AS "tableName",
      i.relname AS "indexName",
      ix.indisunique AS "isUnique",
      ix.indisprimary AS "isPrimary",
      pg_catalog.pg_get_indexdef(ix.indexrelid, 0, true) AS "definition",
      pg_catalog.pg_get_userbyid(c.relowner) AS "owner",
      am.amname AS "indexType",
      pg_catalog.pg_size_pretty(pg_catalog.pg_relation_size(i.oid)) AS "size",
      pg_catalog.pg_relation_size(i.oid) AS "sizeBytes",
      ix.indisvalid AS "isValid",
      ix.indisclustered AS "isClustered",
      CASE
        WHEN ix.indpred IS NOT NULL THEN true
        ELSE false
      END AS "isPartial"
    FROM pg_catalog.pg_index ix
    JOIN pg_catalog.pg_class i ON i.oid = ix.indexrelid
    JOIN pg_catalog.pg_class t ON t.oid = ix.indrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = t.relnamespace
    JOIN pg_catalog.pg_am am ON am.oid = i.relam
    JOIN pg_catalog.pg_class c ON c.oid = i.relowner
    WHERE n.nspname = $1
      AND t.relname = $2
    ORDER BY i.relname
  `;
  const result = await pool.query(sql, [schema, tableName]);
  return result.rows;
}

/**
 * 获取序列列表
 * 查询 pg_sequences 获取全量信息
 * @param {object} pool - pg 连接池
 * @param {string} schema - Schema 名称
 * @returns {Array} 序列列表
 */
export async function getSequences(pool, schema) {
  const sql = `
    SELECT
      n.nspname AS "schema",
      s.relname AS "sequenceName",
      pg_catalog.obj_description(s.oid) AS "comment",
      pg_catalog.pg_size_pretty(pg_catalog.pg_relation_size(s.oid)) AS "size",
      pg_catalog.pg_get_userbyid(s.relowner) AS "owner"
    FROM pg_catalog.pg_sequences seq
    JOIN pg_catalog.pg_class s ON s.relname = seq.sequencename
    JOIN pg_catalog.pg_namespace n ON n.oid = s.relnamespace
    WHERE n.nspname = $1
    ORDER BY s.relname
  `;
  const result = await pool.query(sql, [schema]);
  return result.rows;
}

/**
 * 获取触发器列表
 * 查询 pg_trigger + information_schema
 * @param {object} pool - pg 连接池
 * @param {string} schema - Schema 名称
 * @param {string} tableName - 表名
 * @returns {Array} 触发器列表
 */
export async function getTriggers(pool, schema, tableName) {
  const sql = `
    SELECT
      n.nspname AS "schema",
      t.relname AS "tableName",
      trig.tgname AS "triggerName",
      pg_catalog.pg_get_triggerdef(trig.oid) AS "definition",
      CASE
        WHEN trig.tgenabled = 'O' THEN 'ORIGIN'
        WHEN trig.tgenabled = 'D' THEN 'DISABLED'
        WHEN trig.tgenabled = 'R' THEN 'REPLICA'
        WHEN trig.tgenabled = 'A' THEN 'ALWAYS'
        ELSE 'UNKNOWN'
      END AS "enabled",
      CASE
        WHEN trig.tgisinternal THEN true
        ELSE false
      END AS "isInternal",
      pg_catalog.pg_get_userbyid(p.proowner) AS "functionOwner",
      p.proname AS "functionName",
      pg_catalog.obj_description(trig.oid, 'pg_trigger') AS "comment"
    FROM pg_catalog.pg_trigger trig
    JOIN pg_catalog.pg_class t ON t.oid = trig.tgrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = t.relnamespace
    JOIN pg_catalog.pg_proc p ON p.oid = trig.tgfoid
    WHERE n.nspname = $1
      AND t.relname = $2
      AND NOT trig.tgisinternal
    ORDER BY trig.tgname
  `;
  const result = await pool.query(sql, [schema, tableName]);
  return result.rows;
}

/**
 * 获取外键列表
 * 查询 information_schema.table_constraints + referential_constraints
 * @param {object} pool - pg 连接池
 * @param {string} schema - Schema 名称
 * @param {string} tableName - 表名
 * @returns {Array} 外键列表
 */
export async function getForeignKeys(pool, schema, tableName) {
  const sql = `
    SELECT
      tc.constraint_schema AS "schema",
      tc.table_name AS "tableName",
      tc.constraint_name AS "constraintName",
      kcu.column_name AS "columnName",
      ccu.table_schema AS "referencedSchema",
      ccu.table_name AS "referencedTable",
      ccu.column_name AS "referencedColumn",
      rc.update_rule AS "updateRule",
      rc.delete_rule AS "deleteRule",
      pg_catalog.obj_description(
        (SELECT oid FROM pg_catalog.pg_constraint WHERE conname = tc.constraint_name
         AND connamespace = (SELECT oid FROM pg_catalog.pg_namespace WHERE nspname = tc.constraint_schema)),
        'pg_constraint'
      ) AS "comment"
    FROM information_schema.table_constraints tc
    JOIN information_schema.key_column_usage kcu
      ON kcu.constraint_name = tc.constraint_name
      AND kcu.table_schema = tc.constraint_schema
      AND kcu.table_name = tc.table_name
    JOIN information_schema.constraint_column_usage ccu
      ON ccu.constraint_name = tc.constraint_name
      AND ccu.table_schema = tc.constraint_schema
    JOIN information_schema.referential_constraints rc
      ON rc.constraint_name = tc.constraint_name
      AND rc.constraint_schema = tc.constraint_schema
    WHERE tc.constraint_type = 'FOREIGN KEY'
      AND tc.table_schema = $1
      AND tc.table_name = $2
    ORDER BY tc.constraint_name, kcu.ordinal_position
  `;
  const result = await pool.query(sql, [schema, tableName]);
  return result.rows;
}

/**
 * 获取扩展列表
 * 查询 pg_available_extensions + pg_extension
 * @param {object} pool - pg 连接池
 * @param {string} [type] - 类型筛选：installed/available
 * @returns {Array} 扩展列表
 */
export async function getExtensions(pool, type) {
  let sql;
  let params = [];

  if (type === 'installed') {
    // 只查询已安装的扩展
    sql = `
      SELECT
        e.extname AS "name",
        e.extversion AS "installedVersion",
        n.nspname AS "schema",
        ae.default_version AS "defaultVersion",
        ae.comment AS "comment"
      FROM pg_catalog.pg_extension e
      JOIN pg_catalog.pg_available_extensions ae ON ae.name = e.extname
      LEFT JOIN pg_catalog.pg_namespace n ON n.oid = e.extnamespace
      ORDER BY e.extname
    `;
  } else if (type === 'available') {
    // 查询可安装但未安装的扩展
    sql = `
      SELECT
        ae.name AS "name",
        NULL AS "installedVersion",
        NULL AS "schema",
        ae.default_version AS "defaultVersion",
        ae.comment AS "comment"
      FROM pg_catalog.pg_available_extensions ae
      WHERE ae.name NOT IN (
        SELECT e.extname FROM pg_catalog.pg_extension e
      )
      ORDER BY ae.name
    `;
  } else {
    // 查询所有扩展（包含安装状态）
    sql = `
      SELECT
        ae.name AS "name",
        e.extversion AS "installedVersion",
        n.nspname AS "schema",
        ae.default_version AS "defaultVersion",
        ae.comment AS "comment",
        CASE
          WHEN e.extname IS NOT NULL THEN true
          ELSE false
        END AS "isInstalled"
      FROM pg_catalog.pg_available_extensions ae
      LEFT JOIN pg_catalog.pg_extension e ON e.extname = ae.name
      LEFT JOIN pg_catalog.pg_namespace n ON n.oid = e.extnamespace
      ORDER BY ae.name
    `;
  }

  const result = await pool.query(sql, params);
  return result.rows;
}

/**
 * 获取自定义类型列表
 * 查询 pg_type + pg_enum
 * @param {object} pool - pg 连接池
 * @param {string} schema - Schema 名称
 * @param {string} [type] - 类型筛选：enum/composite
 * @returns {Array} 自定义类型列表
 */
export async function getCustomTypes(pool, schema, type) {
  let sql;
  const params = [schema];

  if (type === 'enum') {
    // 枚举类型
    sql = `
      SELECT
        n.nspname AS "schema",
        t.typname AS "typeName",
        'ENUM' AS "typeCategory",
        pg_catalog.obj_description(t.oid, 'pg_type') AS "comment",
        (
          SELECT array_agg(e.enumlabel ORDER BY e.enumsortorder)
          FROM pg_catalog.pg_enum e
          WHERE e.enumtypid = t.oid
        ) AS "enumValues"
      FROM pg_catalog.pg_type t
      JOIN pg_catalog.pg_namespace n ON n.oid = t.typnamespace
      WHERE n.nspname = $1
        AND t.typtype = 'e'
      ORDER BY t.typname
    `;
  } else if (type === 'composite') {
    // 复合类型
    sql = `
      SELECT
        n.nspname AS "schema",
        t.typname AS "typeName",
        'COMPOSITE' AS "typeCategory",
        pg_catalog.obj_description(t.oid, 'pg_type') AS "comment",
        (
          SELECT array_agg(a.attname || ' ' || pg_catalog.format_type(a.atttypid, a.atttypmod) ORDER BY a.attnum)
          FROM pg_catalog.pg_attribute a
          WHERE a.attrelid = t.typrelid
            AND a.attnum > 0
            AND NOT a.attisdropped
        ) AS "attributes"
      FROM pg_catalog.pg_type t
      JOIN pg_catalog.pg_namespace n ON n.oid = t.typnamespace
      WHERE n.nspname = $1
        AND t.typtype = 'c'
        AND t.typrelid != 0
        AND NOT EXISTS (
          SELECT 1 FROM pg_catalog.pg_class c
          WHERE c.reltype = t.oid
        )
      ORDER BY t.typname
    `;
  } else {
    // 所有自定义类型（枚举 + 复合 + 域 + 基础）
    sql = `
      SELECT
        n.nspname AS "schema",
        t.typname AS "typeName",
        CASE t.typtype
          WHEN 'e' THEN 'ENUM'
          WHEN 'c' THEN 'COMPOSITE'
          WHEN 'd' THEN 'DOMAIN'
          WHEN 'b' THEN 'BASE'
          ELSE t.typtype
        END AS "typeCategory",
        pg_catalog.obj_description(t.oid, 'pg_type') AS "comment",
        pg_catalog.format_type(t.oid, NULL) AS "fullTypeName"
      FROM pg_catalog.pg_type t
      JOIN pg_catalog.pg_namespace n ON n.oid = t.typnamespace
      WHERE n.nspname = $1
        AND t.typtype IN ('e', 'c', 'd')
      ORDER BY t.typname
    `;
  }

  const result = await pool.query(sql, params);
  return result.rows;
}
