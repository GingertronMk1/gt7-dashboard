<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useTelemetryStore, type PedalSample } from '../stores/telemetry'

const { telemetry, pedalHistory } = storeToRefs(useTelemetryStore())

const throttle = computed(() => telemetry.value.throttle)
const brake = computed(() => telemetry.value.brake)
const clutch = computed(() => telemetry.value.clutch)

function buildPolyline(selector: (s: PedalSample) => number): string {
  const len = pedalHistory.value.length
  if (len < 2) return ''
  return pedalHistory.value
    .map((sample, i) => {
      const x = (i / (len - 1)) * 200
      const y = 76 - (Math.min(100, Math.max(0, selector(sample))) / 100) * 72
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')
}

const throttlePath = computed(() => buildPolyline((s) => s.throttle))
const brakePath = computed(() => buildPolyline((s) => s.brake))
</script>

<template>
  <div class="dash-panel rounded-2xl p-4 space-y-4">
    <div class="flex items-center justify-between">
      <h2 class="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">Pedal Inputs</h2>
      <span class="text-[11px] text-slate-500">Live Trace</span>
    </div>

    <!-- Vertical Bars -->
    <div class="grid grid-cols-3 gap-3">
      <div class="flex flex-col items-center gap-1.5">
        <div
          class="h-28 w-full rounded-lg bg-slate-900/90 border border-slate-800 p-1 flex items-end"
        >
          <div
            class="w-full rounded bg-sky-400 transition-[height] duration-75"
            :style="{ height: `${Math.min(100, Math.max(0, clutch))}%` }"
          />
        </div>
        <span class="text-xs font-bold tabular-nums text-sky-300">{{ Math.round(clutch) }}%</span>
        <span class="text-[10px] font-semibold uppercase tracking-wider text-slate-500">CLT</span>
      </div>

      <div class="flex flex-col items-center gap-1.5">
        <div
          class="h-28 w-full rounded-lg bg-slate-900/90 border border-slate-800 p-1 flex items-end"
        >
          <div
            class="w-full rounded bg-red-500 transition-[height] duration-75"
            :style="{ height: `${Math.min(100, Math.max(0, brake))}%` }"
          />
        </div>
        <span class="text-xs font-bold tabular-nums text-red-400">{{ Math.round(brake) }}%</span>
        <span class="text-[10px] font-semibold uppercase tracking-wider text-slate-500">BRK</span>
      </div>

      <div class="flex flex-col items-center gap-1.5">
        <div
          class="h-28 w-full rounded-lg bg-slate-900/90 border border-slate-800 p-1 flex items-end"
        >
          <div
            class="w-full rounded bg-emerald-400 transition-[height] duration-75"
            :style="{ height: `${Math.min(100, Math.max(0, throttle))}%` }"
          />
        </div>
        <span class="text-xs font-bold tabular-nums text-emerald-400"
          >{{ Math.round(throttle) }}%</span
        >
        <span class="text-[10px] font-semibold uppercase tracking-wider text-slate-500">THR</span>
      </div>
    </div>

    <!-- Rolling Telemetry Trace -->
    <div class="rounded-xl bg-slate-950/80 border border-slate-800/80 p-2">
      <svg viewBox="0 0 200 80" class="w-full h-20 overflow-visible" preserveAspectRatio="none">
        <line
          x1="0"
          y1="40"
          x2="200"
          y2="40"
          stroke="rgba(148,163,184,0.12)"
          stroke-dasharray="3 3"
        />
        <polyline
          fill="none"
          stroke="#ef4444"
          stroke-width="2"
          stroke-linejoin="round"
          :points="brakePath"
        />
        <polyline
          fill="none"
          stroke="#34d399"
          stroke-width="2"
          stroke-linejoin="round"
          :points="throttlePath"
        />
      </svg>
    </div>
  </div>
</template>
