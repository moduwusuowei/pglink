<template>
  <el-dialog
    v-model="visible"
    title="添加到收藏"
    width="600px"
    :close-on-click-modal="false"
    destroy-on-close
    class="add-favorite-dialog"
  >
    <el-form
      ref="formRef"
      :model="formData"
      :rules="formRules"
      label-width="80px"
      class="favorite-form"
    >
      <!-- 名称输入 -->
      <el-form-item label="名称" prop="name">
        <el-input
          v-model="formData.name"
          placeholder="请输入收藏名称，方便后续查找"
          maxlength="100"
          show-word-limit
          clearable
        />
      </el-form-item>

      <!-- 分类选择 -->
      <el-form-item label="分类" prop="category">
        <el-select
          v-model="formData.category"
          placeholder="选择或输入分类"
          filterable
          allow-create
          clearable
          class="category-select"
        >
          <el-option
            v-for="cat in categories"
            :key="cat"
            :label="cat"
            :value="cat"
          />
        </el-select>
      </el-form-item>

      <!-- SQL 内容 -->
      <el-form-item label="SQL" prop="sql">
        <el-input
          v-model="formData.sql"
          type="textarea"
          :rows="10"
          placeholder="请输入 SQL 语句"
          resize="vertical"
          class="sql-textarea"
        />
      </el-form-item>

      <!-- 描述 -->
      <el-form-item label="描述" prop="description">
        <el-input
          v-model="formData.description"
          type="textarea"
          :rows="3"
          placeholder="可选：添加描述信息，帮助理解这条 SQL 的用途"
          maxlength="500"
          show-word-limit
          resize="vertical"
        />
      </el-form-item>
    </el-form>

    <template #footer>
      <div class="dialog-footer">
        <el-button @click="visible = false">取消</el-button>
        <el-button type="primary" @click="submitForm" :loading="submitting">
          <el-icon><Star /></el-icon> 确定收藏
        </el-button>
      </div>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { Star } from '@element-plus/icons-vue'
import { historyApi } from '@/api'

// Props
const props = defineProps({
  visible: {
    type: Boolean,
    default: false
  },
  sql: {
    type: String,
    default: ''
  }
})

// Emits
const emit = defineEmits(['update:visible', 'success'])

// 响应式数据
const formRef = ref(null)
const submitting = ref(false)
const categories = ref([])

// 表单数据
const formData = ref({
  name: '',
  sql: '',
  category: '',
  description: ''
})

// 表单验证规则
const formRules = {
  name: [
    { required: true, message: '请输入收藏名称', trigger: 'blur' },
    { min: 1, max: 100, message: '名称长度在 1 到 100 个字符之间', trigger: 'blur' }
  ],
  sql: [
    { required: true, message: '请输入 SQL 语句', trigger: 'blur' },
    { min: 1, message: 'SQL 语句不能为空', trigger: 'blur' }
  ]
}

// 计算属性：弹窗可见性
const visible = computed({
  get: () => props.visible,
  set: (val) => emit('update:visible', val)
})

/**
 * 加载分类列表
 */
async function loadCategories() {
  try {
    const res = await historyApi.getFavoriteCategories()
    categories.value = res.categories || []
  } catch (error) {
    console.error('加载分类失败:', error)
  }
}

/**
 * 提交表单
 */
async function submitForm() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return

  submitting.value = true
  try {
    await historyApi.addFavorite({
      name: formData.value.name,
      sql: formData.value.sql,
      category: formData.value.category || undefined,
      description: formData.value.description || undefined
    })

    ElMessage.success('收藏成功')
    emit('success')
    visible.value = false

    // 重置表单
    resetForm()
  } catch (error) {
    ElMessage.error(error.message || '收藏失败')
  } finally {
    submitting.value = false
  }
}

/**
 * 重置表单
 */
function resetForm() {
  formData.value = {
    name: '',
    sql: '',
    category: '',
    description: ''
  }
  formRef.value?.resetFields()
}

// 监听弹窗打开，加载分类并填充 SQL
watch(
  () => props.visible,
  (isOpen) => {
    if (isOpen) {
      loadCategories()
      // 填充传入的 SQL
      formData.value.sql = props.sql || ''
    }
  }
)

// 监听 SQL prop 变化
watch(
  () => props.sql,
  (newSql) => {
    if (visible.value) {
      formData.value.sql = newSql || ''
    }
  }
)

// 组件挂载时加载分类
onMounted(() => {
  loadCategories()
})
</script>

<style scoped>
.add-favorite-dialog :deep(.el-dialog__body) {
  padding: 20px;
}

.favorite-form {
  max-height: 60vh;
  overflow-y: auto;
}

.category-select {
  width: 100%;
}

.sql-textarea :deep(textarea) {
  font-family: monospace;
  font-size: 13px;
  line-height: 1.5;
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

/* 滚动条样式 */
.favorite-form::-webkit-scrollbar {
  width: 6px;
}

.favorite-form::-webkit-scrollbar-thumb {
  background-color: var(--el-border-color);
  border-radius: 3px;
}

.favorite-form::-webkit-scrollbar-thumb:hover {
  background-color: var(--el-text-color-disabled);
}
</style>
