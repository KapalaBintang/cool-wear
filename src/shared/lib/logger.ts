export interface Logger {
  info(message: string, meta?: Record<string, unknown>): void
  warn(message: string, meta?: Record<string, unknown>): void
  error(message: string, meta?: Record<string, unknown>): void
}

function formatLog(level: 'info' | 'warn' | 'error', message: string, meta?: Record<string, unknown>) {
  return JSON.stringify({
    timestamp: new Date().toISOString(),
    level,
    message,
    ...meta,
  })
}

export const logger: Logger = {
  info(message: string, meta?: Record<string, unknown>) {
    console.log(formatLog('info', message, meta))
  },
  warn(message: string, meta?: Record<string, unknown>) {
    console.warn(formatLog('warn', message, meta))
  },
  error(message: string, meta?: Record<string, unknown>) {
    console.error(formatLog('error', message, meta))
  },
}
