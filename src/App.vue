<script setup lang="ts">
import { ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import {
  Activity,
  Bug,
  Gauge,
  Play,
  Radio,
  Settings2,
  Square,
  Wifi,
  WifiOff,
} from 'lucide-vue-next'
import EngineVitals from './components/EngineVitals.vue'
import MainCluster from './components/MainCluster.vue'
import PedalInputs from './components/PedalInputs.vue'
import ShiftLights from './components/ShiftLights.vue'
import TelemetryClock from './components/TelemetryClock.vue'
import TelemetryJsonPanel from './components/TelemetryJsonPanel.vue'
import TimingPanel from './components/TimingPanel.vue'
import TireMonitor from './components/TireMonitor.vue'
import { useDebugLogging } from './composables/useDebugLogging'
import { useGt7Telemetry } from './composables/useGt7Telemetry'
import { useTelemetryStore } from './stores/telemetry'

const isDev = import.meta.env.DEV
const telemetryStore = useTelemetryStore()
const { bridgeStatus, wsConnected, demoMode, unit } = storeToRefs(telemetryStore)
const { setTargetIp, toggleDemoMode } = useGt7Telemetry()
const { debugEnabled, debugStatus, toggleDebugLogging } = useDebugLogging()

const editingIp = ref(false)
const ipInput = ref('')

watch(
  () => bridgeStatus.value.psIp,
  (val) => {
    if (!editingIp.value) {
      ipInput.value = val
    }
  },
  { immediate: true },
)

function applyTargetIp() {
  const trimmed = ipInput.value.trim()
  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(trimmed)) {
    setTargetIp(trimmed)
    editingIp.value = false
  }
}
</script>

