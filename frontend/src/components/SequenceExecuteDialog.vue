<template>
  <el-dialog
    v-model="dialogVisible"
    title="执行序列"
    width="520px"
    :close-on-click-modal="false"
    destroy-on-close
  >
    <el-form label-width="100px" label-position="right">
      <el-form-item label="Schema">
        <el-input :model-value="schema" disabled />
      </el-form-item>
      <el-form-item label="序列">
        <el-input :model-value="sequenceName" disabled />
      </el-form-item>

      <el-form-item label="操作">
        <el-radio-group v-model="action">
          <el-radio-button value="nextval">nextval</el-radio-button>
          <el-radio-button value="currval">currval</el-radio-button>
          <el-radio-button value="setval">setval</el-radio-button>
        </el-radio-group>
      </el-form-item>

      <el-form-item v-if="action === 'setval'" label="目标值" required>
        <el-input-number
          v-model="value"
          :min="-9223372036854775808"
          :max="9223372036854775807"
          :step="1"
          controls-position="right"
          style="width: 100%"
        />
      </el-form-item>

      <el-form-item v-if="action === 'setval'" label="是否已调用">
        <el-switch
          v-model="isCalled"
          active-text="is_called=true（下次 nextval 返回 value+1）"
          inactive-text="is_called=false（下次 nextval 返回 value）"
          inline-prompt
        />
        <div class="form-tip">
          PG 序列 setval(seq, value, is_called) 的第三个参数。<br />
          通常保持 is_called=true 与默认行为一致。
        </div>
      </el-form-item>

      <el-alert
        v-if="action === 'nextval'"
        type="warning"
        :closable="false"
        show-icon
      >
        <template #title>
          注意：nextval 会原子地推进序列并消耗一个值，不可撤销。
        </template>
      </el-alert>

      <el-alert
        v-if="action === 'currval'"
        type="info"
        :closable="false"
        show-icon
      >
        <template #title>
          currval 返回当前会话内该序列的最新值；如果本会话从未调用过 nextval，会返回错误。
        </template>
      </el-alert>
    </el-form>

    <div v-if="result" class="result-box">
      <el-divider content-position="left">执行结果</el-divider>
      <div class="result-row">
        <span class="label">操作：</span>
        <el-tag size="small">{{ result.action }}</el-tag>
      </div>
      <div class="result-row">
        <span class="label">返回值：</span>
        <span class="value">{{ result.value }}</span>
      </div>
      <div v-if="result.message" class="result-row">
        <span class="label">说明：</span>
        <span>{{ result.message }}</span>
      </div>
    </div>

    <template #footer>
      <el-button @click="dialogVisible = false">关闭</el-button>
      <el-button type="primary" :loading="submitting" :disabled="action === 'setval' && (value === null || value === undefined)" @click="handleSubmit">
        执行
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref, watch, computed } from 'vue'
import { ElMessage } from 'element-plus'
import { metadataApi } from '@/api'

const props = defineProps({
  visible: { type: Boolean, default: false },
  connId: { type: String, default: '' },
  schema: { type: String, default: 'public' },
  sequenceName: { type: String, default: '' }
})

const emit = defineEmits(['update:visible', 'executed'])

const dialogVisible = computed({
  get: () => props.visible,
  set: (v) => emit('update:visible', v)
})

const action = ref('nextval')
const value = ref(null)
const isCalled = ref(true)
const submitting = ref(false)
const result = ref(null)

const handleSubmit = async () => {
  if (!props.connId) {
    ElMessage.error('请先选择数据库连接')
    return
  }
  submitting.value = true
  result.value = null
  try {
    const params = {
      connId: props.connId,
      schema: props.schema,
      sequenceName: props.sequenceName,
      action: action.value
    }
    if (action.value === 'setval') {
      params.value = value.value
      params.isCalled = isCalled.value
    }
    const res = await metadataApi.executeSequence(params)
    result.value = res
    ElMessage.success(res.message || '执行成功')
    emit('executed', res)
  } catch (err) {
    ElMessage.error((err.response?.data?.message) || err.message || '执行失败')
  } finally {
    submitting.value = false
  }
}

watch(() => props.visible, (v) => {
  if (v) {
    action.value = 'nextval'
    value.value = null
    isCalled.value = true
    result.value = null
  }
})
</script>

<style scoped>
.form-tip {
  font-size: 12px;
  color: #909399;
  margin-top: 4px;
  line-height: 1.4;
}
.result-box {
  margin-top: 16px;
}
.result-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  font-size: 13px;
}
.result-row .label {
  color: #909399;
  min-width: 60px;
}
.result-row .value {
  font-family: 'Courier New', monospace;
  font-size: 15px;
  font-weight: 600;
  color: #409eff;
}
:deep(.el-form-item__content) {
  flex-wrap: wrap;
}
</style>
