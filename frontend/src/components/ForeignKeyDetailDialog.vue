<template>
  <el-dialog
    v-model="dialogVisible"
    title="外键详情"
    width="700px"
    :close-on-click-modal="false"
    destroy-on-close
  >
    <el-tabs v-model="activeTab" type="border-card">
      <!-- 基本信息标签页 -->
      <el-tab-pane label="基本信息" name="info">
        <el-descriptions :column="2" border>
          <el-descriptions-item label="外键名">{{ fkInfo.name }}</el-descriptions-item>
          <el-descriptions-item label="Schema">{{ fkInfo.schema }}</el-descriptions-item>
          <el-descriptions-item label="所属表">{{ fkInfo.tableName }}</el-descriptions-item>
          <el-descriptions-item label="引用表">{{ fkInfo.refTableName }}</el-descriptions-item>
          <el-descriptions-item label="更新规则">{{ fkInfo.updateRule }}</el-descriptions-item>
          <el-descriptions-item label="删除规则">{{ fkInfo.deleteRule }}</el-descriptions-item>
          <el-descriptions-item label="是否可延迟">
            <el-tag :type="fkInfo.deferrable ? 'success' : 'info'" size="small">
              {{ fkInfo.deferrable ? '是' : '否' }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="延迟模式">{{ fkInfo.deferred || '-' }}</el-descriptions-item>
          <el-descriptions-item label="是否已验证">
            <el-tag :type="fkInfo.validated ? 'success' : 'warning'" size="small">
              {{ fkInfo.validated ? '是' : '否' }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="创建时间">{{ fkInfo.createdAt }}</el-descriptions-item>
          <el-descriptions-item label="注释" :span="2">{{ fkInfo.comment || '-' }}</el-descriptions-item>
        </el-descriptions>
      </el-tab-pane>

      <!-- 字段映射标签页 -->
      <el-tab-pane label="字段映射" name="columns">
        <el-table :data="columnMapping" v-loading="loading" size="small" border>
          <el-table-column prop="position" label="序号" width="80" />
          <el-table-column prop="columnName" label="本表字段" min-width="150" />
          <el-table-column prop="refColumnName" label="引用字段" min-width="150" />
          <el-table-column label="关系" width="100" align="center">
            <template #default>
              <el-icon><Right /></el-icon>
            </template>
          </el-table-column>
        </el-table>
      </el-tab-pane>

      <!-- 引用关系图标签页 -->
      <el-tab-pane label="引用关系" name="relationship">
        <div class="relationship-container">
          <div class="table-box source-table">
            <div class="table-title">{{ fkInfo.tableName }}</div>
            <div class="table-columns">
              <div
                v-for="col in columnMapping"
                :key="col.columnName"
                class="column-item"
              >
                {{ col.columnName }}
              </div>
            </div>
          </div>
          <div class="relationship-arrow">
            <el-icon><Right /></el-icon>
            <div class="relationship-label">
              {{ fkInfo.updateRule }} / {{ fkInfo.deleteRule }}
            </div>
          </div>
          <div class="table-box target-table">
            <div class="table-title">{{ fkInfo.refTableName }}</div>
            <div class="table-columns">
              <div
                v-for="col in columnMapping"
                :key="col.refColumnName"
                class="column-item"
              >
                {{ col.refColumnName }}
              </div>
            </div>
          </div>
        </div>
      </el-tab-pane>

      <!-- DDL标签页 -->
      <el-tab-pane label="DDL" name="ddl">
        <div class="ddl-container">
          <pre class="ddl-code"><code>{{ fkInfo.ddl }}</code></pre>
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
import { CopyDocument, Right } from '@element-plus/icons-vue'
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
  fkName: {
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

// 外键信息
const fkInfo = ref({
  name: '',
  schema: '',
  tableName: '',
  refTableName: '',
  refSchema: '',
  updateRule: '',
  deleteRule: '',
  deferrable: false,
  deferred: '',
  validated: true,
  createdAt: '',
  comment: '',
  ddl: ''
})

// 字段映射
const columnMapping = ref([])

// 加载外键元数据
const loadForeignKeyMeta = async () => {
  if (!props.connId || !props.schema || !props.fkName) return

  loading.value = true
  try {
    const result = await metadataApi.getForeignKeyMeta(props.connId, props.schema, props.fkName)

    fkInfo.value = {
      name: result.name || props.fkName,
      schema: result.schema || props.schema,
      tableName: result.tableName || '-',
      refTableName: result.refTableName || '-',
      refSchema: result.refSchema || '',
      updateRule: result.updateRule || 'NO ACTION',
      deleteRule: result.deleteRule || 'NO ACTION',
      deferrable: result.deferrable || false,
      deferred: result.deferred || '',
      validated: result.validated !== false,
      createdAt: result.createdAt || '-',
      comment: result.comment || '',
      ddl: result.ddl || ''
    }

    columnMapping.value = result.columns || []
  } catch (error) {
    ElMessage.error('加载外键信息失败: ' + (error.message || '未知错误'))
  } finally {
    loading.value = false
  }
}

// 复制DDL
const copyDDL = () => {
  navigator.clipboard.writeText(fkInfo.value.ddl).then(() => {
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
      loadForeignKeyMeta()
    }
  }
)
</script>

<style scoped>
.relationship-container {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40px 20px;
  gap: 20px;
}

.table-box {
  border: 1px solid #dcdfe6;
  border-radius: 4px;
  min-width: 180px;
  background-color: #fff;
}

.table-title {
  background-color: #f5f7fa;
  padding: 10px 16px;
  font-weight: 600;
  color: #303133;
  border-bottom: 1px solid #dcdfe6;
  text-align: center;
}

.table-columns {
  padding: 8px 16px;
}

.column-item {
  padding: 6px 0;
  color: #606266;
  font-family: 'Courier New', monospace;
  font-size: 13px;
}

.relationship-arrow {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.relationship-arrow .el-icon {
  font-size: 24px;
  color: #409eff;
}

.relationship-label {
  font-size: 12px;
  color: #909399;
  white-space: nowrap;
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
