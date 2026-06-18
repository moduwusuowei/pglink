<template>
  <div class="result-panel" ref="resultPanelRef">
    <!-- 结果标签页 -->
    <el-tabs v-model="activeResultTab" class="result-tabs">
      <el-tab-pane label="结果" name="result">
        <div class="result-content">
          <!-- 执行成功显示表格 -->
          <template v-if="result?.success">
            <div class="result-info">
              <el-tag type="success" effect="light">
                执行成功
              </el-tag>
              <span class="info-item">
                <el-icon><Timer /></el-icon>
                {{ formatDuration(result.duration) }}
              </span>
              <span class="info-item">
                <el-icon><List /></el-icon>
                共 {{ result.rowCount }} 行
                <template v-if="result.truncated">
                  <el-tag type="warning" size="small" effect="plain" style="margin-left: 8px;">
                    已截断
                  </el-tag>
                </template>
              </span>
              <span class="info-item">
                <el-icon><Histogram /></el-icon>
                {{ result.columns.length }} 列
              </span>
              <div class="info-actions">
                <el-dropdown
                  trigger="click"
                  @command="handleExport"
                  :disabled="!result.data || result.data.length === 0"
                >
                  <el-button
                    :icon="Download"
                    size="small"
                    link
                  >
                    导出
                    <el-icon class="el-icon--right"><ArrowDown /></el-icon>
                  </el-button>
                  <template #dropdown>
                    <el-dropdown-menu>
                      <el-dropdown-item command="csv">
                        <el-icon><Document /></el-icon>
                        导出为 CSV
                      </el-dropdown-item>
                      <el-dropdown-item command="json">
                        <el-icon><Document /></el-icon>
                        导出为 JSON
                      </el-dropdown-item>
                      <el-dropdown-item command="sql">
                        <el-icon><Document /></el-icon>
                        导出为 INSERT SQL
                      </el-dropdown-item>
                    </el-dropdown-menu>
                  </template>
                </el-dropdown>
                <el-button
                  :icon="FullScreen"
                  size="small"
                  link
                  @click="toggleFullscreen"
                >
                  {{ isFullscreen ? '退出全屏' : '全屏' }}
                </el-button>
              </div>
            </div>

            <!-- 分页表格 -->
            <div class="table-wrapper" :class="{ 'is-fullscreen': isFullscreen }">
              <!-- 浮动退出全屏按钮（仅在全屏时显示） -->
              <el-button
                v-if="isFullscreen"
                class="fullscreen-exit-btn"
                type="primary"
                :icon="FullScreen"
                size="default"
                @click="toggleFullscreen"
              >
                退出全屏 (ESC)
              </el-button>
              <el-table
                :data="pagedData"
                height="100%"
                border
                stripe
                size="small"
                v-loading="loading"
              >
                <el-table-column
                  type="index"
                  label="#"
                  :index="indexMethod"
                  width="60"
                  fixed="left"
                />
                <el-table-column
                  v-for="col in result.columns"
                  :key="col.name"
                  :prop="col.name"
                  :label="col.name"
                  :min-width="getColumnWidth(col)"
                  show-overflow-tooltip
                  resizable
                >
                  <template #default="{ row }">
                    <span :class="{ 'null-value': row[col.name] === null }">
                      {{ formatCellValue(row[col.name]) }}
                    </span>
                  </template>
                </el-table-column>
              </el-table>
            </div>
          </template>

          <!-- 执行失败显示错误 -->
          <template v-else-if="result?.error">
            <el-alert
              :title="'执行失败'"
              :description="result.error"
              type="error"
              show-icon
              :closable="false"
            />
          </template>

          <!-- 无结果 -->
          <el-empty
            v-else
            description="执行SQL查看结果"
            :image-size="80"
          />
        </div>
      </el-tab-pane>

      <el-tab-pane label="消息" name="message">
        <div class="message-content">
          <div v-if="result?.sql" class="sql-preview">
            <div class="sql-label">执行的SQL:</div>
            <pre class="sql-code">{{ result.sql }}</pre>
          </div>

          <!-- 多语句执行汇总 -->
          <div v-if="result?.results && result.results.length > 0" class="statements-list">
            <div class="sql-label">
              共 {{ result.results.length }} 条语句（耗时 {{ formatDuration(result.totalDuration || result.duration) }}）
            </div>
            <div
              v-for="(stmt, idx) in result.results"
              :key="idx"
              class="statement-item"
              :class="{ 'is-error': stmt.success === false }"
            >
              <div class="statement-header">
                <el-tag
                  :type="stmt.success === false ? 'danger' : 'success'"
                  size="small"
                >
                  #{{ idx + 1 }} {{ stmt.success === false ? '失败' : '成功' }}
                </el-tag>
                <span class="statement-meta">
                  {{ stmt.rowCount || 0 }} 行 · {{ formatDuration(stmt.duration) }}
                </span>
              </div>
              <pre class="sql-code sql-code-small">{{ stmt.sql }}</pre>
              <div v-if="stmt.success === false && stmt.error" class="statement-error">
                <el-alert
                  :title="stmt.error.message || stmt.error.msg || '执行失败'"
                  :description="stmt.error.hint || stmt.error.detail"
                  type="error"
                  show-icon
                  :closable="false"
                />
              </div>
            </div>
          </div>

          <el-empty
            v-else-if="!result?.sql"
            description="暂无消息"
            :image-size="80"
          />
        </div>
      </el-tab-pane>
    </el-tabs>

    <!-- 分页（仅在有数据时显示） -->
    <div v-if="result?.success && result.rowCount > 0" class="result-pagination">
      <el-pagination
        v-model:current-page="currentPage"
        v-model:page-size="pageSize"
        :total="result.rowCount"
        :page-sizes="[20, 50, 100, 200, 500, 1000]"
        layout="total, sizes, prev, pager, next, jumper"
        small
        background
        @size-change="handleSizeChange"
        @current-change="handlePageChange"
      />
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { Timer, List, Histogram, FullScreen, Download, ArrowDown, Document } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useEditorStore } from '@/stores'
import { formatDuration } from '@/utils/format.js'
import { exportToCSV, exportToJSON, exportToSQL, getTimestampSuffix } from '@/utils/export.js'