<template>
  <div class="min-h-screen bg-[#07090d] text-slate-100 flex flex-col">
    <!-- Top Header -->
    <header class="border-b border-slate-800/80 bg-[#0a0d14]/90 backdrop-blur px-4 sm:px-6 py-3">
      <div class="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
        <!-- Brand -->
        <div class="flex items-center gap-3">
          <div
            class="flex h-9 w-9 items-center justify-center rounded-xl bg-red-600/20 border border-red-500/50 text-red-400"
          >
            <Gauge class="h-5 w-5" />
          </div>
          <div>
            <h1 class="text-sm sm:text-base font-black tracking-wide uppercase text-white">
              Gran Turismo 7 <span class="text-red-500">Telemetry</span>
            </h1>
            <p class="text-[11px] text-slate-400">
              UDP {{ bridgeStatus.receivePort }} &larr; {{ bridgeStatus.psIp || 'Unconfigured' }}:{{
                bridgeStatus.sendPort
              }}
            </p>
          </div>
        </div>

        <!-- Controls & Connection Status -->
        <div class="flex flex-wrap items-center gap-2">
          <!-- Telemetry Payload Clock -->
          <TelemetryClock />

          <!-- Connection Pill -->
          <div
            class="flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold"
            :class="
              demoMode
                ? 'bg-sky-500/15 border-sky-400/50 text-sky-300'
                : bridgeStatus.connected
                  ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300'
                  : wsConnected
                    ? 'bg-amber-500/15 border-amber-400/50 text-amber-300'
                    : 'bg-red-500/15 border-red-400/50 text-red-300'
            "
          >
            <Radio v-if="demoMode" class="h-3.5 w-3.5 animate-pulse" />
            <Wifi v-else-if="bridgeStatus.connected" class="h-3.5 w-3.5" />
            <Activity v-else-if="wsConnected" class="h-3.5 w-3.5 animate-pulse" />
            <WifiOff v-else class="h-3.5 w-3.5" />

            <span v-if="demoMode">Demo Simulation (60 Hz)</span>
            <span v-else-if="bridgeStatus.connected">
              Live &middot; {{ bridgeStatus.packetsPerSec }} Hz
            </span>
            <span v-else-if="wsConnected">
              {{
                bridgeStatus.psIp
                  ? `Waiting for GT7 (${bridgeStatus.psIp})`
                  : 'Set GT7_PS_IP in .env'
              }}
            </span>
            <span v-else>Bridge Offline</span>
          </div>

          <!-- PS5 IP Editor -->
          <form v-if="editingIp" class="flex items-center gap-1.5" @submit.prevent="applyTargetIp">
            <input
              v-model="ipInput"
              type="text"
              placeholder="PlayStation IP"
              class="w-32 rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1 text-xs font-mono text-white focus:border-red-500 focus:outline-none"
            />
            <button
              type="submit"
              class="rounded-lg bg-red-600 hover:bg-red-500 px-2.5 py-1 text-xs font-semibold text-white transition-colors"
            >
              Set
            </button>
            <button
              type="button"
              class="rounded-lg bg-slate-800 hover:bg-slate-700 px-2 py-1 text-xs text-slate-300"
              @click="editingIp = false"
            >
              Cancel
            </button>
          </form>
          <button
            v-else
            type="button"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/80 hover:bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-300 transition-colors"
            @click="editingIp = true"
          >
            <Settings2 class="h-3.5 w-3.5" />
            <span>PS5 IP</span>
          </button>

          <!-- Unit Toggle -->
          <button
            type="button"
            class="rounded-lg border border-slate-800 bg-slate-900/80 hover:bg-slate-800 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-slate-200 transition-colors"
            @click="telemetryStore.toggleUnit()"
          >
            {{ unit === 'kmh' ? 'KM/H' : 'MPH' }}
          </button>

          <!-- Debug Logging Toggle -->
          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors"
            :class="
              debugEnabled
                ? 'border-amber-400/60 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                : 'border-slate-800 bg-slate-900/80 text-slate-300 hover:bg-slate-800'
            "
            :title="
              debugEnabled && debugStatus.logFilePath
                ? `Recording every ${debugStatus.sampleInterval}th packet to ${debugStatus.logFilePath}`
                : `Toggle debug logging (records every ${debugStatus.sampleInterval}th telemetry packet to file)`
            "
            @click="toggleDebugLogging"
          >
            <Bug class="h-3.5 w-3.5" />
            <span>
              {{ debugEnabled ? `Debug (${debugStatus.recordedCount})` : 'Debug Log' }}
            </span>
          </button>

          <!-- Demo Toggle -->
          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors"
            :class="
              demoMode
                ? 'border-sky-400/60 bg-sky-500/20 text-sky-200 hover:bg-sky-500/30'
                : 'border-slate-800 bg-slate-900/80 text-slate-300 hover:bg-slate-800'
            "
            @click="toggleDemoMode"
          >
            <Square v-if="demoMode" class="h-3 w-3 fill-current" />
            <Play v-else class="h-3 w-3 fill-current" />
            <span>{{ demoMode ? 'Stop Demo' : 'Demo Mode' }}</span>
          </button>
        </div>
      </div>
    </header>

    <!-- Error Banner if UDP socket has an issue -->
    <div
      v-if="bridgeStatus.error && !demoMode"
      class="bg-red-950/60 border-b border-red-500/40 px-4 py-2 text-center text-xs text-red-200"
    >
      {{ bridgeStatus.error }}
    </div>

    <!-- Main Cockpit -->
    <main class="flex-1 w-full max-w-7xl mx-auto p-4 sm:p-6 flex flex-col gap-4">
      <!-- Full-width Shift Lights -->
      <ShiftLights />

      <!-- 3-Column Motorsport Layout -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 flex-1">
        <!-- Left: Tires & Engine Vitals -->
        <div class="lg:col-span-3 flex flex-col gap-4">
          <TireMonitor />
          <EngineVitals />
        </div>

        <!-- Center: Main Tachometer, Gear & Speed -->
        <div class="lg:col-span-6 flex flex-col">
          <MainCluster class="flex-1" />
        </div>

        <!-- Right: Pedals & Session Timing -->
        <div class="lg:col-span-3 flex flex-col gap-4">
          <PedalInputs />
          <TimingPanel />
        </div>
      </div>

      <!-- Dev-only Raw Telemetry JSON Readout -->
      <TelemetryJsonPanel v-if="isDev" />
    </main>
  </div>
</template>
