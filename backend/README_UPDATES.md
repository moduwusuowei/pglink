# PgLink Backend 更新说明

## 已修复的问题

### 1. 配置路径修复
- 修复了 `DIST_DIR` 路径，从 `./dist` 改为 `./frontend/dist`
- 确保正确托管前端静态文件

### 2. 元数据查询修复
- 修复了 `metadataService.js` 中的 `pg_class_oid` 函数调用错误
- 使用正确的子查询方式获取表的 OID

### 3. 加密改进
- 重写了加密密钥派生逻辑，使用 PBKDF2 算法
- 新增迭代次数配置，提高安全性
- 正确使用盐值进行密钥派生

### 4. 新增 SSH 隧道支持
- 创建了 `sshTunnelService.js` 服务
- 集成了 `tunnel-ssh` 库
- 支持通过 SSH 跳板机连接数据库
- 在 `connectionPool.js` 中集成 SSH 支持
- 在 `dbController.js` 中支持 SSH 配置

### 5. 增强日志系统
- 新增 `winston` 日志库
- 创建 `utils/logger.js` 工具
- 配置日志文件输出到 `logs/` 目录
- 支持不同级别的日志（info, error 等）
- 替换所有 console 日志调用

### 6. 安全增强
- 新增 `helmet` 安全头中间件
- 新增 `express-rate-limit` 请求限流
- 配置 CORS 支持环境变量配置

### 7. 依赖更新
- 新增了缺失的依赖项：
  - `tunnel-ssh` - SSH 隧道支持
  - `winston` - 日志系统
  - `express-rate-limit` - 限流中间件
  - `helmet` - 安全头中间件

### 8. 环境变量配置
- 创建了 `.env.example` 示例文件
- 支持配置加密密钥、服务端口、CORS 等

## 安装和启动

### 1. 安装依赖
```bash
cd backend
npm install
```

### 2. 配置环境变量
```bash
# 复制示例文件
cp .env.example .env

# 编辑 .env 文件，特别是加密密钥
# 生成加密密钥的命令：
# node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 3. 启动服务
```bash
# 开发模式
npm run dev

# 生产模式
npm start
```

## API 变更

### 新增 SSH 配置字段
在 `/api/db/add` 和 `/api/db/update` 接口中新增字段：
- `useSSH` (boolean): 是否使用 SSH 隧道
- `sshConfig` (object): SSH 配置对象
  - `sshHost` (string): SSH 服务器地址
  - `sshPort` (number) SSH 服务器端口，默认 22
  - `sshUsername` (string) SSH 用户名
  - `sshPassword` (string) SSH 密码（可选）
  - `sshPrivateKey` (string) SSH 私钥（可选，base64 编码）
  - `sshPassphrase` (string) SSH 私钥密码（可选）

## 项目结构

新增和更新的文件：
```
backend/
├── src/
│   ├── services/
│   │   └── sshTunnelService.js   (新增)
│   ├── utils/
│   │   └── logger.js             (新增)
│   ├── config/
│   │   └── index.js              (更新)
│   ├── services/
│   │   └── connectionPool.js     (更新)
│   ├── services/
│   │   └── metadataService.js    (更新)
│   ├── controllers/
│   │   └── dbController.js       (更新)
│   ├── app.js                    (更新)
│   └── utils/
│       └── crypto.js             (更新)
├── package.json                  (更新)
├── .env.example                  (新增)
└── README_UPDATES.md             (本文档)
```
