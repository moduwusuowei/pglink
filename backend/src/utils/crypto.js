/**
 * AES-256-GCM 加密/解密工具
 * 用于对数据库密码等敏感信息进行加密存储
 */
import { randomBytes, createCipheriv, createDecipheriv, createHash, pbkdf2Sync } from 'node:crypto';
import { ERROR_CODES } from './constants.js';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const TAG_LENGTH = 16;
const SALT_LENGTH = 32;
const KEY_LENGTH = 32;
const PBKDF2_ITERATIONS = 100000;

/**
 * 从环境变量获取加密密钥，不存在则生成默认密钥
 * @returns {string} 32字节十六进制密钥字符串
 */
export function getKey() {
  let key = process.env.PGLINK_ENCRYPT_KEY;
  if (!key) {
    // 生成默认密钥并打印警告
    const defaultKey = randomBytes(KEY_LENGTH).toString('hex');
    console.warn('[crypto] 警告：未设置 PGLINK_ENCRYPT_KEY 环境变量，使用随机生成的临时密钥。');
    console.warn('[crypto] 重启后密钥将变化，已加密的密码将无法解密。建议设置固定环境变量。');
    key = defaultKey;
  }
  return key;
}

/**
 * 使用 PBKDF2 从密钥字符串派生密钥
 * @param {string} keyStr - 密钥字符串
 * @param {Buffer} salt - 盐值
 * @returns {Buffer} 32字节密钥 Buffer
 */
function deriveKey(keyStr, salt) {
  return pbkdf2Sync(keyStr, salt, PBKDF2_ITERATIONS, KEY_LENGTH, 'sha256');
}

/**
 * AES-256-GCM 加密
 * @param {string} plaintext - 明文
 * @param {string} [key] - 加密密钥（可选，默认从环境变量获取）
 * @returns {string} 加密后的字符串，格式：salt:iv:tag:ciphertext（均为hex）
 */
export function encrypt(plaintext, key) {
  try {
    const keyStr = key || getKey();
    const salt = randomBytes(SALT_LENGTH);
    const keyBuffer = deriveKey(keyStr, salt);
    const iv = randomBytes(IV_LENGTH);

    const cipher = createCipheriv(ALGORITHM, keyBuffer, iv);
    let encrypted = cipher.update(plaintext, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    const tag = cipher.getAuthTag();

    // 格式：salt:iv:tag:ciphertext
    return `${salt.toString('hex')}:${iv.toString('hex')}:${tag.toString('hex')}:${encrypted}`;
  } catch (err) {
    throw new Error(`${ERROR_CODES.CRYPTO_ERROR.msg}: ${err.message}`);
  }
}

/**
 * AES-256-GCM 解密
 * @param {string} ciphertext - 加密字符串，格式：salt:iv:tag:ciphertext
 * @param {string} [key] - 加密密钥（可选，默认从环境变量获取）
 * @returns {string} 解密后的明文
 */
export function decrypt(ciphertext, key) {
  try {
    const keyStr = key || getKey();

    const parts = ciphertext.split(':');
    if (parts.length !== 4) {
      throw new Error('无效的加密数据格式');
    }

    const salt = Buffer.from(parts[0], 'hex');
    const iv = Buffer.from(parts[1], 'hex');
    const tag = Buffer.from(parts[2], 'hex');
    const encrypted = parts[3];

    const keyBuffer = deriveKey(keyStr, salt);

    const decipher = createDecipheriv(ALGORITHM, keyBuffer, iv);
    decipher.setAuthTag(tag);

    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
  } catch (err) {
    throw new Error(`${ERROR_CODES.CRYPTO_ERROR.msg}: ${err.message}`);
  }
}
