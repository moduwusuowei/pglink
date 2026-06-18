<template>
  <el-dialog
    v-model="dialogVisible"
    title="索引详情"
    width="700px"
    :close-on-click-modal="false"
    destroy-on-close
  >
    <el-tabs v-model="activeTab" type="border-card">
      <!-- 基本信息标签页 -->
      <el-tab-pane label="基本信息" name="info">
        <el-descriptions :column="2" border>
          <el-descriptions-item label="索引名">{{ indexInfo.name }}</el-descriptions-item>
          <el-descriptions-item label="Schema">{{ indexInfo.schema }}</el-descriptions-item>
          <el-descriptions-item label="所属表">{{ indexInfo.tableName }}</el-descriptions-item>
          <el-descriptions-item label="索引类型">{{ indexInfo.type }}</el-descriptions-item>
          <el-descriptions-item label="是否唯一">
            <el-tag :type="indexInfo.unique ? 'success' : 'info'" size="small">
              {{ indexInfo.unique ? '是' : '否' }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="是否主键">
            <el-tag :type="indexInfo.primary ? 'success' : 'info'" size="small">
              {{ indexInfo.primary ? '是' : '否' }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="访问方法">{{ indexInfo.accessMethod }}</el-descriptions-item>
          <el-descriptions-item label="表空间">{{ indexInfo.tablespace || '默认' }}</el-descriptions-item>
          <el-descriptions-item label="索引大小">{{ indexInfo.size || '-' }}</el-descriptions-item>
          <el-descriptions-item label="创建时间">{{ indexInfo.createdAt }}</el-descriptions-item>
          <el-descriptions-item label="注释" :span="2">{{ indexInfo.comment || '-' }}</el-descriptions-item>
        </el-descriptions>
      </el-tab-pane>

      <!-- 索引字段标签页 -->
      <el-tab-pane label="索引字段" name="columns">
        <el-table :data="columns" v-loading="loading" size="small" border>
          <el-table-column prop="position" label="序号" width="80" />
          <el-table-column prop="name" label="字段名" min-width="150" />
          <el-table-column prop="dataType" label="数据类型" min-width="120" />
          <el-table-column prop="order" label="排序" width="100">
            <template #default="{ row }">
              <el-tag size="small" :type="row.order === 'ASC' ? 'success' : 'warning'">
                {{ row.order }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="nullsOrder" label="NULL顺序" width="100">
            <template #default="{ row }">
              {{ row.nullsOrder || '默认' }}
            </template>
          </el-table-column>
        </el-table>
      </el-tab-pane>

      <!-- 统计信息标签页 -->
      <el-tab-pane label="统计信息" name="stats">
        <el-descriptions :column="1" border>
          <el-descriptions-item label="行数估计">{{ statsInfo.rowCount }}</el-descriptions-item>
          <el-descriptions-item label="页数">{{ statsInfo.pageCount }}</el-descriptions-item>
          <el-descriptions-item label="唯一值估计">{{ statsInfo.distinctCount }}</el-descriptions-item>
          <el-descriptions-item label="相关性">{{ statsInfo.correlation }}</el-descriptions-item>
          <el-descriptions-item label="最后分析时间">{{ statsInfo.lastAnalyze }}</el-descriptions-item>
        </el-descriptions>
      </el-tab-pane>

      <!-- DDL标签页 -->
      <el-tab-pane label="DDL" name="ddl">
        <div class="ddl-container">
          <pre class="ddl-code"><code>{{ indexInfo.ddl }}</code></pre>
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
import { metadataApi } from '@/api'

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
  indexName: {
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
const activeTab = ref('info')

// 加载状态
const loading = ref(false)

// 索引信息
const indexInfo = ref({
  name: '',
  schema: '',
  tableName: '',
  type: '',
  unique: false,
  primary: false,
  accessMethod: '',
  tablespace: '',
  size: '',
  createdAt: '',
  comment: '',
  ddl: ''
})

// 索引字段
const columns = ref([])

// 统计信息
const statsInfo = ref({
  rowCount: '-',
  pageCount: '-',
  distinctCount: '-',
  correlation: '-',
  lastAnalyze: '-'
})

// 加载索引元数据
const loadIndexMeta = async () => {
  if (!props.connId || !props.schema || !props.indexName) return

  loading.value = true
  try {
    const result = await metadataApi.getIndexMeta(props.connId, props.schema, props.indexName)

    indexInfo.value = {
      name: result.name || props.indexName,
      schema: result.schema || props.schema,
      tableName: result.tableName || '-',
      type: result.type || '-',
      unique: result.unique || false,
      primary: result.primary || false,
      accessMethod: result.accessMethod || '-',
      tablespace: result.tablespace || '',
      size: result.size || '-',
      createdAt: result.createdAt || '-',
      comment: result.comment || '',
      ddl: result.ddl || ''
    }

    columns.value = result.columns || []

    if (result.stats) {
      statsInfo.value = {
        rowCount: result.stats.rowCount || '-',
        pageCount: result.stats.pageCount || '-',
        distinctCount: result.stats.distinctCount || '-',
        correlation: result.stats.correlation || '-',
        lastAnalyze: result.stats.lastAnalyze || '-'
      }
    }
  } catch (error) {
    ElMessage.error('加载索引信息失败: ' + (error.message || '未知错误'))
  } finally {
    loading.value = false
  }
}

// 复制DDL
const copyDDL = () => {
  navigator.clipboard.writeText(indexInfo.value.ddl).then(() => {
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
      activeTab.value = 'info'
      loadIndexMeta()
    }
  }
)
</script>

<style scoped>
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
