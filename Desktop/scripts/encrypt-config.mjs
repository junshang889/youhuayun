#!/usr/bin/env node
/**
 * 远程配置 AES-256-GCM 加解密 CLI
 * 与 Clients/tool/encrypt_remote_config.dart、jiemi/index.html 算法一致
 *
 * 用法:
 *   node scripts/encrypt-config.mjs --generate-key
 *   node scripts/encrypt-config.mjs --input ../Clients/config/remote_app_config.json --key <KEY>
 *   node scripts/encrypt-config.mjs --decrypt --ciphertext config.encrypted.txt --key <KEY>
 *   node scripts/encrypt-config.mjs --verify --input config.json --ciphertext config.encrypted.txt
 *
 * 环境变量: REMOTE_CONFIG_ENCRYPTION_KEY / CI_CONFIG_ENCRYPTION_KEY
 */

import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const NONCE_LEN = 16
const TAG_LEN = 16
const KEY_BYTES = 32

const __dirname = path.dirname(fileURLToPath(import.meta.url))

function readArg(args, name) {
  const i = args.indexOf(name)
  return i >= 0 && i + 1 < args.length ? args[i + 1] : null
}

function hasFlag(args, name) {
  return args.includes(name)
}

function decodeKey(keyBase64) {
  try {
    const key = Buffer.from(String(keyBase64).trim(), 'base64')
    return key.length === KEY_BYTES ? key : null
  } catch {
    return null
  }
}

function normalizeJsonText(raw) {
  const text = String(raw).trim()
  if (!text) throw new Error('JSON 内容为空')
  return JSON.stringify(JSON.parse(text))
}