const editorStore = useEditorStore()

// 当前激活的结果标签页
const activeResultTab = ref('result')

// 分页
const currentPage = ref(1)
const pageSize = ref(50)
const loading = ref(false)
const isFullscreen = ref(false)

// 当前标签页的执行结果
const result = computed(() => editorStore.activeResult)

// 分页后的数据（前端分页）
const pagedData = computed(() => {
  if (!result.value?.data) return []
  const start = (currentPage.value - 1) * pageSize.value
  const end = start + pageSize.value
  return result.value.data.slice(start, end)
})

// 监听结果变化时重置分页
watch(() => result.value, (newResult) => {
  if (newResult?.success) {
    currentPage.value = 1
  }
}, { deep: true })

// 序号计算方法
const indexMethod = (index) => {
  return (currentPage.value - 1) * pageSize.value + index + 1
}

// 格式化单元格值
const formatCellValue = (value) => {
  if (value === null || value === undefined) {
    return 'NULL'
  }
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value)
    } catch {
      return String(value)
    }
  }
  if (typeof value === 'boolean') {
    return value ? 'true' : 'false'
  }
  return value
}

// 获取列宽度
const getColumnWidth = (col) => {
  // 根据数据类型设置默认宽度
  const typeMap = {
    'integer': 100,
    'bigint': 120,
    'smallint': 80,
    'numeric': 120,
    'real': 100,
    'double': 120,
    'boolean': 80,
    'date': 100,
    'timestamp': 160,
    'timestamptz': 180,
    'time': 100,
    'text': 200,
    'varchar': 200,
    'char': 100,
    'bytea': 150,
    'uuid': 280,
    'json': 200,
    'jsonb': 200
  }

  const baseWidth = typeMap[col.type?.toLowerCase()] || 150
  // 根据列名长度调整
  const nameWidth = Math.max(col.name.length * 12, 80)
  return Math.max(baseWidth, nameWidth)
}

// 切换全屏
const toggleFullscreen = () => {
  isFullscreen.value = !isFullscreen.value
}

// 键盘事件处理：ESC 退出全屏
const handleKeydown = (e) => {
  if (e.key === 'Escape' && isFullscreen.value) {
    isFullscreen.value = false
  }
}

// 组件挂载时监听 ESC 键
onMounted(() => {
  document.addEventListener('keydown', handleKeydown)
})

// 组件卸载时移除监听
onBeforeUnmount(() => {
  document.removeEventListener('keydown', handleKeydown)
  // 兜底：组件销毁时确保退出全屏
  isFullscreen.value = false
})

// 处理分页大小变化
const handleSizeChange = (size) => {
  pageSize.value = size
  currentPage.value = 1
}

// 处理页码变化
const handlePageChange = (page) => {
  currentPage.value = page
}

