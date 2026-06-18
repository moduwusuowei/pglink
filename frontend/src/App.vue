<template>
  <el-container class="app-container">
    <!-- 顶部导航栏 -->
    <el-header height="50px" class="app-header">
      <AppHeader />
    </el-header>

    <!-- 主内容区 -->
    <el-container class="main-container">
      <!-- 左侧数据库对象树 -->
      <el-aside
        :width="`${sidebarWidth}px`"
        class="tree-aside"
        :class="{ 'is-collapsed': isTreeCollapsed }"
      >
        <div class="tree-content-wrapper" v-show="!isTreeCollapsed">
          <DatabaseTree />
        </div>
        <div
          v-if="!isTreeCollapsed"
          class="resize-handle"
          @mousedown="startResize"
        ></div>
        <div
          class="collapse-btn"
          :class="{ 'is-collapsed': isTreeCollapsed }"
          @click="isTreeCollapsed = !isTreeCollapsed"
        >
          <el-icon>
            <component :is="isTreeCollapsed ? 'ArrowRight' : 'ArrowLeft'" />
          </el-icon>
        </div>
      </el-aside>

      <!-- 中间编辑器区域 -->
      <el-main class="editor-main">
        <div class="editor-wrapper">
          <SqlEditor />
        </div>
        <div class="result-wrapper">
          <ResultPanel />
        </div>
      </el-main>
    </el-container>
  </el-container>
</template>

<script setup>
import { ref, onMounted, onUnmounted, watch } from 'vue'
import AppHeader from './components/AppHeader.vue'
import DatabaseTree from './components/DatabaseTree.vue'
import SqlEditor from './components/SqlEditor.vue'
import ResultPanel from './components/ResultPanel.vue'
import { useConnectionStore, useSettingsStore } from './stores'

// 左侧树折叠状态
const isTreeCollapsed = ref(false)

// 左侧栏宽度（可拖拽调整）
const sidebarWidth = ref(280)
const isResizing = ref(false)
let startX = 0
let startWidth = 0

// 加载保存的侧边栏宽度与折叠状态
const loadSidebarState = () => {
  const savedWidth = localStorage.getItem('pglink_sidebar_width')
  if (savedWidth) {
    const width = parseInt(savedWidth, 10)
    if (width >= 200 && width <= 800) {
      sidebarWidth.value = width
    }
  }

  const savedCollapsed = localStorage.getItem('pglink_sidebar_collapsed')
  if (savedCollapsed !== null) {
    isTreeCollapsed.value = savedCollapsed === 'true'
  }
}

// 保存侧边栏宽度
const saveSidebarWidth = () => {
  localStorage.setItem('pglink_sidebar_width', String(sidebarWidth.value))
}

// 保存折叠状态
const saveCollapsedState = () => {
  localStorage.setItem('pglink_sidebar_collapsed', String(isTreeCollapsed.value))
}

// 开始拖拽调整宽度
const startResize = (e) => {
  isResizing.value = true
  startX = e.clientX
  startWidth = sidebarWidth.value
  document.body.style.cursor = 'col-resize'
  document.body.style.userSelect = 'none'
  document.addEventListener('mousemove', handleResize)
  document.addEventListener('mouseup', stopResize)
}

// 拖拽过程中调整宽度
const handleResize = (e) => {
  if (!isResizing.value) return
  const delta = e.clientX - startX
  const newWidth = Math.max(200, Math.min(800, startWidth + delta))
  sidebarWidth.value = newWidth
}

// 停止拖拽
const stopResize = () => {
  isResizing.value = false
  document.body.style.cursor = ''
  document.body.style.userSelect = ''
  document.removeEventListener('mousemove', handleResize)
  document.removeEventListener('mouseup', stopResize)
  saveSidebarWidth()
}

// Store
const connStore = useConnectionStore()
const settingsStore = useSettingsStore()

// 初始化加载
onMounted(() => {
  connStore.loadConnections()
  settingsStore.loadSettings()
  loadSidebarState()
})

// 监听折叠状态变化并持久化
watch(isTreeCollapsed, () => {
  saveCollapsedState()
})

onUnmounted(() => {
  document.removeEventListener('mousemove', handleResize)
  document.removeEventListener('mouseup', stopResize)
})
</script>

<style>
/* 全局样式重置 */
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

html, body {
  height: 100%;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto,
    'Helvetica Neue', Arial, sans-serif;
}

#app {
  height: 100%;
}

/* 应用容器 */
.app-container {
  height: 100vh;
  display: flex;
  flex-direction: column;
}

/* 顶部导航栏 */
.app-header {
  padding: 0;
  border-bottom: 1px solid #dcdfe6;
  background-color: #fff;
}

/* 主容器 */
.main-container {
  flex: 1;
  overflow: hidden;
  position: relative;
}

/* 左侧树区域 */
.tree-aside {
  position: relative;
  border-right: 1px solid #dcdfe6;
  background-color: #f5f7fa;
  transition: width 0.1s;
  display: flex;
  overflow: visible;
  flex-shrink: 0;
}

.tree-aside.is-collapsed {
  width: 20px !important;
}

.tree-content-wrapper {
  flex: 1;
  width: 100%;
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
}

/* 拖拽手柄 */
.resize-handle {
  position: absolute;
  right: 0;
  top: 0;
  bottom: 0;
  width: 5px;
  cursor: col-resize;
  background-color: transparent;
  z-index: 5;
  transition: background-color 0.2s;
}

.resize-handle:hover {
  background-color: #409eff;
}

.resize-handle:active {
  background-color: #337ecc;
}

/* 折叠按钮 - 放在侧边栏外侧，避免挡住 tree-content */
.collapse-btn {
  position: absolute;
  right: -16px;
  top: 50%;
  transform: translateY(-50%);
  width: 16px;
  height: 60px;
  background-color: #e4e7ed;
  border-radius: 0 4px 4px 0;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 0.2s;
  z-index: 10;
  box-shadow: 1px 0 3px rgba(0, 0, 0, 0.1);
}

.collapse-btn:hover {
  background-color: #c0c4cc;
}

.collapse-btn.is-collapsed {
  right: -16px;
  border-radius: 0 4px 4px 0;
}

/* 编辑器主区域 */
.editor-main {
  display: flex;
  flex-direction: column;
  padding: 0;
  overflow: hidden;
  background-color: #fff;
}

/* 编辑器包装器 */
.editor-wrapper {
  flex: 1;
  min-height: 200px;
  border-bottom: 1px solid #dcdfe6;
  overflow: hidden;
}

/* 结果面板包装器 */
.result-wrapper {
  flex: 1;
  min-height: 150px;
  overflow: hidden;
}

/* Element Plus 样式覆盖 */
.el-header {
  --el-header-padding: 0;
}

.el-aside {
  --el-aside-width: 280px;
}

.el-main {
  --el-main-padding: 0;
}
</style>
