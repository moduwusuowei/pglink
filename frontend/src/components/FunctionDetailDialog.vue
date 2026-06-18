<template>
  <el-dialog
    v-model="dialogVisible"
    title="函数详情"
    width="800px"
    :close-on-click-modal="false"
    destroy-on-close
  >
    <el-tabs v-model="activeTab" type="border-card">
      <!-- 基本信息标签页 -->
      <el-tab-pane label="基本信息" name="info">
        <el-descriptions :column="2" border>
          <el-descriptions-item label="函数名">{{ functionInfo.name }}</el-descriptions-item>
          <el-descriptions-item label="Schema">{{ functionInfo.schema }}</el-descriptions-item>
          <el-descriptions-item label="返回类型">{{ functionInfo.returnType }}</el-descriptions-item>
          <el-descriptions-item label="语言">{{ functionInfo.language }}</el-descriptions-item>
          <el-descriptions-item label="参数个数">{{ functionInfo.argCount }}</el-descriptions-item>
          <el-descriptions-item label="安全性">{{ functionInfo.security }}</el-descriptions-item>
          <el-descriptions-item label="创建时间">{{ functionInfo.createdAt }}</el-descriptions-item>
          <el-descriptions-item label="修改时间">{{ functionInfo.modifiedAt }}</el-descriptions-item>
          <el-descriptions-item label="注释" :span="2">{{ functionInfo.comment || '-' }}</el-descriptions-item>
        </el-descriptions>
      </el-tab-pane>

      <!-- 参数标签页 -->
      <el-tab-pane label="参数" name="arguments">
        <el-table :data="arguments" v-loading="loading" size="small" border>
          <el-table-column prop="position" label="序号" width="80" />
          <el-table-column prop="name" label="参数名" min-width="150" />
          <el-table-column prop="mode" label="模式" width="100">
            <template #default="{ row }">
              <el-tag size="small" :type="getArgModeType(row.mode)">
                {{ row.mode }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="dataType" label="数据类型" min-width="150" />
          <el-table-column prop="defaultValue" label="默认值" min-width="150">
            <template #default="{ row }">
              {{ row.defaultValue || '-' }}
            </template>
          </el-table-column>
        </el-table>
      </el-tab-pane>

      <!-- 源码标签页 -->
      <el-tab-pane label="源码" name="source">
        <div class="source-container">
          <pre class="source-code"><code>{{ functionInfo.source }}</code></pre>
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
        <div class="source-container">
          <pre class="source-code"><code>{{ functionInfo.ddl }}</code></pre>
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
  functionName: {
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

// 函数信息
const functionInfo = ref({
  name: '',
  schema: '',
  returnType: '',
  language: '',
  argCount: 0,
  security: '',
  createdAt: '',
  modifiedAt: '',
  comment: '',
  source: '',
  ddl: ''
})

// 参数列表
const arguments = ref([])

// 获取参数模式标签类型
const getArgModeType = (mode) => {
  switch (mode) {
    case 'IN':
      return 'info'
    case 'OUT':
      return 'success'
    case 'INOUT':
      return 'warning'
    case 'VARIADIC':
      return 'danger'
    default:
      return ''
  }
}

// 加载函数元数据
const loadFunctionMeta = async () => {
  if (!props.connId || !props.schema || !props.functionName) return

  loading.value = true
  try {
    const result = await metadataApi.getFunctionMeta(props.connId, props.schema, props.functionName)

    functionInfo.value = {
      name: result.name || props.functionName,
      schema: result.schema || props.schema,
      returnType: result.returnType || '-',
      language: result.language || '-',
      argCount: result.argCount || 0,
      security: result.security || '-',
      createdAt: result.createdAt || '-',
      modifiedAt: result.modifiedAt || '-',
      comment: result.comment || '',
      source: result.source || '',
      ddl: result.ddl || ''
    }

    arguments.value = result.arguments || []
  } catch (error) {
    ElMessage.error('加载函数信息失败: ' + (error.message || '未知错误'))
  } finally {
    loading.value = false
  }
}

// 复制源码
const copySource = () => {
  navigator.clipboard.writeText(functionInfo.value.source).then(() => {
    ElMessage.success('源码已复制到剪贴板')
  }).catch(() => {
    ElMessage.error('复制失败')
  })
}

// 复制DDL
const copyDDL = () => {
  navigator.clipboard.writeText(functionInfo.value.ddl).then(() => {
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
      loadFunctionMeta()
    }
  }
)
</script>

<style scoped>
.source-container {
  position: relative;
  background-color: #f5f7fa;
  border-radius: 4px;
  padding: 16px;
}

.source-code {
  margin: 0;
  padding: 0;
  font-family: 'Courier New', monospace;
  font-size: 13px;
  line-height: 1.6;
  color: #303133;
  white-space: pre-wrap;
  word-break: break-all;
  max-height: 500px;
  overflow-y: auto;
}

.copy-btn {
  position: absolute;
  top: 8px;
  right: 8px;
}
</style>
