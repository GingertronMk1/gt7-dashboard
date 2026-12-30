import type { Plugin } from 'vite'
import { Gt7TelemetryBridge } from './gt7Bridge.ts'

export interface Gt7PluginOptions {
  defaultPsIp?: string
}

export function gt7TelemetryPlugin(options: Gt7PluginOptions = {}): Plugin {
  const defaultPsIp = options.defaultPsIp ?? '192.168.1.172'

  return {
    name: 'gt7-telemetry-bridge',

    configureServer(server) {
      const bridge = new Gt7TelemetryBridge(defaultPsIp)
      bridge.start()

      server.httpServer?.on('upgrade', bridge.handleUpgrade)
      server.httpServer?.on('close', () => {
        bridge.stop()
      })
    },

    configurePreviewServer(server) {
      const bridge = new Gt7TelemetryBridge(defaultPsIp)
      bridge.start()

      server.httpServer?.on('upgrade', bridge.handleUpgrade)
      server.httpServer?.on('close', () => {
        bridge.stop()
      })
    },
  }
}
