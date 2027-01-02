export type ServerLogLevel = 'debug' | 'info' | 'warn' | 'error'

const PREFIX = '[GT7]'

export function formatServerLog(
  level: ServerLogLevel,
  scope: string,
  message: string,
  details?: Record<string, unknown>,
  timestamp: Date = new Date(),
): string {
  const iso = timestamp.toISOString()
  const levelTag = level.toUpperCase()
  const base = `${PREFIX} [${iso}] [${levelTag}] [${scope}] ${message}`
  if (details && Object.keys(details).length > 0) {
    return `${base} ${JSON.stringify(details)}`
  }
  return base
}

export function writeServerLog(
  level: ServerLogLevel,
  scope: string,
  message: string,
  details?: Record<string, unknown>,
): void {
  const line = formatServerLog(level, scope, message, details)
  switch (level) {
    case 'debug':
      console.debug(line)
      break
    case 'info':
      console.log(line)
      break
    case 'warn':
      console.warn(line)
      break
    case 'error':
      console.error(line)
      break
  }
}

export const serverConsole = {
  debug(scope: string, message: string, details?: Record<string, unknown>): void {
    writeServerLog('debug', scope, message, details)
  },
  info(scope: string, message: string, details?: Record<string, unknown>): void {
    writeServerLog('info', scope, message, details)
  },
  warn(scope: string, message: string, details?: Record<string, unknown>): void {
    writeServerLog('warn', scope, message, details)
  },
  error(scope: string, message: string, details?: Record<string, unknown>): void {
    writeServerLog('error', scope, message, details)
  },
}
