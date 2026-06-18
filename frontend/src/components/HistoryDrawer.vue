<template>
  <el-drawer
    v-model="drawerVisible"
    title="SQL执行历史"
    size="500px"
    :close-on-click-modal="true"
  >
    <div class="history-drawer">
      <!-- 工具栏 -->
      <div class="history-toolbar">
        <el-button
          type="danger"
          link
          :icon="Delete"
          @click="handleClear"
        >
          清空历史
        </el-button>
      </div>

      <!-- 历史列表 -->
      <div v-if="historyList.length > 0" class="history-list">
        <div
          v-for="item in historyList"
          :key="item.id"
          class="history-item"
          @click="handleSelect(item)"
        >
          <div class="history-header">
            <span class="history-time">{{ formatTime(item.timestamp) }}</span>
            <el-tag
              :type="item.success ? 'success' : 'danger'"
              size="small"
            >
              {{ item.success ? '成功' : '失败' }}
            </el-tag>
          </div>
          <pre class="history-sql">{{ truncateSql(item.sql) }}</pre>
          <div class="history-meta">
            <span v-if="item.duration">{{ item.duration }}ms</span>
            <span v-if="item.rowCount !== undefined">{{ item.rowCount }}行</span>
          </div>
        </div>
      </div>

      <el-empty
        v-else
        description="暂无执行历史"
        :image-size="100"
      />
    </div>
  </el-drawer>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { Delete } from '@element-plus/icons-vue'
import { historyApi } from '@/api'
import { useConnectionStore, useEditorStore } from '@/stores'
import { ElMessage, ElMessageBox } from 'element-plus'

const props = defineProps({
  modelValue: Boolean
})

const emit = defineEmits(['update:modelValue'])

const connStore = useConnectionStore()
const editorStore = useEditorStore()

// 抽屉显示状态
const drawerVisible = computed({
  get: () => props.modelValue,
  set: (val) => emit('update:modelValue', val)
})

// 历史列表
const historyList = ref([])

// 监听抽屉打开，加载历史
watch(drawerVisible, (val) => {
  if (val) {
    loadHistory()
  }
})

// 加载历史
const loadHistory = async () => {
  if (!connStore.currentConnId) {
    historyList.value = []
    return
  }

  try {
    const res = await historyApi.getHistory({
      connId: connStore.currentConnId,
      pageSize: 200
    })
    // 后端返回 { code, success, data: { list, total, ... } }，拦截器返回的是 data 部分
    const data = res?.data ?? res
    historyList.value = data?.list || data || []
  } catch (error) {
    historyList.value = []
  }
}

// 格式化时间
const formatTime = (timestamp) => {
  if (!timestamp) return ''
  const date = new Date(timestamp)
  return date.toLocaleString('zh-CN')
}

// 截断SQL显示
const truncateSql = (sql) => {
  if (!sql) return ''
  const maxLength = 200
  if (sql.length <= maxLength) return sql
  return sql.substring(0, maxLength) + '...'
}

// 选择历史记录
const handleSelect = (item) => {
  editorStore.updateTabSql(editorStore.activeTabId, item.sql)
  drawerVisible.value = false
  ElMessage.success('已加载到编辑器')
}

// 清空历史
const handleClear = async () => {
  try {
    await ElMessageBox.confirm(
      '确定要清空执行历史吗？',
      '确认清空',
      { type: 'warning' }
    )
    await historyApi.clearHistory({
      connId: connStore.currentConnId
    })
    historyList.value = []
    ElMessage.success('清空成功')
  } catch (error) {
    if (error !== 'cancel') {
      ElMessage.error('清空失败')
    }
  }
}
</script>

<style scoped>
.history-drawer {
  height: 100%;
  display: flex;
  flex-direction: column;
}

.history-toolbar {
  padding-bottom: 12px;
  border-bottom: 1px solid #e4e7ed;
  margin-bottom: 12px;
}

.history-list {
  flex: 1;
  overflow: auto;
}

.history-item {
  padding: 12px;
  border-bottom: 1px solid #ebeef5;
  cursor: pointer;
  transition: background-color 0.2s;
}

.history-item:hover {
  background-color: #f5f7fa;
}

.history-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.history-time {
  font-size: 12px;
  color: #909399;
}

.history-sql {
  font-family: Consolas, Monaco, 'Courier New', monospace;
  font-size: 12px;
  color: #606266;
  background-color: #f5f7fa;
  padding: 8px;
  border-radius: 4px;
  margin: 0;
  white-space: pre-wrap;
  word-break: break-all;
  max-height: 100px;
  overflow: hidden;
}

.history-meta {
  margin-top: 8px;
  font-size: 12px;
  color: #909399;
  display: flex;
  gap: 12px;
}
</style>
