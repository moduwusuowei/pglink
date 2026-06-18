<template>
  <el-dialog
    v-model="dialogVisible"
    title="序列详情"
    width="700px"
    :close-on-click-modal="false"
    destroy-on-close
  >
    <el-tabs v-model="activeTab" type="border-card">
      <!-- 基本信息标签页 -->
      <el-tab-pane label="基本信息" name="info">
        <el-descriptions :column="2" border>
          <el-descriptions-item label="序列名">{{ sequenceInfo.name }}</el-descriptions-item>
          <el-descriptions-item label="Schema">{{ sequenceInfo.schema }}</el-descriptions-item>
          <el-descriptions-item label="数据类型">{{ sequenceInfo.dataType }}</el-descriptions-item>
          <el-descriptions-item label="当前值">{{ sequenceInfo.currentValue }}</el-descriptions-item>
          <el-descriptions-item label="起始值">{{ sequenceInfo.startValue }}</el-descriptions-item>
          <el-descriptions-item label="最小值">{{ sequenceInfo.minValue }}</el-descriptions-item>
          <el-descriptions-item label="最大值">{{ sequenceInfo.maxValue }}</el-descriptions-item>
          <el-descriptions-item label="增量">{{ sequenceInfo.increment }}</el-descriptions-item>
          <el-descriptions-item label="缓存大小">{{ sequenceInfo.cacheSize }}</el-descriptions-item>
          <el-descriptions-item label="循环">{{ sequenceInfo.cycle ? '是' : '否' }}</el-descriptions-item>
          <el-descriptions-item label="创建时间">{{ sequenceInfo.createdAt }}</el-descriptions-item>
          <el-descriptions-item label="修改时间">{{ sequenceInfo.modifiedAt }}</el-descriptions-item>
          <el-descriptions-item label="注释" :span="2">{{ sequenceInfo.comment || '-' }}</el-descriptions-item>
        </el-descriptions>
      </el-tab-pane>

      <!-- 依赖关系标签页 -->
      <el-tab-pane label="依赖关系" name="dependencies">
        <el-table :data="dependencies" v-loading="loading" size="small" border>
          <el-table-column prop="tableName" label="表名" min-width="150" />
          <el-table-column prop="columnName" label="字段名" min-width="150" />
          <el-table-column prop="type" label="类型" width="120">
            <template #default="{ row }">
              <el-tag size="small" type="success">{{ row.type }}</el-tag>
            </template>
          </el-table-column>
        </el-table>
        <el-empty v-if="!loading && dependencies.length === 0" description="暂无依赖关系" />
      </el-tab-pane>

      <!-- DDL标签页 -->
      <el-tab-pane label="DDL" name="ddl">
        <div class="ddl-container">
          <pre class="ddl-code"><code>{{ sequenceInfo.ddl }}</code></pre>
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
      <div class="dialog-footer">
        <div class="footer-left">
          <el-button class="sequence-detail-edit-btn" type="primary" :icon="Edit" @click="handleEdit">编辑</el-button>
          <el-button class="sequence-detail-execute-btn" type="success" :icon="VideoPlay" @click="handleExecute">执行</el-button>
          <el-button class="sequence-detail-delete-btn" type="danger" :icon="Delete" @click="handleDelete">删除</el-button>
        </div>
        <el-button @click="dialogVisible = false">关闭</el-button>
      </div>
    </template>
  </el-dialog>

  <!-- 编辑对话框 -->
  <SequenceEditDialog
    v-model:visible="editDialog.visible"
    :conn-id="connId"
    :mode="editDialog.mode"
    :schema="schema"
    :sequence-name="sequenceName"
    :initial-data="sequenceInfo"
    @success="onEditSuccess"
  />

  <!-- 执行对话框 -->
  <SequenceExecuteDialog
    v-model:visible="executeDialog.visible"
    :conn-id="connId"
    :schema="schema"
    :sequence-name="sequenceName"
    @executed="onExecuteSuccess"
  />
</template>

<script setup>
import { ref, watch, computed } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { CopyDocument, Edit, VideoPlay, Delete } from '@element-plus/icons-vue'
import { metadataApi } from '@/api'
import SequenceEditDialog from './SequenceEditDialog.vue'
import SequenceExecuteDialog from './SequenceExecuteDialog.vue'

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
  sequenceName: {
    type: String,
    default: ''
  }
})

// Emits定义
const emit = defineEmits(['update:visible', 'deleted'])

// 弹窗可见性
const dialogVisible = computed({
  get: () => props.visible,
  set: (val) => emit('update:visible', val)
})

// 当前激活的标签页
const activeTab = ref('info')

// 加载状态
const loading = ref(false)

