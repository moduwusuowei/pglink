<template>
  <el-dialog
    v-model="dialogVisible"
    title="数据库连接"
    width="600px"
    :close-on-click-modal="false"
  >
    <!-- 连接列表 -->
    <div v-if="!isEditing" class="connection-list">
      <el-table :data="connStore.connections" style="width: 100%">
        <el-table-column prop="name" label="名称" width="120" />
        <el-table-column label="地址" min-width="180">
          <template #default="{ row }">
            {{ row.host }}:{{ row.port }}/{{ row.database }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="150" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link @click="handleEdit(row)">
              编辑
            </el-button>
            <el-button type="danger" link @click="handleDelete(row)">
              删除
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="dialog-footer">
        <el-button type="primary" @click="handleAdd">
          <el-icon><Plus /></el-icon>
          添加连接
        </el-button>
      </div>
    </div>

    <!-- 连接表单 -->
    <el-form
      v-else
      ref="formRef"
      :model="form"
      :rules="rules"
      label-width="100px"
    >
      <el-form-item label="连接名称" prop="name">
        <el-input v-model="form.name" placeholder="输入连接名称" />
      </el-form-item>

      <el-form-item label="主机地址" prop="host">
        <el-input v-model="form.host" placeholder="例如: localhost" />
      </el-form-item>

      <el-form-item label="端口" prop="port">
        <el-input-number v-model="form.port" :min="1" :max="65535" />
      </el-form-item>

      <el-form-item label="数据库" prop="database">
        <el-input v-model="form.database" placeholder="数据库名称" />
      </el-form-item>

      <el-form-item label="用户名" prop="user">
        <el-input v-model="form.user" placeholder="用户名" />
      </el-form-item>

      <el-form-item label="密码" prop="password">
        <el-input
          v-model="form.password"
          type="password"
          placeholder="密码"
          show-password
        />
      </el-form-item>

      <el-form-item label="SSL模式" prop="sslMode">
        <el-select v-model="form.sslMode" placeholder="选择SSL模式">
          <el-option label="disable" value="disable" />
          <el-option label="require" value="require" />
          <el-option label="verify-ca" value="verify-ca" />
          <el-option label="verify-full" value="verify-full" />
        </el-select>
      </el-form-item>

      <el-form-item>
        <el-button @click="isEditing = false">返回</el-button>
        <el-button type="primary" plain @click="handleTest">
          测试连接
        </el-button>
        <el-button type="primary" @click="handleSave">
          保存
        </el-button>
      </el-form-item>
    </el-form>
  </el-dialog>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { Plus } from '@element-plus/icons-vue'
import { useConnectionStore } from '@/stores'
import { ElMessage, ElMessageBox } from 'element-plus'

const props = defineProps({
  modelValue: Boolean
})

const emit = defineEmits(['update:modelValue'])

const connStore = useConnectionStore()

// 弹窗显示状态
const dialogVisible = computed({
  get: () => props.modelValue,
  set: (val) => emit('update:modelValue', val)
})

// 是否处于编辑模式
const isEditing = ref(false)

// 表单引用
const formRef = ref(null)

// 表单数据
const form = ref({
  id: null,
  name: '',
  host: 'localhost',
  port: 5432,
  database: '',
  user: '',
  password: '',
  sslMode: 'disable'
})

// 表单验证规则
const rules = {
  name: [{ required: true, message: '请输入连接名称', trigger: 'blur' }],
  host: [{ required: true, message: '请输入主机地址', trigger: 'blur' }],
  port: [{ required: true, message: '请输入端口', trigger: 'blur' }],
  database: [{ required: true, message: '请输入数据库名称', trigger: 'blur' }],
  user: [{ required: true, message: '请输入用户名', trigger: 'blur' }]
}

// 监听弹窗打开，重置状态
watch(dialogVisible, (val) => {
  if (val) {
    isEditing.value = false
    resetForm()
  }
})

// 重置表单
const resetForm = () => {
  form.value = {
    id: null,
    name: '',
    host: 'localhost',
    port: 5432,
    database: '',
    user: '',
    password: '',
    sslMode: 'disable'
  }
}

// 添加新连接
const handleAdd = () => {
  resetForm()
  isEditing.value = true
}

// 编辑连接
const handleEdit = (row) => {
  form.value = { ...row }
  isEditing.value = true
}

// 删除连接
const handleDelete = async (row) => {
  try {
    await ElMessageBox.confirm(
      `确定要删除连接 "${row.name}" 吗？`,
      '确认删除',
      { type: 'warning' }
    )
    await connStore.deleteConnection(row.id)
    ElMessage.success('删除成功')
  } catch (error) {
    if (error !== 'cancel') {
      ElMessage.error('删除失败')
    }
  }
}

// 测试连接
const handleTest = async () => {
  try {
    await formRef.value.validate()
    await connStore.testConnection(form.value)
    ElMessage.success('连接测试成功')
  } catch (error) {
    ElMessage.error('连接测试失败')
  }
}

// 保存连接
const handleSave = async () => {
  try {
    await formRef.value.validate()

    let savedConnection
    if (form.value.id) {
      // 更新
      await connStore.updateConnection(form.value)
      savedConnection = form.value
      ElMessage.success('更新成功')
    } else {
      // 新增
      savedConnection = await connStore.addConnection(form.value)
      ElMessage.success('添加成功')
    }

    // 自动连接到新保存的连接
    if (savedConnection) {
      const connId = savedConnection.id || form.value.id
      try {
        await connStore.switchConnection(connId)
        ElMessage.success('连接成功')
      } catch (error) {
        ElMessage.warning('保存成功，但自动连接失败，请手动连接')
      }
    }

    isEditing.value = false
    emit('update:modelValue', false)
  } catch (error) {
    ElMessage.error('保存失败')
  }
}
</script>

<style scoped>
.connection-list {
  max-height: 400px;
  overflow: auto;
}

.dialog-footer {
  margin-top: 16px;
  text-align: right;
}
</style>
