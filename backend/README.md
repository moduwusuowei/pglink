# PgLink Backend

PgLink 后端服务，基于 Node.js + Express 构建，提供 PostgreSQL 数据库的 Web 管理能力。

## 技术栈

- **运行时**: Node.js 18+
- **框架**: Express 4
- **数据库驱动**: node-postgres (pg)
- **密码加密**: PBKDF2 + AES-256-GCM
- **SSH隧道**: tunnel-ssh
- **日志**: Winston
- **安全**: Helmet + express-rate-limit + CORS

## 项目结构

```
backend/
├── src/
│   ├── app.js                 # 入口文件，Express 应用初始化
│   ├── config/
│   │   └── index.js           # 路径与端口配置常量
│   ├── controllers/
│   │   ├── dbController.js    # 连接管理（增删改查/测试/连接/断开）
│   │   ├── sqlController.js   # SQL 执行、分页查询、事务管理
│   │   ├── metadataController.js # 元数据查询（Schema/表/视图/函数/序列/触发器/外键/扩展/类型）
│   │   ├── historyController.js  # SQL 历史记录与收藏脚本
│   │   ├── exportController.js   # CSV 导出
│   │   ├── statusController.js   # 运维监控（会话/锁/长事务/ANALYZE）
│   │   ├── settingsController.js # 全局设置
│   │   └── healthController.js   # 健康检查
│   ├── services/
│   │   ├── connectionPool.js  # 连接池管理（创建/销毁/缓存）
│   │   ├── configService.js   # 配置文件读写（密码自动加解密）
│   │   ├── sqlExecutor.js     # SQL 执行引擎（超时/行数限制/多语句拆分）
│   │   ├── sshTunnelService.js# SSH 隧道服务
│   │   ├── pgVersionHelper.js # PostgreSQL 版本兼容辅助（PG 10-17）
│   │   └── metadataService.js # 元数据查询辅助
│   ├── middlewares/
│   │   ├── auth.js            # Token 认证中间件（可选）
│   │   ├── errorHandler.js    # 全局错误处理
│   │   └── requestLogger.js   # 请求日志
│   └── utils/
│       ├── constants.js       # 错误码与默认配置常量
│       ├── crypto.js          # 加密工具（PBKDF2 + AES-256-GCM）
│       ├── logger.js          # Winston 日志工具
│       └── response.js        # 统一响应格式
├── logs/                      # 日志与导出文件目录
├── .env                       # 环境变量配置
├── .env.example               # 环境变量示例
└── pglink.config.json         # 持久化配置文件（连接/历史/收藏/设置）
```

## 快速开始

### 环境要求

- Node.js >= 18
- npm >= 9

### 安装与启动

```bash
cd backend
npm install

# 配置环境变量
cp .env.example .env
# 编辑 .env，设置加密密钥等

# 开发模式启动
npm run dev

# 生产模式启动
npm start
```

### 环境变量

| 变量名 | 说明 | 默认值 |
|--------|------|--------|
| `PGLINK_ENCRYPT_KEY` | 密码加密密钥（32字节hex） | 必填 |
| `PORT` | 服务端口 | 3000 |
| `NODE_ENV` | 运行环境 | development |
| `CORS_ORIGINS` | 允许的跨域源 | http://localhost:3001,http://localhost:5173 |

## API 概览

### 连接管理
| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/db/add` | 新增连接配置 |
| PUT | `/api/db/update` | 更新连接配置 |
| DELETE | `/api/db/delete` | 删除连接配置 |
| GET | `/api/db/list` | 获取连接列表 |
| POST | `/api/db/test` | 测试连接 |
| POST | `/api/db/connect` | 建立连接（创建连接池） |
| POST | `/api/db/disconnect` | 断开连接 |

### SQL 执行
| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/sql/run` | 执行 SQL（支持多语句） |
| POST | `/api/sql/page` | 分页执行 SQL |
| POST | `/api/sql/cancel` | 取消正在执行的查询 |
| POST | `/api/sql/transaction/begin` | 开启事务 |
| POST | `/api/sql/transaction/commit` | 提交事务 |
| POST | `/api/sql/transaction/rollback` | 回滚事务 |

### 元数据
| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/schema/list` | Schema 列表 |
| GET | `/api/table/list` | 表列表 |
| GET | `/api/table/meta` | 表详情（列/主键/索引） |
| GET | `/api/view/list` | 视图列表 |
| GET | `/api/view/meta` | 视图定义 |
| GET | `/api/function/list` | 函数列表 |
| GET | `/api/function/meta` | 函数详情 |
| GET | `/api/table/index` | 索引信息 |
| GET | `/api/sequence/list` | 序列列表 |
| GET | `/api/sequence/meta` | 序列详情 |
| POST | `/api/sequence/create` | 创建序列 |
| POST | `/api/sequence/drop` | 删除序列 |
| POST | `/api/sequence/alter` | 修改序列 |
| POST | `/api/sequence/execute` | 执行序列操作（nextval/setval/currval） |
| GET | `/api/table/trigger` | 触发器列表 |
| GET | `/api/table/foreign-key` | 外键列表 |
| GET | `/api/extension/list` | 扩展列表 |
| GET | `/api/type/list` | 自定义类型列表 |

### 历史与收藏
| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/sql/history` | 获取执行历史（支持分页/搜索） |
| DELETE | `/api/sql/history` | 清空历史 |
| POST | `/api/sql/favorite` | 添加收藏脚本 |
| PUT | `/api/sql/favorite` | 更新收藏脚本 |
| GET | `/api/sql/favorite` | 获取收藏列表 |
| DELETE | `/api/sql/favorite` | 删除收藏 |

### 运维监控
| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/status/session` | 活跃会话列表 |
| POST | `/api/status/session/terminate` | 终止会话 |
| GET | `/api/status/locks` | 锁信息 |
| GET | `/api/status/long-transactions` | 长事务列表 |
| GET | `/api/status/pool` | 连接池状态 |
| POST | `/api/status/analyze` | 执行 ANALYZE |
| GET | `/api/status/info` | 数据库信息 |
| GET | `/api/export/csv` | CSV 导出 |
| GET | `/api/settings` | 获取设置 |
| PUT | `/api/settings` | 更新设置 |

## 安全特性

- 密码使用 PBKDF2 + AES-256-GCM 加密存储
- 支持可选的 Token 认证
- Helmet 安全头防护
- 请求频率限制（15分钟1000次）
- CORS 白名单配置
- SSH 隧道支持
- SQL 注入防护（参数化查询）

## 版本兼容

支持 PostgreSQL 10.x ~ 17.x，关键兼容点：
- PG 10: 使用 `proisagg`/`proiswindow` 替代 `prokind`
- PG 11: `prokind` 列引入
- PG 12: `relhasoids` 移除、`attgenerated` 引入
- PG 13: `pg_sequence` 视图引入
- PG 14+: 基本兼容 PG 13
