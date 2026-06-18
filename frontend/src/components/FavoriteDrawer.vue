<template>
  <el-drawer
    v-model="drawerVisible"
    title="SQL收藏"
    size="500px"
    :close-on-click-modal="true"
  >
    <div class="favorite-drawer">
      <!-- 收藏列表 -->
      <div v-if="favoriteList.length > 0" class="favorite-list">
        <div
          v-for="item in favoriteList"
          :key="item.id"
          class="favorite-item"
        >
          <div class="favorite-header">
            <span class="favorite-name">{{ item.name }}</span>
            <div class="favorite-actions">
              <el-button
                type="primary"
                link
                :icon="DocumentCopy"
                @click="handleCopy(item)"
              >
                复制
              </el-button>
              <el-button
                type="primary"
                link
                :icon="Edit"
                @click="handleEdit(item)"
              >
                编辑
              </el-button>
              <el-button
                type="danger"
                link
                :icon="Delete"
                @click="handleDelete(item)"
              >
                删除
              </el-button>
            </div>
          </div>
          <div class="favorite-description" v-if="item.description">
            {{ item.description }}
          </div>
          <pre class="favorite-sql">{{ truncateSql(item.sql) }}</pre>
          <div class="favorite-footer">
            <el-button
              type="primary"
              size="small"
              @click="handleLoad(item)"
            >
              加载到编辑器
            </el-button>
          </div>
        </div>
      </div>

      <el-empty
        v-else
        description="暂无收藏SQL"
        :image-size="100"
      />
    </div>

    <!-- 编辑弹窗 -->
    <el-dialog
      v-model="editDialogVisible"
      title="编辑收藏"
      width="500px"
    >
      <el-form :model="editForm" label-width="80px">
        <el-form-item label="名称">
          <el-input v-model="editForm.name" />
        </el-form-item>
        <el-form-item label="描述">
          <el-input
            v-model="editForm.description"
            type="textarea"
            rows="2"
          />
        </el-form-item>
        <el-form-item label="SQL">
          <el-input
            v-model="editForm.sql"
            type="textarea"
            rows="6"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="confirmEdit">保存</el-button>
      </template>
    </el-dialog>
  </el-drawer>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { DocumentCopy, Edit, Delete } from '@element-plus/icons-vue'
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

// 收藏列表
const favoriteList = ref([])

// 编辑弹窗
const editDialogVisible = ref(false)
const editForm = ref({
  id: null,
  name: '',
  description: '',
  sql: ''
})

// 监听抽屉打开，加载收藏
watch(drawerVisible, (val) => {
  if (val) {
    loadFavorites()
  }
})

// 加载收藏
const loadFavorites = async () => {
  try {
    const res = await historyApi.getFavorites({
      connId: connStore.currentConnId
    })
    favoriteList.value = res.data || []
  } catch (error) {
    favoriteList.value = []
  }
}

// 截断SQL显示
const truncateSql = (sql) => {
  if (!sql) return ''
  const maxLength = 200
  if (sql.length <= maxLength) return sql
  return sql.substring(0, maxLength) + '...'
}

// 复制SQL
const handleCopy = (item) => {
  navigator.clipboard.writeText(item.sql)
  ElMessage.success('已复制到剪贴板')
}

// 加载到编辑器（始终新开一个 tab，tab 名=收藏名，不影响其他 tab）
const handleLoad = (item) => {
  const tabName = (item.name || '未命名').trim() || '未命名'
  editorStore.addTab({ name: tabName, sql: item.sql || '' })
  drawerVisible.value = false
  ElMessage.success(`已加载：${tabName}`)
}

// 编辑收藏
const handleEdit = (item) => {
  editForm.value = { ...item }
  editDialogVisible.value = true
}

// 确认编辑
const confirmEdit = async () => {
  try {
    await historyApi.updateFavorite({
      id: editForm.value.id,
      name: editForm.value.name,
      description: editForm.value.description,
      sql: editForm.value.sql
    })
    ElMessage.success('更新成功')
    editDialogVisible.value = false
    loadFavorites()
  } catch (error) {
    ElMessage.error('更新失败')
  }
}

// 删除收藏
const handleDelete = async (item) => {
  try {
    await ElMessageBox.confirm(
      `确定要删除收藏 "${item.name}" 吗？`,
      '确认删除',
      { type: 'warning' }
    )
    await historyApi.deleteFavorite(item.id)
    ElMessage.success('删除成功')
    loadFavorites()
  } catch (error) {
    if (error !== 'cancel') {
      ElMessage.error('删除失败')
    }
  }
}
</script>

<style scoped>
.favorite-drawer {
  height: 100%;
  overflow: auto;
}

.favorite-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.favorite-item {
  padding: 12px;
  border: 1px solid #e4e7ed;
  border-radius: 4px;
  background-color: #fafafa;
}

.favorite-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.favorite-name {
  font-size: 14px;
  font-weight: 600;
  color: #303133;
}

.favorite-actions {
  display: flex;
  gap: 8px;
}

.favorite-description {
  font-size: 12px;
  color: #606266;
  margin-bottom: 8px;
}

.favorite-sql {
  font-family: Consolas, Monaco, 'Courier New', monospace;
  font-size: 12px;
  color: #606266;
  background-color: #f5f7fa;
  padding: 8px;
  border-radius: 4px;
  margin: 0 0 12px 0;
  white-space: pre-wrap;
  word-break: break-all;
  max-height: 120px;
  overflow: hidden;
}

.favorite-footer {
  display: flex;
  justify-content: flex-end;
}
</style>
