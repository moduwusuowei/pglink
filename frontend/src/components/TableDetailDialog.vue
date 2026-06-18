<template>
  <el-dialog
    v-model="dialogVisible"
    title="表详情"
    width="800px"
    :close-on-click-modal="false"
    destroy-on-close
  >
    <el-tabs v-model="activeTab" type="border-card">
      <!-- 字段标签页 -->
      <el-tab-pane label="字段" name="columns">
        <el-table :data="columns" v-loading="loading" size="small" border>
          <el-table-column prop="name" label="字段名" min-width="120" />
          <el-table-column prop="dataType" label="数据类型" min-width="120" />
          <el-table-column prop="nullable" label="可空" width="80">
            <template #default="{ row }">
              <el-tag :type="row.nullable ? 'success' : 'danger'" size="small">
                {{ row.nullable ? '是' : '否' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="defaultValue" label="默认值" min-width="120">
            <template #default="{ row }">
              <span v-if="row.defaultValue" class="code-text">{{ row.defaultValue }}</span>
              <span v-else class="empty-text">-</span>
            </template>
          </el-table-column>
          <el-table-column prop="comment" label="注释" min-width="150">
            <template #default="{ row }">
              {{ row.comment || '-' }}
            </template>
          </el-table-column>
          <el-table-column prop="constraints" label="约束" min-width="120">
            <template #default="{ row }">
              <el-tag
                v-for="constraint in row.constraints"
                :key="constraint"
                size="small"
                class="constraint-tag"
              >
                {{ constraint }}
              </el-tag>
              <span v-if="!row.constraints || row.constraints.length === 0" class="empty-text">-</span>
            </template>
          </el-table-column>
        </el-table>
      </el-tab-pane>

      <!-- 索引标签页 -->
      <el-tab-pane label="索引" name="indexes">
        <el-table :data="indexes" v-loading="loading" size="small" border>
          <el-table-column prop="name" label="索引名" min-width="150" />
          <el-table-column prop="type" label="类型" width="100" />
          <el-table-column prop="unique" label="唯一" width="80">
            <template #default="{ row }">
              <el-tag :type="row.unique ? 'success' : 'info'" size="small">
                {{ row.unique ? '是' : '否' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="columns" label="字段" min-width="200">
            <template #default="{ row }">
              <span class="code-text">{{ formatColumns(row.columns) }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="comment" label="注释" min-width="150">
            <template #default="{ row }">
              {{ row.comment || '-' }}
            </template>
          </el-table-column>
        </el-table>
      </el-tab-pane>

      <!-- 数据预览标签页 -->
      <el-tab-pane label="数据" name="data">
        <div class="data-preview-toolbar">
          <el-pagination
            v-model:current-page="pagination.page"
            v-model:page-size="pagination.pageSize"
            :page-sizes="[10, 20, 50, 100]"
            layout="total, sizes, prev, pager, next"
            :total="pagination.total"
            @size-change="loadDataPreview"
            @current-change="loadDataPreview"
            small
          />
        </div>
        <el-table
          :data="tableData"
          v-loading="dataLoading"
          size="small"
          border
          max-height="400"
          class="data-table"
        >
          <el-table-column
            v-for="col in dataColumns"
            :key="col"
            :prop="col"
            :label="col"
            min-width="120"
            show-overflow-tooltip
          />
        </el-table>
      </el-tab-pane>

      <!-- DDL标签页 -->
      <el-tab-pane label="DDL" name="ddl">
        <div class="ddl-container">
          <pre class="ddl-code"><code>{{ ddl }}</code></pre>
          <el-button
            type="primary"
            size="small"
            :icon="CopyDocument"
            class="copy-btn"
            @click="copyDDL"
          >
            复制
          </el-button>
        </div>
      </el-tab-pane>
    </el-tabs>

    <template #footer>
      <el-button @click="dialogVisible = false">关闭</el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref, watch, computed } from 'vue'
import { ElMessage } from 'element-plus'
import { CopyDocument } from '@element-plus/icons-vue'
import { metadataApi, dbApi } from '@/api'

// Props定义
const props = defineProps({
  visible: {
    type: Boolean,
    default: false
  },
  connId: {
    type: String,
    default: ''
  },
  schema: {
    type: String,
    default: ''
  },
  tableName: {
    type: String,
    default: ''
  }
})

// Emits定义
const emit = defineEmits(['update:visible'])

// 弹窗可见性
const dialogVisible = computed({
  get: () => props.visible,
  set: (val) => emit('update:visible', val)
})

// 当前激活的标签页
const activeTab = ref('columns')

// 加载状态
const loading = ref(false)
const dataLoading = ref(false)

// 表结构数据
const columns = ref([])
const indexes = ref([])
const ddl = ref('')

// 数据预览
const tableData = ref([])
const dataColumns = ref([])
const pagination = ref({
  page: 1,
  pageSize: 10,
  total: 0
})

// 格式化字段列表
const formatColumns = (cols) => {
  if (!cols || !Array.isArray(cols)) return '-'
  return cols.join(', ')
}

// 加载表元数据
const loadTableMeta = async () => {
  if (!props.connId || !props.schema || !props.tableName) return

  loading.value = true
  try {
    const result = await metadataApi.getTableMeta(props.connId, props.schema, props.tableName)
    columns.value = result.columns || []
    indexes.value = result.indexes || []
    ddl.value = result.ddl || ''
  } catch (error) {
    ElMessage.error('加载表结构失败: ' + (error.message || '未知错误'))
  } finally {
    loading.value = false
  }
}

// 加载数据预览
const loadDataPreview = async () => {
  if (!props.connId || !props.schema || !props.tableName) return

  dataLoading.value = true
  try {
    const offset = (pagination.value.page - 1) * pagination.value.pageSize
    const sql = `SELECT * FROM "${props.schema}"."${props.tableName}" LIMIT ${pagination.value.pageSize} OFFSET ${offset}`
    const countSql = `SELECT COUNT(*) as total FROM "${props.schema}"."${props.tableName}"`

    // 执行查询
    const result = await dbApi.executeQuery(props.connId, sql)
    const countResult = await dbApi.executeQuery(props.connId, countSql)

    if (result.rows && result.rows.length > 0) {
      dataColumns.value = Object.keys(result.rows[0])
      tableData.value = result.rows
    } else {
      dataColumns.value = columns.value.map(col => col.name)
      tableData.value = []
    }

    if (countResult.rows && countResult.rows.length > 0) {
      pagination.value.total = parseInt(countResult.rows[0].total) || 0
    }
  } catch (error) {
    ElMessage.error('加载数据预览失败: ' + (error.message || '未知错误'))
  } finally {
    dataLoading.value = false
  }
}

// 复制DDL
const copyDDL = () => {
  navigator.clipboard.writeText(ddl.value).then(() => {
    ElMessage.success('DDL已复制到剪贴板')
  }).catch(() => {
    ElMessage.error('复制失败')
  })
}

// 监听弹窗显示变化
watch(
  () => props.visible,
  (newVal) => {
    if (newVal) {
      activeTab.value = 'columns'
      loadTableMeta()
      loadDataPreview()
    }
  }
)

// 监听标签页切换
watch(activeTab, (newTab) => {
  if (newTab === 'data' && tableData.value.length === 0) {
    loadDataPreview()
  }
})
</script>

<style scoped>
.code-text {
  font-family: 'Courier New', monospace;
  font-size: 12px;
  color: #606266;
}

.empty-text {
  color: #909399;
  font-style: italic;
}

.constraint-tag {
  margin-right: 4px;
  margin-bottom: 2px;
}

.data-preview-toolbar {
  margin-bottom: 12px;
  display: flex;
  justify-content: flex-end;
}

.data-table :deep(.el-table__cell) {
  padding: 4px 0;
}

.ddl-container {
  position: relative;
  background-color: #f5f7fa;
  border-radius: 4px;
  padding: 16px;
}

.ddl-code {
  margin: 0;
  padding: 0;
  font-family: 'Courier New', monospace;
  font-size: 13px;
  line-height: 1.6;
  color: #303133;
  white-space: pre-wrap;
  word-break: break-all;
  max-height: 400px;
  overflow-y: auto;
}

.copy-btn {
  position: absolute;
  top: 8px;
  right: 8px;
}
</style>
