/**
 * 路由注册中心
 * 导入所有控制器并注册路由
 * API 路径与 PRD v2.1 保持一致
 */
import { Router } from 'express';

// 导入控制器
import * as dbController from '../controllers/dbController.js';
import * as sqlController from '../controllers/sqlController.js';
import * as metadataController from '../controllers/metadataController.js';
import * as historyController from '../controllers/historyController.js';
import * as exportController from '../controllers/exportController.js';
import * as statusController from '../controllers/statusController.js';
import * as settingsController from '../controllers/settingsController.js';
import * as healthController from '../controllers/healthController.js';

const router = Router();

// ==================== 连接管理 ====================
router.post('/api/db/add', dbController.addConnection);
router.put('/api/db/update', dbController.updateConnection);
router.delete('/api/db/delete', dbController.deleteConnection);
router.get('/api/db/list', dbController.listConnections);
router.post('/api/db/test', dbController.testConnection);
router.post('/api/db/connect', dbController.connect);
router.post('/api/db/disconnect', dbController.disconnect);

// ==================== SQL 执行与事务 ====================
router.post('/api/sql/run', sqlController.runSql);
router.post('/api/sql/page', sqlController.runPagedSql);
router.post('/api/sql/cancel', sqlController.cancelQuery);
router.post('/api/sql/transaction/begin', sqlController.beginTransaction);
router.post('/api/sql/transaction/commit', sqlController.commitTransaction);
router.post('/api/sql/transaction/rollback', sqlController.rollbackTransaction);

// ==================== 元数据查询 ====================
router.get('/api/schema/list', metadataController.listSchemas);
router.get('/api/table/list', metadataController.listTables);
router.get('/api/table/meta', metadataController.getTableMeta);
router.get('/api/view/list', metadataController.listViews);
router.get('/api/view/meta', metadataController.getViewMeta);
router.get('/api/function/list', metadataController.listFunctions);
router.get('/api/function/meta', metadataController.getFunctionMeta);
router.get('/api/table/index', metadataController.listIndexes);
router.get('/api/sequence/list', metadataController.listSequences);
router.get('/api/sequence/meta', metadataController.getSequenceMeta);
router.post('/api/sequence/create', metadataController.createSequence);
router.post('/api/sequence/drop', metadataController.dropSequence);
router.post('/api/sequence/alter', metadataController.alterSequence);
router.post('/api/sequence/execute', metadataController.executeSequence);
router.get('/api/table/trigger', metadataController.listTriggers);
router.get('/api/table/foreign-key', metadataController.listForeignKeys);
router.get('/api/extension/list', metadataController.listExtensions);
router.get('/api/type/list', metadataController.listCustomTypes);

// ==================== SQL 历史与收藏 ====================
router.get('/api/sql/history', historyController.getHistory);
router.delete('/api/sql/history', historyController.clearHistory);
router.post('/api/sql/favorite', historyController.addFavorite);
router.put('/api/sql/favorite', historyController.updateFavorite);
router.get('/api/sql/favorite', historyController.getFavorites);
router.delete('/api/sql/favorite', historyController.deleteFavorite);

// ==================== 结果集导出 ====================
router.post('/api/export/csv', exportController.exportCsv);
router.get('/api/export/download', exportController.downloadFile);

// ==================== 运维监控 ====================
router.get('/api/status/session', statusController.getSessions);
router.post('/api/status/session/terminate', statusController.terminateSession);
router.get('/api/status/locks', statusController.getLocks);
router.get('/api/status/long-transactions', statusController.getLongTransactions);
router.get('/api/status/pool', statusController.getPoolInfo);
router.post('/api/status/analyze', statusController.analyzeTable);
router.get('/api/status/info', statusController.getDatabaseInfo);

// ==================== 全局设置 ====================
router.get('/api/settings', settingsController.getSettings);
router.put('/api/settings', settingsController.updateSettings);

// ==================== 健康检查 ====================
router.get('/api/health', healthController.healthCheck);

export default router;
