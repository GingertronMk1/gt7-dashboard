import type { Plugin } from 'vite'
import { serverConsole } from './console.ts'
import { Gt7TelemetryBridge } from './gt7Bridge.ts'

export interface Gt7PluginOptions {
  psIp?: string
}

export function gt7TelemetryPlugin(options: Gt7PluginOptions = {}): Plugin {
  const psIp = options.psIp ?? ''

  return {
    name: 'gt7-telemetry-bridge',

    configureServer(server) {
      const bridge = new Gt7TelemetryBridge(psIp)
      bridge.start()
      serverConsole.info('vite-plugin', 'Attached GT7 telemetry bridge to Vite dev server')

      server.httpServer?.on('upgrade', bridge.handleUpgrade)
      server.httpServer?.on('close', () => {
        serverConsole.info('vite-plugin', 'Stopping GT7 telemetry bridge (dev server closed)')
        bridge.stop()
      })
    },

    configurePreviewServer(server) {
      const bridge = new Gt7TelemetryBridge(psIp)
      bridge.start()
      serverConsole.info('vite-plugin', 'Attached GT7 telemetry bridge to Vite preview server')

      server.httpServer.on('upgrade', bridge.handleUpgrade)
      server.httpServer.on('close', () => {
        serverConsole.info('vite-plugin', 'Stopping GT7 telemetry bridge (preview server closed)')
        bridge.stop()
      })
    },
  }
}
