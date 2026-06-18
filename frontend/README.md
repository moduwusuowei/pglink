# PgLink Frontend

PgLink 前端界面，基于 Vue 3 + Element Plus 构建的 Web 版 PostgreSQL 客户端。

## 技术栈

- **框架**: Vue 3 (Composition API)
- **UI 组件库**: Element Plus
- **状态管理**: Pinia
- **HTTP 请求**: Axios
- **代码编辑器**: CodeMirror 6
- **SQL 格式化**: sql-formatter
- **构建工具**: Vite 5

## 项目结构

```
frontend/
├── src/
│   ├── main.js              # 应用入口，注册 Element Plus / Pinia
│   ├── App.vue              # 根组件，三栏布局（侧边栏/编辑器/结果面板）
│   ├── api/                 # API 请求层
│   │   ├── index.js         # 统一导出
│   │   ├── db.js            # 连接管理 API
│   │   ├── sql.js           # SQL 执行 API
│   │   ├── metadata.js      # 元数据查询 API
│   │   ├── history.js       # 历史与收藏 API
│   │   ├── export.js        # 导出 API
│   │   ├── status.js        # 运维监控 API
│   │   └── settings.js      # 设置 API
│   ├── stores/              # Pinia 状态管理
│   │   ├── index.js         # 统一导出
│   │   ├── connection.js    # 连接状态管理
│   │   ├── editor.js        # 编辑器状态（多标签页/SQL/结果）
│   │   ├── settings.js      # 全局设置管理
│   │   └── metadata.js      # 元数据缓存管理
│   ├── components/          # 组件
│   │   ├── AppHeader.vue        # 顶部导航栏（连接选择/工具栏）
│   │   ├── ConnectionDialog.vue # 连接配置弹窗
│   │   ├── DatabaseTree.vue     # 左侧数据库对象树（Schema/表/视图/函数/序列等）
│   │   ├── SqlEditor.vue        # SQL 编辑器（多标签页/CodeMirror/语法高亮）
│   │   ├── ResultPanel.vue      # 结果面板（表格展示/分页/导出/全屏）
│   │   ├── HistoryDrawer.vue    # SQL 执行历史抽屉
│   │   ├── FavoriteDrawer.vue   # 收藏脚本抽屉
│   │   ├── SettingsDialog.vue   # 设置弹窗
│   │   ├── StatusPanel.vue      # 运维状态面板
│   │   ├── TableDetailDialog.vue    # 表详情弹窗
│   │   ├── ViewDetailDialog.vue     # 视图详情弹窗
│   │   ├── FunctionDetailDialog.vue # 函数详情弹窗
│   │   ├── SequenceDetailDialog.vue # 序列详情弹窗
│   │   ├── IndexDetailDialog.vue    # 索引详情弹窗
│   │   ├── TriggerDetailDialog.vue  # 触发器详情弹窗
│   │   ├── ForeignKeyDetailDialog.vue # 外键详情弹窗
│   │   ├── SequenceEditDialog.vue   # 序列编辑弹窗
│   │   ├── SequenceExecuteDialog.vue# 序列操作弹窗
│   │   └── AddFavoriteDialog.vue    # 添加收藏弹窗
│   ├── composables/
│   │   └── useCodeMirror.js # CodeMirror 编辑器封装
│   └── utils/
│       ├── constants.js     # 常量与配置
│       ├── request.js       # Axios 实例（请求/响应拦截器）
│       ├── format.js        # 数据格式化工具
│       └── export.js        # 前端导出工具
├── index.html
└── vite.config.js           # Vite 配置（代理/别名/构建）
```

## 快速开始

### 环境要求

- Node.js >= 18
- npm >= 9

### 安装与启动

```bash
cd frontend
npm install

# 开发模式（默认端口 5173，自动代理 /api 到后端 3000）
npm run dev

# 构建生产版本
npm run build

# 预览构建结果
npm run preview
```

## 功能特性

### 连接管理
- 多数据库连接配置与切换
- 连接测试
- 连接状态实时显示
- 上次连接自动恢复
- SSH 隧道连接支持

### SQL 编辑器
- 多标签页编辑（新建/关闭/重命名/复制）
- 标签页右键菜单（关闭其他/左侧/右侧）
- CodeMirror 6 编辑器（语法高亮/行号/括号匹配）
- SQL 关键字自动补全
- SQL 格式化
- 键盘快捷键（执行/格式化/切换标签页）
- 标签页状态持久化（sessionStorage）

### 数据库浏览器
- 懒加载树形结构（连接 → Schema → 表/视图/函数/序列）
- 对象类型图标区分
- 双击查看对象详情
- 右键菜单快捷操作
- 可拖拽调整宽度与折叠
- 一键复制对象名称

### 结果展示
- 数据表格展示
- 分页查询（支持自定义页大小）
- 执行耗时与行数统计
- 结果截断提示
- CSV/JSON/INSERT SQL 导出
- 全屏查看
- 多语句结果集切换

### 元数据查看
- 表详情（列信息/主键/索引/注释）
- 视图定义与列信息
- 函数详情（参数/返回类型/源码/DDL）
- 序列详情（当前值/步长/范围/缓存/DDL）
- 索引信息
- 触发器定义
- 外键约束
- 扩展列表
- 自定义类型

### 序列管理
- 创建序列
- 编辑序列参数
- 删除序列（含依赖检查）
- 获取下一个值（nextval）
- 设置当前值（setval）
- 查看当前会话值（currval）

### 运维监控
- 活跃会话列表与终止
- 锁信息查看
- 长事务监控
- 连接池状态
- 表分析（ANALYZE）
- 数据库信息概览

### 历史与收藏
- SQL 执行历史记录（按连接/关键字/状态筛选）
- 收藏常用 SQL 脚本
- 一键回填历史/收藏到编辑器

### 事务管理
- 开启/提交/回滚事务
- 事务内 SQL 执行
