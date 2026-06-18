<template>
  <el-dialog
    v-model="dialogVisible"
    title="系统设置"
    width="600px"
    :close-on-click-modal="false"
  >
    <el-form
      ref="formRef"
      :model="form"
      label-width="150px"
    >
      <el-divider content-position="left">查询设置</el-divider>

      <el-form-item label="默认最大行数">
        <el-input-number
          v-model="form.defaultMaxRows"
          :min="100"
          :max="10000"
          :step="100"
        />
        <span class="form-hint">单次查询最大返回行数</span>
      </el-form-item>

      <el-form-item label="默认分页大小">
        <el-input-number
          v-model="form.defaultPageSize"
          :min="10"
          :max="500"
          :step="10"
        />
        <span class="form-hint">分页查询时每页显示行数</span>
      </el-form-item>

      <el-divider content-position="left">历史记录</el-divider>

      <el-form-item label="历史记录最大数">
        <el-input-number
          v-model="form.historyMaxCount"
          :min="100"
          :max="2000"
          :step="100"
        />
        <span class="form-hint">保留的SQL历史记录数量</span>
      </el-form-item>

      <el-divider content-position="left">导出设置</el-divider>

      <el-form-item label="CSV分隔符">
        <el-select v-model="form.csvDelimiter" style="width: 120px">
          <el-option label="," value="," />
          <el-option label=";" value=";" />
          <el-option label="\t" value="\t" />
          <el-option label="|" value="|" />
        </el-select>
      </el-form-item>

      <el-form-item label="长文本阈值">
        <el-input-number
          v-model="form.longTextThreshold"
          :min="100"
          :max="1000"
          :step="50"
        />
        <span class="form-hint">超过此长度的文本将被截断显示</span>
      </el-form-item>

      <el-divider content-position="left">运维监控</el-divider>

      <el-form-item label="长事务阈值(ms)">
        <el-input-number
          v-model="form.longTransactionThreshold"
          :min="1000"
          :max="300000"
          :step="1000"
        />
        <span class="form-hint">超过此时长的事务被视为长事务</span>
      </el-form-item>
    </el-form>

    <template #footer>
      <el-button @click="dialogVisible = false">取消</el-button>
      <el-button type="primary" @click="handleSave">
        保存
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { useSettingsStore } from '@/stores'
import { ElMessage } from 'element-plus'

const props = defineProps({
  modelValue: Boolean
})

const emit = defineEmits(['update:modelValue'])

const settingsStore = useSettingsStore()

// 弹窗显示状态
const dialogVisible = computed({
  get: () => props.modelValue,
  set: (val) => emit('update:modelValue', val)
})

// 表单引用
const formRef = ref(null)

// 表单数据
const form = ref({
  defaultMaxRows: 1000,
  defaultPageSize: 50,
  historyMaxCount: 500,
  csvDelimiter: ',',
  longTextThreshold: 200,
  longTransactionThreshold: 60000
})

// 监听弹窗打开，加载当前设置
watch(dialogVisible, (val) => {
  if (val) {
    form.value = {
      defaultMaxRows: settingsStore.settings.defaultMaxRows,
      defaultPageSize: settingsStore.settings.defaultPageSize,
      historyMaxCount: settingsStore.settings.historyMaxCount,
      csvDelimiter: settingsStore.settings.csvDelimiter,
      longTextThreshold: settingsStore.settings.longTextThreshold,
      longTransactionThreshold: settingsStore.settings.longTransactionThreshold
    }
  }
})

// 保存设置
const handleSave = async () => {
  try {
    await settingsStore.saveSettings({
      defaultMaxRows: form.value.defaultMaxRows,
      defaultPageSize: form.value.defaultPageSize,
      historyMaxCount: form.value.historyMaxCount,
      csvDelimiter: form.value.csvDelimiter,
      longTextThreshold: form.value.longTextThreshold,
      longTransactionThreshold: form.value.longTransactionThreshold
    })
    ElMessage.success('保存成功')
    dialogVisible.value = false
  } catch (error) {
    ElMessage.error('保存失败')
  }
}
</script>

<style scoped>
.form-hint {
  margin-left: 12px;
  font-size: 12px;
  color: #909399;
}
</style>
