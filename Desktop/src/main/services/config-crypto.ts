import crypto from 'node:crypto'

const NONCE_LEN = 16
const TAG_LEN = 16
const KEY_BYTES = 32

function decodeKey(keyBase64: string): Buffer | null {
  try {
    const key = Buffer.from(keyBase64.trim(), 'base64')
    return key.length === KEY_BYTES ? key : null
  } catch {
    return null
  }
}

/** JSON 紧凑单行，与 Dart encrypt / jiemi 校验一致 */
export function normalizeConfigJson(raw: string): string {
  const text = raw.trim()
  if (!text) throw new Error('JSON 内容为空')
  return JSON.stringify(JSON.parse(text) as unknown)
}

/** AES-256-GCM — 与 Clients/decrypt_service.dart、jiemi/index.html 一致 */
export function encryptConfigData(jsonPlaintext: string, keyBase64: string): string {
  const key = decodeKey(keyBase64)
  if (!key) throw new Error('密钥无效：须为 32 字节 Base64')

  const normalized = normalizeConfigJson(jsonPlaintext)
  const iv = crypto.randomBytes(NONCE_LEN)
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
  const ciphertext = Buffer.concat([cipher.update(normalized, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return Buffer.concat([iv, ciphertext, tag]).toString('base64')
}

export function decryptConfigData(
  encryptedBase64: string,
  keyBase64: string
): Record<string, unknown> | null {
  try {
    const key = decodeKey(keyBase64)
    if (!key) return null

    const encryptedBytes = Buffer.from(encryptedBase64.trim().replace(/\s/g, ''), 'base64')
    if (encryptedBytes.length < NONCE_LEN + TAG_LEN) return null

    const nonce = encryptedBytes.subarray(0, NONCE_LEN)
    const tag = encryptedBytes.subarray(encryptedBytes.length - TAG_LEN)
    const ciphertext = encryptedBytes.subarray(NONCE_LEN, encryptedBytes.length - TAG_LEN)

    const decipher = crypto.createDecipheriv('aes-256-gcm', key, nonce)
    decipher.setAuthTag(tag)
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()])
    return JSON.parse(decrypted.toString('utf8')) as Record<string, unknown>
  } catch (e) {
    console.warn('[config-crypto]', e)
    return null
  }
}

export function generateConfigKeyBase64(): string {
  return crypto.randomBytes(KEY_BYTES).toString('base64')
}

export function isValidConfigKeyBase64(keyBase64: string): boolean {
  return decodeKey(keyBase64) != null
}

export function decryptConfigJson(encryptedBase64: string, keyBase64: string): string | null {
  const data = decryptConfigData(encryptedBase64, keyBase64)
  if (!data) return null
  return JSON.stringify(data, null, 2)
}

export function verifyConfigRoundTrip(jsonPlaintext: string, encryptedBase64: string, keyBase64: string): boolean {
  const expected = normalizeConfigJson(jsonPlaintext)
  const decrypted = decryptConfigData(encryptedBase64, keyBase64)
  if (!decrypted) return false
  return normalizeConfigJson(JSON.stringify(decrypted)) === expected
}
