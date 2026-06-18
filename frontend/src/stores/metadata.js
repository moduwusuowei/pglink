import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { metadataApi } from '@/api'

/**
 * 元数据缓存管理Store
 * 管理数据库Schema、表、视图等元数据的缓存
 */
export const useMetadataStore = defineStore('metadata', () => {
  // ==================== State ====================
  // Schema列表
  const schemas = ref([])
  // 表列表缓存 { [schema]: [...] }
  const tables = ref({})
  // 视图列表缓存 { [schema]: [...] }
  const views = ref({})
  // 函数列表缓存 { [schema]: [...] }
  const functions = ref({})
  // 序列列表缓存 { [schema]: [...] }
  const sequences = ref({})
  // 表元数据缓存 { [schema.table]: {...} }
  const tableMetaCache = ref({})
  // 加载状态
  const loading = ref({})

  // ==================== Getters ====================
  // Schema列表
  const schemaList = computed(() => schemas.value)

  // 获取指定Schema的表列表
  const getTablesBySchema = computed(() => {
    return (schema) => tables.value[schema] || []
  })

  // 获取指定Schema的视图列表
  const getViewsBySchema = computed(() => {
    return (schema) => views.value[schema] || []
  })

  // 获取指定Schema的函数列表
  const getFunctionsBySchema = computed(() => {
    return (schema) => functions.value[schema] || []
  })

  // 获取指定Schema的序列列表
  const getSequencesBySchema = computed(() => {
    return (schema) => sequences.value[schema] || []
  })

  // ==================== Actions ====================

  /**
   * 加载Schema列表
   * @param {string} connId - 连接ID
   */
  async function loadSchemas(connId) {
    if (!connId) return
    setLoading('schemas', true)
    try {
      const res = await metadataApi.getSchemas(connId)
      schemas.value = res.data || []
    } catch (error) {
      console.error('加载Schema列表失败:', error)
      schemas.value = []
    } finally {
      setLoading('schemas', false)
    }
  }

  /**
   * 加载表列表
   * @param {string} connId - 连接ID
   * @param {string} schema - Schema名称
   * @param {boolean} [force=false] - 是否强制刷新
   */
  async function loadTables(connId, schema, force = false) {
    if (!connId || !schema) return
    if (tables.value[schema] && !force) return

    setLoading(`tables_${schema}`, true)
    try {
      const res = await metadataApi.getTables(connId, schema)
      tables.value[schema] = res.data || []
    } catch (error) {
      console.error(`加载表列表失败 [${schema}]:`, error)
      tables.value[schema] = []
    } finally {
      setLoading(`tables_${schema}`, false)
    }
  }

  /**
   * 加载视图列表
   * @param {string} connId - 连接ID
   * @param {string} schema - Schema名称
   * @param {boolean} [force=false] - 是否强制刷新
   */
  async function loadViews(connId, schema, force = false) {
    if (!connId || !schema) return
    if (views.value[schema] && !force) return

    setLoading(`views_${schema}`, true)
    try {
      const res = await metadataApi.getViews(connId, schema)
      views.value[schema] = res.data || []
    } catch (error) {
      console.error(`加载视图列表失败 [${schema}]:`, error)
      views.value[schema] = []
    } finally {
      setLoading(`views_${schema}`, false)
    }
  }

  /**
   * 加载函数列表
   * @param {string} connId - 连接ID
   * @param {string} schema - Schema名称
   * @param {boolean} [force=false] - 是否强制刷新
   */
  async function loadFunctions(connId, schema, force = false) {
    if (!connId || !schema) return
    if (functions.value[schema] && !force) return

    setLoading(`functions_${schema}`, true)
    try {
      const res = await metadataApi.getFunctions(connId, schema)
      functions.value[schema] = res.data || []
    } catch (error) {
      console.error(`加载函数列表失败 [${schema}]:`, error)
      functions.value[schema] = []
    } finally {
      setLoading(`functions_${schema}`, false)
    }
  }

  /**
   * 加载序列列表
   * @param {string} connId - 连接ID
   * @param {string} schema - Schema名称
   * @param {boolean} [force=false] - 是否强制刷新
   */
  async function loadSequences(connId, schema, force = false) {
    if (!connId || !schema) return
    if (sequences.value[schema] && !force) return

    setLoading(`sequences_${schema}`, true)
    try {
      const res = await metadataApi.getSequences(connId, schema)
      sequences.value[schema] = res.data?.sequences || res.sequences || []
    } catch (error) {
      console.error(`加载序列列表失败 [${schema}]:`, error)
      sequences.value[schema] = []
    } finally {
      setLoading(`sequences_${schema}`, false)
    }
  }

  /**
   * 加载表元数据
   * @param {string} connId - 连接ID
   * @param {string} schema - Schema名称
   * @param {string} tableName - 表名
   * @returns {Promise<Object>}
   */
  async function loadTableMeta(connId, schema, tableName) {
    if (!connId || !schema || !tableName) return null

    const cacheKey = `${schema}.${tableName}`
    if (tableMetaCache.value[cacheKey]) {
      return tableMetaCache.value[cacheKey]
    }

    try {
      const res = await metadataApi.getTableMeta(connId, schema, tableName)
      const meta = res.data || {}
      tableMetaCache.value[cacheKey] = meta
      return meta
    } catch (error) {
      console.error(`加载表元数据失败 [${cacheKey}]:`, error)
      return null
    }
  }

  /**
   * 获取表列信息
   * @param {string} schema - Schema名称
   * @param {string} tableName - 表名
   * @returns {Array}
   */
  function getTableColumns(schema, tableName) {
    const cacheKey = `${schema}.${tableName}`
    return tableMetaCache.value[cacheKey]?.columns || []
  }

  /**
   * 清除缓存
   * @param {string} [type] - 缓存类型（schemas/tables/views/functions/sequences），不传则清除所有
   * @param {string} [schema] - Schema名称
   */
  function clearCache(type, schema) {
    if (!type) {
      schemas.value = []
      tables.value = {}
      views.value = {}
      functions.value = {}
      sequences.value = {}
      tableMetaCache.value = {}
    } else if (type === 'schemas') {
      schemas.value = []
    } else if (schema && type) {
      const cacheMap = { tables, views, functions, sequences }[type]
      if (cacheMap) {
        delete cacheMap.value[schema]
      }
    }
  }

  /**
   * 设置加载状态
   * @param {string} key - 状态键
   * @param {boolean} status - 状态值
   */
  function setLoading(key, status) {
    loading.value[key] = status
  }

  /**
   * 检查是否正在加载
   * @param {string} key - 状态键
   * @returns {boolean}
   */
  function isLoading(key) {
    return loading.value[key] || false
  }

  return {
    // State
    schemas,
    tables,
    views,
    functions,
    sequences,
    tableMetaCache,
    loading,
    // Getters
    schemaList,
    getTablesBySchema,
    getViewsBySchema,
    getFunctionsBySchema,
    getSequencesBySchema,
    // Actions
    loadSchemas,
    loadTables,
    loadViews,
    loadFunctions,
    loadSequences,
    loadTableMeta,
    getTableColumns,
    clearCache,
    setLoading,
    isLoading
  }
})