// 序列信息
const sequenceInfo = ref({
  name: '',
  schema: '',
  dataType: 'bigint',
  currentValue: '',
  startValue: '',
  minValue: '',
  maxValue: '',
  increment: 1,
  cacheSize: 1,
  cycle: false,
  createdAt: '',
  modifiedAt: '',
  comment: '',
  ddl: ''
})

// 依赖关系
const dependencies = ref([])

// 加载序列元数据
const loadSequenceMeta = async () => {
  if (!props.connId || !props.schema || !props.sequenceName) return

  loading.value = true
  try {
    const result = await metadataApi.getSequenceMeta(props.connId, props.schema, props.sequenceName)

    sequenceInfo.value = {
      name: result.name || props.sequenceName,
      schema: result.schema || props.schema,
      dataType: result.dataType || 'bigint',
      currentValue: result.currentValue !== undefined ? result.currentValue : '-',
      startValue: result.startValue !== undefined ? result.startValue : '-',
      minValue: result.minValue !== undefined ? result.minValue : '-',
      maxValue: result.maxValue !== undefined ? result.maxValue : '-',
      increment: result.increment || 1,
      cacheSize: result.cacheSize || 1,
      cycle: result.cycle || false,
      createdAt: result.createdAt || '-',
      modifiedAt: result.modifiedAt || '-',
      comment: result.comment || '',
      ddl: result.ddl || ''
    }

    dependencies.value = result.dependencies || []
  } catch (error) {
    ElMessage.error('加载序列信息失败: ' + (error.message || '未知错误'))
  } finally {
    loading.value = false
  }
}

// 复制DDL
const copyDDL = () => {
  navigator.clipboard.writeText(sequenceInfo.value.ddl).then(() => {
    ElMessage.success('DDL已复制到剪贴板')
  }).catch(() => {
    ElMessage.error('复制失败')
  })
}

// 编辑对话框状态
const editDialog = ref({
  visible: false,
  mode: 'edit'
})

// 执行对话框状态
const executeDialog = ref({
  visible: false
})

// 打开编辑对话框
const handleEdit = () => {
  editDialog.value = { visible: true, mode: 'edit' }
}

// 打开执行对话框
const handleExecute = () => {
  executeDialog.value = { visible: true }
}

// 编辑成功后刷新数据
const onEditSuccess = () => {
  loadSequenceMeta()
}

// 执行成功后刷新数据
const onExecuteSuccess = () => {
  loadSequenceMeta()
}

// 删除序列
const handleDelete = async () => {
  try {
    await ElMessageBox.confirm(
      `确定要删除序列 ${props.schema}.${props.sequenceName} 吗？\n\n此操作不可撤销！`,
      '删除确认',
      {
        type: 'warning',
        confirmButtonText: '删除',
        cancelButtonText: '取消',
        dangerouslyUseHTMLString: false
      }
    )
  } catch {
    return
  }

  try {
    // 先尝试普通删除，如有依赖提示用户
    const res = await metadataApi.dropSequence({
      connId: props.connId,
      schema: props.schema,
      sequenceName: props.sequenceName,
      cascade: false
    })
    ElMessage.success(res.message || '序列已删除')
    emit('deleted', { schema: props.schema, sequenceName: props.sequenceName })
    dialogVisible.value = false
  } catch (err) {
    const data = err.response?.data
    if (data?.code === 3011 && data?.data?.dependencies) {
      // 存在依赖，提示用户使用 CASCADE
      const deps = data.data.dependencies
      const depText = deps.map(d => `  • ${d.table_name}.${d.column_name}`).join('\n')
      try {
        await ElMessageBox.confirm(
          `序列被以下表/列引用：\n${depText}\n\n${data.data.suggestion || '是否使用 CASCADE 强制删除？'}`,
          '存在依赖关系',
          {
            type: 'warning',
            confirmButtonText: '强制删除（CASCADE）',
            cancelButtonText: '取消'
          }
        )
        const res2 = await metadataApi.dropSequence({
          connId: props.connId,
          schema: props.schema,
          sequenceName: props.sequenceName,
          cascade: true
        })
        ElMessage.success(res2.message || '序列已删除')
        emit('deleted', { schema: props.schema, sequenceName: props.sequenceName })
        dialogVisible.value = false
      } catch {
        // 用户取消
      }
    } else {
      ElMessage.error((data?.message) || err.message || '删除失败')
    }
  }
}

// 监听弹窗显示变化
watch(
  () => props.visible,
  (newVal) => {
    if (newVal) {
      activeTab.value = 'info'
      loadSequenceMeta()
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

.dialog-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
}
.dialog-footer .footer-left {
  display: flex;
  gap: 8px;
}
</style>
