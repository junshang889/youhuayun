import type { CoreEvent } from '@shared/types/action'

export interface AppLogEntry {
  level: string
  payload: string
  dateTime: string
}

const MAX_LOGS = 500
const logs: AppLogEntry[] = []

function normalizeLogData(data: unknown): AppLogEntry | null {
  if (data == null) return null
  if (typeof data === 'string') {
    return { level: 'info', payload: data, dateTime: new Date().toISOString() }
  }
  if (typeof data !== 'object') return null

  const row = data as Record<string, unknown>
  const payload = String(row.Payload ?? row.payload ?? '')
  if (!payload) return null

  return {
    level: String(row.LogLevel ?? row.logLevel ?? 'info'),
    payload,
    dateTime: String(row.dateTime ?? new Date().toISOString())
  }
}

export function appendCoreEvent(event: CoreEvent): void {
  if (event.type !== 'log') return
  const entry = normalizeLogData(event.data)
  if (!entry) return
  logs.push(entry)
  if (logs.length > MAX_LOGS) logs.splice(0, logs.length - MAX_LOGS)
}

export function getLogs(): AppLogEntry[] {
  return [...logs]
}

export function clearLogs(): void {
  logs.length = 0
}