function encryptPlaintext(jsonPlaintext, keyBase64) {
  const key = decodeKey(keyBase64)
  if (!key) throw new Error('密钥无效：须为 32 字节 Base64')
  const normalized = normalizeJsonText(jsonPlaintext)
  const iv = crypto.randomBytes(NONCE_LEN)
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
  const ciphertext = Buffer.concat([cipher.update(normalized, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return Buffer.concat([iv, ciphertext, tag]).toString('base64')
}

function decryptCiphertext(cipherB64, keyBase64) {
  const key = decodeKey(keyBase64)
  if (!key) throw new Error('密钥无效')
  const wire = Buffer.from(String(cipherB64).trim().replace(/\s/g, ''), 'base64')
  if (wire.length < NONCE_LEN + TAG_LEN) throw new Error('密文过短')
  const iv = wire.subarray(0, NONCE_LEN)
  const tag = wire.subarray(wire.length - TAG_LEN)
  const ciphertext = wire.subarray(NONCE_LEN, wire.length - TAG_LEN)
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv)
  decipher.setAuthTag(tag)
  const plain = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8')
  JSON.parse(plain)
  return plain
}

function resolveKey(args) {
  const fromArg = readArg(args, '--key')?.trim()
  if (fromArg) return fromArg
  for (const name of ['REMOTE_CONFIG_ENCRYPTION_KEY', 'CI_CONFIG_ENCRYPTION_KEY']) {
    const v = process.env[name]?.trim()
    if (v) return v
  }
  const bootstrapPath = path.join(__dirname, '../resources/config/bootstrap.json')
  if (fs.existsSync(bootstrapPath)) {
    try {
      const bootstrap = JSON.parse(fs.readFileSync(bootstrapPath, 'utf8'))
      const key = bootstrap.sources?.[0]?.encryption_key?.trim()
      if (key) {
        console.warn('[encrypt-config] 使用 bootstrap.json 中的 encryption_key')
        return key
      }
    } catch {
      /* ignore */
    }
  }
  return null
}

function printUsage() {
  console.log(`
远程配置加解密 (AES-256-GCM)

  --generate-key
      生成新的 32 字节密钥 (Base64)

  --input <file.json> [--output <file.txt>] [--key <KEY_B64>]
      加密 JSON → 单行 Base64（默认输出 *.encrypted.txt）

  --decrypt --ciphertext <file.txt> [--output <file.json>] [--key <KEY_B64>]
      解密密文 → 格式化 JSON

  --verify --input <file.json> --ciphertext <file.txt> [--key <KEY_B64>]
      校验密文与 JSON 是否一致

密钥: --key / REMOTE_CONFIG_ENCRYPTION_KEY / bootstrap.json encryption_key

示例:
  npm run config:gen-key
  npm run config:encrypt
  npm run config:decrypt
  npm run config:verify
`)
}

async function main() {
  const args = process.argv.slice(2)
  if (args.length === 0 || hasFlag(args, '--help') || hasFlag(args, '-h')) {
    printUsage()
    return
  }

  if (hasFlag(args, '--generate-key')) {
    const key = crypto.randomBytes(KEY_BYTES).toString('base64')
    console.log('[encrypt-config] 新 AES-256 密钥 (Base64，请妥善保存):')
    console.log(key)
    console.log('[encrypt-config] 写入 bootstrap.json encryption_key 后加密配置并上传 OSS')
    return
  }

  const keyBase64 = resolveKey(args)
  if (!keyBase64) {
    console.error('[encrypt-config] 缺少密钥。使用 --key 或设置 REMOTE_CONFIG_ENCRYPTION_KEY')
    process.exit(1)
  }
  if (!decodeKey(keyBase64)) {
    console.error('[encrypt-config] 密钥无效：须为 32 字节 Base64')
    process.exit(1)
  }

  if (hasFlag(args, '--verify')) {
    const inputPath = readArg(args, '--input')
    const cipherPath = readArg(args, '--ciphertext')
    if (!inputPath || !cipherPath) {
      console.error('[encrypt-config] --verify 需要 --input 和 --ciphertext')
      process.exit(1)
    }
    const expected = normalizeJsonText(fs.readFileSync(inputPath, 'utf8'))
    const cipher = fs.readFileSync(cipherPath, 'utf8').trim()
    const decrypted = normalizeJsonText(decryptCiphertext(cipher, keyBase64))
    if (expected === decrypted) {
      console.log('[encrypt-config] Verify OK')
      return
    }
    console.error('[encrypt-config] Verify 失败：解密结果与 JSON 不一致')
    process.exit(1)
  }

  if (hasFlag(args, '--decrypt')) {
    const cipherPath = readArg(args, '--ciphertext')
    if (!cipherPath) {
      console.error('[encrypt-config] --decrypt 需要 --ciphertext')
      process.exit(1)
    }
    const cipher = fs.readFileSync(cipherPath, 'utf8').trim()
    const plain = decryptCiphertext(cipher, keyBase64)
    const pretty = JSON.stringify(JSON.parse(plain), null, 2)
    const out =
      readArg(args, '--output') ??
      cipherPath.replace(/\.encrypted\.txt$/i, '.decrypted.json')
    fs.writeFileSync(out, `${pretty}\n`, 'utf8')
    console.log(`[encrypt-config] 解密输出: ${out}`)
    return
  }

  const inputPath = readArg(args, '--input')
  if (!inputPath) {
    printUsage()
    process.exit(1)
  }
  if (!fs.existsSync(inputPath)) {
    console.error(`[encrypt-config] 找不到输入文件: ${inputPath}`)
    process.exit(1)
  }

  const plain = fs.readFileSync(inputPath, 'utf8')
  const cipher = encryptPlaintext(plain, keyBase64)
  const out =
    readArg(args, '--output') ??
    path.join(path.dirname(inputPath), `${path.basename(inputPath, path.extname(inputPath))}.encrypted.txt`)

  fs.mkdirSync(path.dirname(out), { recursive: true })
  fs.writeFileSync(out, cipher, 'utf8')
  console.log(`[encrypt-config] 输入: ${inputPath}`)
  console.log(`[encrypt-config] 输出: ${out}`)
  console.log(`[encrypt-config] 密文长度: ${cipher.length} 字符`)
  console.log('[encrypt-config] 将密文整行上传到 OSS，勿换行')
}

main().catch((e) => {
  console.error('[encrypt-config]', e.message || e)
  process.exit(1)
})
