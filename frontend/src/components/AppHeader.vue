<template>
  <div class="app-header-content">
    <!-- Logo -->
    <div class="logo">
      <el-icon class="logo-icon"><Link /></el-icon>
      <span class="logo-text">PgLink</span>
    </div>

    <!-- 连接选择器 -->
    <div class="connection-selector">
      <el-select
        v-model="selectedConnection"
        placeholder="选择数据库连接"
        clearable
        @change="handleConnectionChange"
      >
        <el-option
          v-for="conn in connStore.connections"
          :key="conn.id"
          :label="`${conn.name} (${conn.host}:${conn.port}/${conn.database})`"
          :value="conn.id"
        />
      </el-select>
    </div>

    <!-- 右上角：当前连接的 PG 版本 -->
    <div class="pg-version">
      <el-tooltip
        v-if="connStore.currentServerVersion"
        :content="connStore.currentServerVersion"
        placement="bottom"
        effect="light"
      >
        <el-tag
          type="success"
          effect="plain"
          round
          size="default"
          class="pg-version-tag"
        >
          <el-icon class="pg-version-icon"><Coin /></el-icon>
          <span>PG {{ connStore.currentMajorVersion }}</span>
        </el-tag>
      </el-tooltip>
      <el-tooltip
        v-else-if="connStore.hasActiveConnection"
        content="正在获取服务器版本..."
        placement="bottom"
        effect="light"
      >
        <el-tag
          type="info"
          effect="plain"
          round
          size="default"
          class="pg-version-tag"
        >
          <el-icon class="pg-version-icon is-loading"><Loading /></el-icon>
          <span>PG ...</span>
        </el-tag>
      </el-tooltip>
    </div>

    <!-- 工具栏 -->
    <div class="toolbar">
      <el-button-group>
        <el-button
          type="primary"
          :icon="Plus"
          @click="showConnectionDialog = true"
        >
          新建连接
        </el-button>
        <el-button
          :icon="Refresh"
          @click="handleRefresh"
        >
          刷新
        </el-button>
      </el-button-group>

      <el-divider direction="vertical" />

      <el-button-group>
        <el-button
          :icon="Clock"
          @click="showHistoryDrawer = true"
        >
          历史
        </el-button>
        <el-button
          :icon="Star"
          @click="showFavoriteDrawer = true"
        >
          收藏
        </el-button>
      </el-button-group>

      <el-divider direction="vertical" />

      <el-button
        :icon="Setting"
        @click="showSettingsDialog = true"
      >
        设置
      </el-button>
    </div>

    <!-- 弹窗和抽屉 -->
    <ConnectionDialog v-model="showConnectionDialog" />
    <HistoryDrawer v-model="showHistoryDrawer" />
    <FavoriteDrawer v-model="showFavoriteDrawer" />
    <SettingsDialog v-model="showSettingsDialog" />
  </div>
</template>

<script setup>
import { ref, watch } from 'vue'
import { Plus, Refresh, Clock, Star, Setting, Coin, Loading } from '@element-plus/icons-vue'
import { useConnectionStore } from '@/stores'
import ConnectionDialog from './ConnectionDialog.vue'
import HistoryDrawer from './HistoryDrawer.vue'
import FavoriteDrawer from './FavoriteDrawer.vue'
import SettingsDialog from './SettingsDialog.vue'

const connStore = useConnectionStore()

// 选中的连接
const selectedConnection = ref('')

// 弹窗显示状态
const showConnectionDialog = ref(false)
const showHistoryDrawer = ref(false)
const showFavoriteDrawer = ref(false)
const showSettingsDialog = ref(false)

// 监听当前连接变化
watch(() => connStore.currentConnId, (newVal) => {
  selectedConnection.value = newVal || ''
}, { immediate: true })

// 处理连接切换
const handleConnectionChange = async (id) => {
  if (id) {
    await connStore.switchConnection(id)
  } else {
    await connStore.disconnect()
  }
}

// 刷新连接列表
const handleRefresh = () => {
  connStore.loadConnections()
}
</script>

<style scoped>
.app-header-content {
  height: 100%;
  display: flex;
  align-items: center;
  padding: 0 16px;
  gap: 16px;
}

.logo {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.logo-icon {
  font-size: 24px;
  color: #409eff;
}

.logo-text {
  font-size: 18px;
  font-weight: 600;
  color: #303133;
}

.connection-selector {
  flex: 1;
  max-width: 400px;
}

.pg-version {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  margin-left: auto;
}

.pg-version-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-weight: 600;
  font-family: 'Courier New', 'Consolas', monospace;
  letter-spacing: 0.3px;
  padding: 2px 10px;
  cursor: default;
  user-select: none;
}

.pg-version-icon {
  font-size: 13px;
}

.pg-version-icon.is-loading {
  animation: pg-version-spin 1.2s linear infinite;
}

@keyframes pg-version-spin {
  from { transform: rotate(0deg); }
  to   { transform: rotate(360deg); }
}

.toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
</style>
