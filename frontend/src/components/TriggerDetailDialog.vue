<template>
  <el-dialog
    v-model="dialogVisible"
    title="触发器详情"
    width="700px"
    :close-on-click-modal="false"
    destroy-on-close
  >
    <el-tabs v-model="activeTab" type="border-card">
      <!-- 基本信息标签页 -->
      <el-tab-pane label="基本信息" name="info">
        <el-descriptions :column="2" border>
          <el-descriptions-item label="触发器名">{{ triggerInfo.name }}</el-descriptions-item>
          <el-descriptions-item label="Schema">{{ triggerInfo.schema }}</el-descriptions-item>
          <el-descriptions-item label="所属表">{{ triggerInfo.tableName }}</el-descriptions-item>
          <el-descriptions-item label="触发时机">{{ triggerInfo.timing }}</el-descriptions-item>
          <el-descriptions-item label="触发事件">{{ triggerInfo.events }}</el-descriptions-item>
          <el-descriptions-item label="触发器类型">{{ triggerInfo.type }}</el-descriptions-item>
          <el-descriptions-item label="触发函数">{{ triggerInfo.functionName }}</el-descriptions-item>
          <el-descriptions-item label="是否启用">
            <el-tag :type="triggerInfo.enabled ? 'success' : 'danger'" size="small">
              {{ triggerInfo.enabled ? '是' : '否' }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="是否约束触发器">
            <el-tag :type="triggerInfo.isConstraint ? 'success' : 'info'" size="small">
              {{ triggerInfo.isConstraint ? '是' : '否' }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="引用旧行">
            {{ triggerInfo.referencesOld ? triggerInfo.oldReference : '-' }}
          </el-descriptions-item>
          <el-descriptions-item label="引用新行">
            {{ triggerInfo.referencesNew ? triggerInfo.newReference : '-' }}
          </el-descriptions-item>
          <el-descriptions-item label="创建时间">{{ triggerInfo.createdAt }}</el-descriptions-item>
          <el-descriptions-item label="注释" :span="2">{{ triggerInfo.comment || '-' }}</el-descriptions-item>
        </el-descriptions>
      </el-tab-pane>

      <!-- 触发条件标签页 -->
      <el-tab-pane label="触发条件" name="condition">
        <div class="condition-container">
          <div v-if="triggerInfo.whenCondition" class="condition-content">
            <h4>WHEN 条件</h4>
            <pre class="condition-code"><code>{{ triggerInfo.whenCondition }}</code></pre>
          </div>
          <div v-else class="no-condition">
            <el-empty description="无触发条件" />
          </div>
        </div>
      </el-tab-pane>

      <!-- 触发函数源码标签页 -->
      <el-tab-pane label="触发函数源码" name="source">
        <div class="source-container">
          <pre class="source-code"><code>{{ triggerInfo.functionSource }}</code></pre>
          <el-button
            type="primary"
            size="small"
            :icon="CopyDocument"
            class="copy-btn"
            @click="copySource"
          >
            复制
          </el-button>
        </div>
      </el-tab-pane>

      <!-- DDL标签页 -->
      <el-tab-pane label="DDL" name="ddl">
        <div class="ddl-container">
          <pre class="ddl-code"><code>{{ triggerInfo.ddl }}</code></pre>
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
  triggerName: {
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

// 触发器信息
const triggerInfo = ref({
  name: '',
  schema: '',
  tableName: '',
  timing: '',
  events: '',
  type: '',
  functionName: '',
  enabled: true,
  isConstraint: false,
  referencesOld: false,
  oldReference: '',
  referencesNew: false,
  newReference: '',
  whenCondition: '',
  functionSource: '',
  createdAt: '',
  comment: '',
  ddl: ''
})

// 加载触发器元数据
const loadTriggerMeta = async () => {
  if (!props.connId || !props.schema || !props.triggerName) return

  loading.value = true
  try {
    const result = await metadataApi.getTriggerMeta(props.connId, props.schema, props.triggerName)

    triggerInfo.value = {
      name: result.name || props.triggerName,
      schema: result.schema || props.schema,
      tableName: result.tableName || '-',
      timing: result.timing || '-',
      events: result.events || '-',
      type: result.type || '-',
      functionName: result.functionName || '-',
      enabled: result.enabled !== false,
      isConstraint: result.isConstraint || false,
      referencesOld: result.referencesOld || false,
      oldReference: result.oldReference || '',
      referencesNew: result.referencesNew || false,
      newReference: result.newReference || '',
      whenCondition: result.whenCondition || '',
      functionSource: result.functionSource || '',
      createdAt: result.createdAt || '-',
      comment: result.comment || '',
      ddl: result.ddl || ''
    }
  } catch (error) {
    ElMessage.error('加载触发器信息失败: ' + (error.message || '未知错误'))
  } finally {
    loading.value = false
  }
}

// 复制触发函数源码
const copySource = () => {
  navigator.clipboard.writeText(triggerInfo.value.functionSource).then(() => {
    ElMessage.success('触发函数源码已复制到剪贴板')
  }).catch(() => {
    ElMessage.error('复制失败')
  })
}

// 复制DDL
const copyDDL = () => {
  navigator.clipboard.writeText(triggerInfo.value.ddl).then(() => {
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
      loadTriggerMeta()
    }
  }
)
</script>

<style scoped>
.condition-container {
  min-height: 200px;
}

.condition-content h4 {
  margin: 0 0 12px 0;
  color: #606266;
}

.condition-code {
  background-color: #f5f7fa;
  border-radius: 4px;
  padding: 16px;
  font-family: 'Courier New', monospace;
  font-size: 13px;
  line-height: 1.6;
  color: #303133;
  white-space: pre-wrap;
  word-break: break-all;
}

.no-condition {
  padding: 40px 0;
}

.source-container,
.ddl-container {
  position: relative;
  background-color: #f5f7fa;
  border-radius: 4px;
  padding: 16px;
}

.source-code,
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
