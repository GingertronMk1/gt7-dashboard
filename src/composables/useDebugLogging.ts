import { computed } from 'vue'
import { useTelemetryStore } from '../stores/telemetry'
import type { Gt7Telemetry, TelemetryLogSource, WsClientMessage } from '../types/telemetry'

/** Record every 600th telemetry packet (1 sample per 10 seconds at 60 Hz) */
export const DEFAULT_DEBUG_SAMPLE_INTERVAL = 600

type WsSender = (msg: WsClientMessage) => boolean

let wsSender: WsSender | null = null
let clientPacketCounter = 0

export function registerDebugTransport(sender: WsSender | null): void {
  wsSender = sender
}

export function useDebugLogging() {
  const store = useTelemetryStore()

  const debugEnabled = computed(() => store.debugLoggingEnabled)
  const debugStatus = computed(() => store.bridgeStatus.debugLogging)

  function logDebug(scope: string, message: string, details?: Record<string, unknown>): void {
    if (!store.debugLoggingEnabled) return
    const timestamp = new Date().toISOString()
    if (details && Object.keys(details).length > 0) {
      console.debug(`[GT7 Debug] [${timestamp}] [${scope}] ${message}`, details)
    } else {
      console.debug(`[GT7 Debug] [${timestamp}] [${scope}] ${message}`)
    }
  }

  function setDebugLogging(enabled: boolean, sampleInterval = DEFAULT_DEBUG_SAMPLE_INTERVAL): void {
    const interval =
      Number.isInteger(sampleInterval) && sampleInterval > 0
        ? sampleInterval
        : DEFAULT_DEBUG_SAMPLE_INTERVAL

    if (!enabled && store.debugLoggingEnabled) {
      logDebug('logger', 'Disabling debug logging', {
        recordedCount: store.bridgeStatus.debugLogging.recordedCount,
        logFilePath: store.bridgeStatus.debugLogging.logFilePath,
      })
    }

    clientPacketCounter = 0
    store.setDebugLoggingEnabled(enabled, interval)

    const sent = wsSender?.({ type: 'setDebugLogging', enabled, sampleInterval: interval }) ?? false

    if (enabled) {
      logDebug('logger', 'Enabled debug logging', {
        sampleInterval: interval,
        syncedWithBridge: sent,
      })
    }
  }

  function enableDebugLogging(sampleInterval = DEFAULT_DEBUG_SAMPLE_INTERVAL): void {
    setDebugLogging(true, sampleInterval)
  }

  function disableDebugLogging(): void {
    setDebugLogging(false)
  }

  function toggleDebugLogging(): void {
    setDebugLogging(!store.debugLoggingEnabled, store.bridgeStatus.debugLogging.sampleInterval)
  }

  function syncDebugStateWithBridge(): void {
    if (!store.debugLoggingEnabled) return
    wsSender?.({
      type: 'setDebugLogging',
      enabled: true,
      sampleInterval: store.bridgeStatus.debugLogging.sampleInterval,
    })
  }

  function recordTelemetryInput(frame: Gt7Telemetry, source: TelemetryLogSource): boolean {
    if (!store.debugLoggingEnabled) return false

    const interval = store.bridgeStatus.debugLogging.sampleInterval || DEFAULT_DEBUG_SAMPLE_INTERVAL
    clientPacketCounter++

    if (clientPacketCounter % interval !== 0) {
      return false
    }

    logDebug('telemetry', `Sampled packet #${clientPacketCounter} (${source})`, {
      packetId: frame.packetId,
      packetType: frame.packetType,
      carCode: frame.carCode,
      speedKmh: Number(frame.speedKmh.toFixed(1)),
      speedMph: Number(frame.speedMph.toFixed(1)),
      rpm: Math.round(frame.rpm),
      gear: frame.gear,
      throttle: Math.round(frame.throttle),
      brake: Math.round(frame.brake),
      lapCount: frame.lapCount,
    })

    if (source === 'demo') {
      const sent = wsSender?.({ type: 'logTelemetrySample', data: frame, source: 'demo' }) ?? false
      if (!sent) {
        logDebug('telemetry', 'Bridge offline; demo sample logged to console only')
      }
    }

    return true
  }

  return {
    debugEnabled,
    debugStatus,
    logDebug,
    setDebugLogging,
    enableDebugLogging,
    disableDebugLogging,
    toggleDebugLogging,
    syncDebugStateWithBridge,
    recordTelemetryInput,
  }
}
