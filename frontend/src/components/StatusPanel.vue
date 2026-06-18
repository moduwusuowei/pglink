<template>
  <div class="status-panel">
    <!-- 面板标题 -->
    <div class="panel-header">
      <span class="panel-title">运维监控</span>
      <el-button
        type="primary"
        link
        :icon="Refresh"
        :loading="loading"
        @click="refreshData"
      >
        刷新
      </el-button>
    </div>

    <!-- 标签页 -->
    <el-tabs v-model="activeTab" class="status-tabs">
      <!-- 会话 -->
      <el-tab-pane label="会话" name="sessions">
        <el-table
          :data="sessions"
          height="calc(100% - 40px)"
          size="small"
          border
        >
          <el-table-column prop="pid" label="PID" width="80" />
          <el-table-column prop="usename" label="用户" width="100" />
          <el-table-column prop="datname" label="数据库" width="120" />
          <el-table-column prop="state" label="状态" width="100">
            <template #default="{ row }">
              <el-tag :type="getStateType(row.state)" size="small">
                {{ row.state }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="query" label="当前查询" min-width="200" show-overflow-tooltip />
          <el-table-column label="操作" width="80" fixed="right">
            <template #default="{ row }">
              <el-button
                type="danger"
                link
                size="small"
                @click="handleTerminate(row.pid)"
              >
                终止
              </el-button>
            </template>
          </el-table-column>
        </el-table>
      </el-tab-pane>

      <!-- 锁 -->
      <el-tab-pane label="锁" name="locks">
        <el-table
          :data="locks"
          height="calc(100% - 40px)"
          size="small"
          border
        >
          <el-table-column prop="pid" label="PID" width="80" />
          <el-table-column prop="mode" label="锁模式" width="120" />
          <el-table-column prop="locktype" label="锁类型" width="120" />
          <el-table-column prop="relation" label="对象" min-width="150" />
          <el-table-column prop="granted" label="状态" width="80">
            <template #default="{ row }">
              <el-tag :type="row.granted ? 'success' : 'warning'" size="small">
                {{ row.granted ? '已授予' : '等待中' }}
              </el-tag>
            </template>
          </el-table-column>
        </el-table>
      </el-tab-pane>

      <!-- 长事务 -->
      <el-tab-pane label="长事务" name="longTransactions">
        <el-table
          :data="longTransactions"
          height="calc(100% - 40px)"
          size="small"
          border
        >
          <el-table-column prop="pid" label="PID" width="80" />
          <el-table-column prop="usename" label="用户" width="100" />
          <el-table-column prop="xact_start" label="事务开始时间" width="160" />
          <el-table-column prop="duration" label="持续时间(ms)" width="120" />
          <el-table-column prop="query" label="查询" min-width="200" show-overflow-tooltip />
        </el-table>
      </el-tab-pane>

      <!-- 连接池 -->
      <el-tab-pane label="连接池" name="pool">
        <div v-if="poolInfo" class="pool-info">
          <el-descriptions :column="2" border>
            <el-descriptions-item label="总连接数">
              {{ poolInfo.totalConnections }}
            </el-descriptions-item>
            <el-descriptions-item label="空闲连接">
              {{ poolInfo.idleConnections }}
            </el-descriptions-item>
            <el-descriptions-item label="活跃连接">
              {{ poolInfo.activeConnections }}
            </el-descriptions-item>
            <el-descriptions-item label="等待连接">
              {{ poolInfo.waitingConnections }}
            </el-descriptions-item>
          </el-descriptions>
        </div>
        <el-empty v-else description="暂无连接池信息" />
      </el-tab-pane>

      <!-- 数据库信息 -->
      <el-tab-pane label="数据库信息" name="databaseInfo">
        <div v-if="databaseInfo" class="database-info">
          <el-descriptions :column="1" border>
            <el-descriptions-item label="数据库版本">
              {{ databaseInfo.version }}
            </el-descriptions-item>
            <el-descriptions-item label="数据库大小">
              {{ databaseInfo.size }}
            </el-descriptions-item>
            <el-descriptions-item label="编码">
              {{ databaseInfo.encoding }}
            </el-descriptions-item>
            <el-descriptions-item label="时区">
              {{ databaseInfo.timezone }}
            </el-descriptions-item>
          </el-descriptions>
        </div>
        <el-empty v-else description="暂无数据库信息" />
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { Refresh } from '@element-plus/icons-vue'
import { statusApi } from '@/api'
import { useConnectionStore } from '@/stores'
import { ElMessage, ElMessageBox } from 'element-plus'

const connStore = useConnectionStore()

// 当前激活的标签页
const activeTab = ref('sessions')

// 加载状态
const loading = ref(false)

// 数据
const sessions = ref([])
const locks = ref([])
const longTransactions = ref([])
const poolInfo = ref(null)
const databaseInfo = ref(null)

// 获取状态标签类型
const getStateType = (state) => {
  const typeMap = {
    'active': 'success',
    'idle': 'info',
    'idle in transaction': 'warning',
    'idle in transaction (aborted)': 'danger'
  }
  return typeMap[state] || 'info'
}

// 刷新数据
const refreshData = async () => {
  if (!connStore.currentConnId) {
    ElMessage.warning('请先选择数据库连接')
    return
  }

  loading.value = true
  try {
    const connId = connStore.currentConnId

    switch (activeTab.value) {
      case 'sessions':
        const sessionsRes = await statusApi.getSessions(connId)
        sessions.value = sessionsRes.data || []
        break
      case 'locks':
        const locksRes = await statusApi.getLocks(connId)
        locks.value = locksRes.data || []
        break
      case 'longTransactions':
        const transRes = await statusApi.getLongTransactions(connId)
        longTransactions.value = transRes.data || []
        break
      case 'pool':
        const poolRes = await statusApi.getPoolInfo(connId)
        poolInfo.value = poolRes.data
        break
      case 'databaseInfo':
        const dbRes = await statusApi.getDatabaseInfo(connId)
        databaseInfo.value = dbRes.data
        break
    }
  } catch (error) {
    ElMessage.error('获取数据失败')
  } finally {
    loading.value = false
  }
}

// 终止会话
const handleTerminate = async (pid) => {
  try {
    await ElMessageBox.confirm(
      `确定要终止进程 ${pid} 吗？`,
      '确认终止',
      { type: 'warning' }
    )
    await statusApi.terminateSession(connStore.currentConnId, pid)
    ElMessage.success('终止成功')
    refreshData()
  } catch (error) {
    if (error !== 'cancel') {
      ElMessage.error('终止失败')
    }
  }
}

// 初始化
onMounted(() => {
  if (connStore.currentConnId) {
    refreshData()
  }
})
</script>

<style scoped>
.status-panel {
  height: 100%;
  display: flex;
  flex-direction: column;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid #e4e7ed;
}

.panel-title {
  font-size: 14px;
  font-weight: 600;
  color: #303133;
}

.status-tabs {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.status-tabs :deep(.el-tabs__content) {
  flex: 1;
  overflow: hidden;
}

.status-tabs :deep(.el-tab-pane) {
  height: 100%;
}

.pool-info,
.database-info {
  padding: 16px;
}
</style>
