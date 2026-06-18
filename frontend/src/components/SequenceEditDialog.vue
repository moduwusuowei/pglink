<template>
  <el-dialog
    v-model="dialogVisible"
    :title="mode === 'create' ? '新建序列' : '编辑序列'"
    width="640px"
    :close-on-click-modal="false"
    destroy-on-close
    @open="handleOpen"
  >
    <el-form
      ref="formRef"
      :model="form"
      :rules="rules"
      label-width="100px"
      label-position="right"
    >
      <el-form-item label="Schema">
        <el-input v-model="form.schema" :disabled="mode === 'edit'" placeholder="例如：public" />
      </el-form-item>

      <el-form-item label="序列名" prop="sequenceName">
        <el-input
          v-model="form.sequenceName"
          :disabled="mode === 'edit'"
          placeholder="字母、数字、下划线，不能以数字开头"
          maxlength="63"
          show-word-limit
        />
      </el-form-item>

      <el-divider content-position="left">参数</el-divider>

      <el-form-item label="起始值" prop="start">
        <el-input-number
          v-model="form.start"
          :min="-9223372036854775808"
          :max="9223372036854775807"
          :step="1"
          controls-position="right"
          style="width: 100%"
        />
      </el-form-item>

      <el-form-item label="增量" prop="increment">
        <el-input-number
          v-model="form.increment"
          :step="1"
          :min="-9223372036854775808"
          :max="9223372036854775807"
          controls-position="right"
          style="width: 100%"
        />
        <div class="form-tip">支持负数（递减序列）</div>
      </el-form-item>

      <el-form-item label="最小值" prop="minValue">
        <el-input-number
          v-model="form.minValue"
          :step="1"
          :min="-9223372036854775808"
          :max="9223372036854775807"
          controls-position="right"
          style="width: 100%"
        />
      </el-form-item>

      <el-form-item label="最大值" prop="maxValue">
        <el-input-number
          v-model="form.maxValue"
          :step="1"
          :min="-9223372036854775808"
          :max="9223372036854775807"
          controls-position="right"
          style="width: 100%"
        />
      </el-form-item>

      <el-form-item label="缓存大小" prop="cache">
        <el-input-number
          v-model="form.cache"
          :min="1"
          :max="9223372036854775807"
          :step="1"
          controls-position="right"
          style="width: 100%"
        />
        <div class="form-tip">默认 1，表示每次预分配的序列值数量</div>
      </el-form-item>

      <el-form-item v-if="mode === 'edit'" label="重置起始" prop="restart">
        <el-input-number
          v-model="form.restart"
          :step="1"
          :min="-9223372036854775808"
          :max="9223372036854775807"
          controls-position="right"
          placeholder="留空表示不重置"
          style="width: 100%"
        />
        <div class="form-tip">填值后会执行 RESTART WITH 修改当前值</div>
      </el-form-item>

      <el-form-item label="循环" prop="cycle">
        <el-switch
          v-model="form.cycle"
          active-text="CYCLE（达到边界后循环）"
          inactive-text="NO CYCLE（达到边界后停止）"
          inline-prompt
        />
      </el-form-item>

      <el-form-item label="注释" prop="comment">
        <el-input
          v-model="form.comment"
          type="textarea"
          :rows="3"
          maxlength="500"
          show-word-limit
          placeholder="序列说明（可选）"
        />
      </el-form-item>

      <el-divider v-if="previewDDL" content-position="left">预览 DDL</el-divider>
      <el-form-item v-if="previewDDL" label-width="0">
        <pre class="ddl-preview">{{ previewDDL }}</pre>
      </el-form-item>
    </el-form>

    <template #footer>
      <el-button @click="dialogVisible = false">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="handleSubmit">
        {{ mode === 'create' ? '创建' : '保存' }}
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref, reactive, computed, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { metadataApi } from '@/api'

const props = defineProps({
  visible: { type: Boolean, default: false },
  connId: { type: String, default: '' },
  mode: { type: String, default: 'create' }, // 'create' | 'edit'
  schema: { type: String, default: 'public' },
  sequenceName: { type: String, default: '' },
  initialData: { type: Object, default: () => null }
})

const emit = defineEmits(['update:visible', 'success'])

const dialogVisible = computed({
  get: () => props.visible,
  set: (v) => emit('update:visible', v)
})

const formRef = ref(null)
const submitting = ref(false)

const form = reactive({
  schema: 'public',
  sequenceName: '',
  start: 1,
  increment: 1,
  minValue: 1,
  maxValue: 9223372036854775807,
  cache: 1,
  cycle: false,
  restart: null,
  comment: ''
})