// 处理导出
const handleExport = async (format) => {
  if (!result.value?.data || result.value.data.length === 0) {
    ElMessage.warning('当前结果无数据可导出')
    return
  }

  const baseName = (editorStore.activeTab?.name || 'query_result').replace(/[\\/:*?"<>|]/g, '_')
  const fileName = `${baseName}_${getTimestampSuffix()}`

  // 数据量大时提示确认
  if (result.value.data.length > 5000) {
    try {
      await ElMessageBox.confirm(
        `即将导出 ${result.value.data.length} 行数据，是否继续？`,
        '导出确认',
        {
          type: 'info',
          confirmButtonText: '确定导出',
          cancelButtonText: '取消'
        }
      )
    } catch {
      return
    }
  }

  try {
    if (format === 'csv') {
      exportToCSV(result.value.data, result.value.columns, `${fileName}.csv`)
      ElMessage.success(`已导出 ${result.value.data.length} 行到 CSV`)
    } else if (format === 'json') {
      exportToJSON(result.value.data, result.value.columns, `${fileName}.json`)
      ElMessage.success(`已导出 ${result.value.data.length} 行到 JSON`)
    } else if (format === 'sql') {
      const tableName = editorStore.activeTab?.name || 'exported_table'
      exportToSQL(result.value.data, result.value.columns, `${fileName}.sql`, tableName)
      ElMessage.success(`已导出 ${result.value.data.length} 行到 SQL`)
    }
  } catch (err) {
    console.error('导出失败:', err)
    ElMessage.error('导出失败: ' + (err.message || '未知错误'))
  }
}
</script>

<style scoped>
.result-panel {
  height: 100%;
  display: flex;
  flex-direction: column;
  padding-left: 8px; /* 添加左侧边距 */
  overflow: hidden;
}

.result-tabs {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.result-tabs :deep(.el-tabs__header) {
  padding-left: 8px; /* Tab 头部也添加左边距 */
}

.result-tabs :deep(.el-tabs__content) {
  flex: 1;
  overflow: hidden;
}

.result-tabs :deep(.el-tab-pane) {
  height: 100%;
}

.result-content {
  height: 100%;
  padding: 8px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.result-info {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 8px;
  padding: 4px 0;
  flex-shrink: 0;
}

.info-item {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  color: #606266;
}

.info-actions {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 8px;
}

.table-wrapper {
  flex: 1;
  min-height: 0;
  overflow: hidden;
  border-radius: 4px;
  border: 1px solid #e4e7ed;
  position: relative;
}

.table-wrapper :deep(.el-table) {
  height: 100% !important;
}

.table-wrapper :deep(.el-table__body-wrapper) {
  overflow: auto;
}

/* 表头背景色调整为灰色 */
.table-wrapper :deep(.el-table th.el-table__cell) {
  background-color: #f5f7fa !important;
  color: #303133;
  font-weight: 600;
  border-bottom: 1px solid #dcdfe6;
}

.table-wrapper :deep(.el-table thead) {
  background-color: #f5f7fa;
}

.table-wrapper :deep(.el-table tr) {
  background-color: #ffffff;
}

/* 浮动退出全屏按钮 */
.fullscreen-exit-btn {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 10;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.15);
}

/* 全屏模式 */
.table-wrapper.is-fullscreen {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 9999;
  background-color: white;
  border: none;
  border-radius: 0;
  margin: 0;
  padding: 8px;
}

/* NULL 值样式 */
:deep(.null-value) {
  color: #c0c4cc;
  font-style: italic;
}

.message-content {
  height: 100%;
  padding: 16px;
  overflow: auto;
}

.sql-preview {
  background-color: #f5f7fa;
  border-radius: 4px;
  padding: 12px;
}

.sql-label {
  font-size: 13px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 8px;
}

.sql-code {
  font-family: Consolas, Monaco, 'Courier New', monospace;
  font-size: 13px;
  color: #606266;
  white-space: pre-wrap;
  word-break: break-all;
  margin: 0;
}

.result-pagination {
  padding: 8px 16px;
  border-top: 1px solid #e4e7ed;
  display: flex;
  justify-content: flex-end;
  flex-shrink: 0;
  background-color: #fff;
}

.statements-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 8px;
}

.statement-item {
  border: 1px solid #e4e7ed;
  border-radius: 4px;
  padding: 10px 12px;
  background: #fafbfc;
}

.statement-item.is-error {
  border-color: #fbc4c4;
  background: #fff5f5;
}

.statement-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 6px;
}

.statement-meta {
  font-size: 12px;
  color: #909399;
}

.sql-code-small {
  font-size: 12px !important;
  max-height: 120px;
  overflow: auto;
  background: #fff !important;
  border: 1px solid #ebeef5;
}

.statement-error {
  margin-top: 6px;
}
</style>
