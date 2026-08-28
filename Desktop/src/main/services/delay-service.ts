import { ActionMethod } from '@shared/types/action'
import { coreService } from './core-service'

export const DEFAULT_TEST_URL = 'https://www.gstatic.com/generate_204'
/** 批量并发上限 — 低于 Core mBatch(50)，减轻单连接 IPC 排队导致误超时 */
export const DELAY_BATCH_SIZE = 30
/** 与 Flutter httpTimeoutDuration (5000ms) 对齐 */
export const DELAY_NODE_TIMEOUT_MS = 5000
/** IPC 等待 = 节点超时 + 排队余量（批量测速时 Core 可能晚于 invoke 才开始 URLTest） */
export const DELAY_IPC_TIMEOUT_MS = DELAY_NODE_TIMEOUT_MS + 5000
const DELAY_IPC_MAX_RETRIES = 1

function isIpcTimeoutError(err: unknown): boolean {
  return err instanceof Error && err.message.startsWith('Core timeout:')
}

export interface DelayTestParams {
  proxyName: string
  testUrl?: string
  timeout?: number
}

export function parseDelayResult(raw: string): number {
  if (!raw?.trim()) return -1
  try {
    const parsed = JSON.parse(raw) as { value?: number }
    return typeof parsed.value === 'number' ? parsed.value : -1
  } catch {
    return -1
  }
}

export async function testNodeDelay(params: DelayTestParams): Promise<number> {
  const payload = JSON.stringify({
    'proxy-name': params.proxyName,
    timeout: params.timeout ?? DELAY_NODE_TIMEOUT_MS,
    'test-url': params.testUrl || DEFAULT_TEST_URL
  })
  let lastError: unknown
  for (let attempt = 0; attempt <= DELAY_IPC_MAX_RETRIES; attempt++) {
    try {
      const raw = await coreService.invoke<string>(
        ActionMethod.asyncTestDelay,
        payload,
        DELAY_IPC_TIMEOUT_MS
      )
      return parseDelayResult(raw)
    } catch (err) {
      lastError = err
      if (attempt < DELAY_IPC_MAX_RETRIES && isIpcTimeoutError(err)) continue
      throw err
    }
  }
  throw lastError
}

export async function testNodesInBatches(
  nodeNames: string[],
  testUrl: string,
  onNodeDone: (name: string, delay: number) => void
): Promise<void> {
  for (let i = 0; i < nodeNames.length; i += DELAY_BATCH_SIZE) {
    const batch = nodeNames.slice(i, i + DELAY_BATCH_SIZE)
    await Promise.all(
      batch.map(async (name) => {
        let delay = -1
        try {
          delay = await testNodeDelay({ proxyName: name, testUrl })
        } catch {
          delay = -1
        }
        onNodeDone(name, delay)
      })
    )
  }
}