const rules = {
  sequenceName: [
    { required: true, message: '请输入序列名', trigger: 'blur' },
    { pattern: /^[a-zA-Z_][a-zA-Z0-9_]{0,62}$/, message: '只能包含字母、数字、下划线，且不能以数字开头', trigger: 'blur' }
  ],
  start: [{ required: true, message: '请输入起始值', trigger: 'blur' }],
  increment: [
    { required: true, message: '请输入增量', trigger: 'blur' },
    {
      validator: (_, val, cb) => {
        if (val === 0) cb(new Error('增量不能为 0'))
        else cb()
      },
      trigger: 'blur'
    }
  ],
  minValue: [{ required: true, message: '请输入最小值', trigger: 'blur' }],
  maxValue: [
    { required: true, message: '请输入最大值', trigger: 'blur' },
    {
      validator: (_, val, cb) => {
        if (val < form.minValue) cb(new Error('最大值不能小于最小值'))
        else cb()
      },
      trigger: 'blur'
    }
  ],
  cache: [{ required: true, message: '请输入缓存大小', trigger: 'blur' }]
}

// 预览 DDL
const previewDDL = computed(() => {
  if (!form.sequenceName) return ''
  const parts = []
  parts.push(`CREATE SEQUENCE "${form.schema}"."${form.sequenceName}"`)
  if (form.increment) parts.push(`  INCREMENT BY ${form.increment}`)
  if (form.minValue !== null && form.minValue !== undefined) parts.push(`  MINVALUE ${form.minValue}`)
  if (form.maxValue !== null && form.maxValue !== undefined) parts.push(`  MAXVALUE ${form.maxValue}`)
  if (form.start !== null && form.start !== undefined) parts.push(`  START WITH ${form.start}`)
  if (form.cache) parts.push(`  CACHE ${form.cache}`)
  parts.push(form.cycle ? '  CYCLE;' : '  NO CYCLE;')
  if (form.comment) {
    parts.push('')
    parts.push(`COMMENT ON SEQUENCE "${form.schema}"."${form.sequenceName}" IS '${form.comment.replace(/'/g, "''")}';`)
  }
  return parts.join('\n')
})

// 打开时初始化
const handleOpen = () => {
  if (props.mode === 'edit' && props.initialData) {
    const d = props.initialData
    form.schema = props.schema || d.schema || 'public'
    form.sequenceName = props.sequenceName || d.name || ''
    form.start = d.startValue ? Number(d.startValue) : 1
    form.increment = d.increment ? Number(d.increment) : 1
    form.minValue = d.minValue ? Number(d.minValue) : 1
    form.maxValue = d.maxValue ? Number(d.maxValue) : 9223372036854775807
    form.cache = d.cacheSize ? Number(d.cacheSize) : 1
    form.cycle = !!d.cycle
    form.restart = null
    form.comment = d.comment || ''
  } else {
    form.schema = props.schema || 'public'
    form.sequenceName = ''
    form.start = 1
    form.increment = 1
    form.minValue = 1
    form.maxValue = 9223372036854775807
    form.cache = 1
    form.cycle = false
    form.restart = null
    form.comment = ''
  }
}

const handleSubmit = async () => {
  try {
    await formRef.value?.validate()
  } catch {
    return
  }
  if (!props.connId) {
    ElMessage.error('请先选择数据库连接')
    return
  }

  submitting.value = true
  try {
    if (props.mode === 'create') {
      const res = await metadataApi.createSequence({
        connId: props.connId,
        schema: form.schema,
        sequenceName: form.sequenceName,
        start: form.start,
        increment: form.increment,
        minValue: form.minValue,
        maxValue: form.maxValue,
        cache: form.cache,
        cycle: form.cycle,
        comment: form.comment
      })
      ElMessage.success(res.message || '序列创建成功')
    } else {
      const params = {
        connId: props.connId,
        schema: form.schema,
        sequenceName: form.sequenceName,
        increment: form.increment,
        minValue: form.minValue,
        maxValue: form.maxValue,
        cache: form.cache,
        cycle: form.cycle,
        comment: form.comment
      }
      if (form.restart !== null && form.restart !== undefined && String(form.restart) !== '') {
        params.restart = form.restart
      }
      const res = await metadataApi.alterSequence(params)
      ElMessage.success(res.message || '序列已更新')
    }
    emit('success', {
      schema: form.schema,
      sequenceName: form.sequenceName,
      mode: props.mode
    })
    dialogVisible.value = false
  } catch (err) {
    ElMessage.error((err.response?.data?.message) || err.message || '操作失败')
  } finally {
    submitting.value = false
  }
}

watch(() => props.visible, (v) => {
  if (v) {
    form.restart = null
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
.ddl-preview {
  background: #f5f7fa;
  border-radius: 4px;
  padding: 12px 16px;
  font-family: 'Courier New', monospace;
  font-size: 12px;
  line-height: 1.6;
  color: #303133;
  white-space: pre-wrap;
  word-break: break-all;
  max-height: 200px;
  overflow-y: auto;
  margin: 0;
  width: 100%;
}
:deep(.el-form-item__content) {
  flex-wrap: wrap;
}
</style>
