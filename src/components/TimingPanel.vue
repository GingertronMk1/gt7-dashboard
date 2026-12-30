<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useTelemetryStore } from '../stores/telemetry'

const { telemetry } = storeToRefs(useTelemetryStore())

function formatLapTime(ms: number): string {
  if (ms <= 0) return '--:--.---'
  const minutes = Math.floor(ms / 60000)
  const seconds = Math.floor((ms % 60000) / 1000)
  const millis = ms % 1000
  return `${minutes}:${String(seconds).padStart(2, '0')}.${String(millis).padStart(3, '0')}`
}

const lastDelta = computed(() => {
  if (telemetry.value.bestLapMs <= 0 || telemetry.value.lastLapMs <= 0) return null
  const diff = (telemetry.value.lastLapMs - telemetry.value.bestLapMs) / 1000
  return {
    text: `${diff >= 0 ? '+' : ''}${diff.toFixed(3)}s`,
    isBest: diff <= 0.001,
  }
})
</script>

<template>
  <div class="dash-panel rounded-2xl p-4 space-y-3">
    <div class="flex items-center justify-between">
      <h2 class="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
        Session &amp; Timing
      </h2>
      <span v-if="telemetry.carCode > 0" class="text-[11px] font-mono text-slate-500">
        CAR #{{ telemetry.carCode }}
      </span>
    </div>

    <div class="grid grid-cols-2 gap-2.5">
      <div class="rounded-xl bg-slate-950/70 border border-slate-800/80 p-3">
        <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
          Position
        </div>
        <div class="mt-1 text-2xl font-black tabular-nums text-white">
          <template v-if="telemetry.racePosition > 0">
            P{{ telemetry.racePosition }}
            <span class="text-sm font-medium text-slate-500">/{{ telemetry.totalCars }}</span>
          </template>
          <template v-else>--</template>
        </div>
      </div>

      <div class="rounded-xl bg-slate-950/70 border border-slate-800/80 p-3">
        <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Lap</div>
        <div class="mt-1 text-2xl font-black tabular-nums text-white">
          <template v-if="telemetry.lapCount > 0">
            {{ telemetry.lapCount }}
            <span v-if="telemetry.totalLaps > 0" class="text-sm font-medium text-slate-500">
              /{{ telemetry.totalLaps }}
            </span>
          </template>
          <template v-else>--</template>
        </div>
      </div>
    </div>

    <div class="space-y-2 pt-1">
      <div
        class="flex items-center justify-between rounded-lg bg-slate-950/70 border border-slate-800/80 px-3 py-2"
      >
        <span class="text-xs font-medium text-slate-400">Best Lap</span>
        <span class="font-mono text-sm font-bold tabular-nums text-fuchsia-400">
          {{ formatLapTime(telemetry.bestLapMs) }}
        </span>
      </div>

      <div
        class="flex items-center justify-between rounded-lg bg-slate-950/70 border border-slate-800/80 px-3 py-2"
      >
        <span class="text-xs font-medium text-slate-400">Last Lap</span>
        <div class="flex items-center gap-2">
          <span class="font-mono text-sm font-bold tabular-nums text-slate-100">
            {{ formatLapTime(telemetry.lastLapMs) }}
          </span>
          <span
            v-if="lastDelta"
            class="text-[11px] font-mono font-bold tabular-nums"
            :class="lastDelta.isBest ? 'text-emerald-400' : 'text-amber-400'"
          >
            {{ lastDelta.text }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>
