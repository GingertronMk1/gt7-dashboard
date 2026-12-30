<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useTelemetryStore } from '../stores/telemetry'
import type { Gt7Telemetry, TireData } from '../types/telemetry'

const { telemetry, unit } = storeToRefs(useTelemetryStore())
const tires = computed(() => telemetry.value.tires)

const MAX_SUSP_DELTA_MM = 30

function suspensionDeltaMm(tire: TireData): number {
  return (tire.suspensionHeightM - telemetry.value.bodyHeightM) * 1000
}

function formatSuspensionDelta(deltaMm: number): string {
  const rounded = Math.abs(deltaMm) < 0.05 ? 0 : deltaMm
  const sign = rounded > 0 ? '+' : ''
  return `${sign}${rounded.toFixed(1)} mm`
}

function suspensionBarStyle(deltaMm: number): Record<string, string> {
  const clamped = Math.max(-MAX_SUSP_DELTA_MM, Math.min(MAX_SUSP_DELTA_MM, deltaMm))
  const widthPct = (Math.abs(clamped) / MAX_SUSP_DELTA_MM) * 50
  return clamped < 0
    ? { left: `${50 - widthPct}%`, width: `${widthPct}%` }
    : { left: '50%', width: `${widthPct}%` }
}

function tempBadgeClass(tempC: number) {
  if (tempC < 60) return 'bg-sky-500/20 border-sky-400/60 text-sky-300'
  if (tempC < 95) return 'bg-emerald-500/20 border-emerald-400/60 text-emerald-300'
  if (tempC < 108) return 'bg-amber-500/25 border-amber-400/70 text-amber-300'
  return 'bg-red-500/30 border-red-400 text-red-300'
}

function slipLabel(tire: TireData): { text: string; cls: string } | null {
  if (tire.slipRatio > 1.08) return { text: 'SPIN', cls: 'text-amber-400' }
  if (tire.slipRatio < 0.9) return { text: 'LOCK', cls: 'text-red-400' }
  return null
}

const corners: { key: keyof Gt7Telemetry['tires']; label: string }[] = [
  { key: 'fl', label: 'FL' },
  { key: 'fr', label: 'FR' },
  { key: 'rl', label: 'RL' },
  { key: 'rr', label: 'RR' },
]
</script>

<template>
  <div class="dash-panel rounded-2xl p-4 space-y-3">
    <div class="flex items-center justify-between">
      <h2 class="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
        Tire Telemetry
      </h2>
      <span class="text-[11px] text-slate-500">Surface °C</span>
    </div>

    <div class="grid grid-cols-2 gap-3">
      <div
        v-for="corner in corners"
        :key="corner.key"
        class="rounded-xl border p-3 transition-colors duration-150"
        :class="tempBadgeClass(tires[corner.key].tempC)"
      >
        <div class="flex items-center justify-between text-[11px] font-bold tracking-wider">
          <span class="opacity-80">{{ corner.label }}</span>
          <span v-if="slipLabel(tires[corner.key])" :class="slipLabel(tires[corner.key])?.cls">
            {{ slipLabel(tires[corner.key])?.text }}
          </span>
        </div>
        <div class="mt-1 text-2xl font-black tabular-nums leading-none">
          {{ Math.round(tires[corner.key].tempC) }}°
        </div>
        <div class="mt-1.5 text-[11px] opacity-75 tabular-nums">
          {{ Math.round(unit === 'kmh' ? tires[corner.key].speedKmh : tires[corner.key].speedMph) }}
          {{ unit === 'kmh' ? 'km/h' : 'mph' }}
        </div>
        <div class="mt-2 pt-2 border-t border-current/15 space-y-1">
          <div class="flex items-center justify-between text-[10px] tabular-nums">
            <span class="uppercase tracking-wider opacity-65">Susp</span>
            <span class="font-semibold">
              {{ formatSuspensionDelta(suspensionDeltaMm(tires[corner.key])) }}
            </span>
          </div>
          <div class="relative h-1.5 w-full rounded-full bg-slate-950/60 overflow-hidden">
            <div class="absolute inset-y-0 left-1/2 w-px bg-slate-400/50" />
            <div
              class="absolute inset-y-0 rounded-full transition-[left,width] duration-75"
              :class="suspensionDeltaMm(tires[corner.key]) < 0 ? 'bg-amber-400' : 'bg-sky-400'"
              :style="suspensionBarStyle(suspensionDeltaMm(tires[corner.key]))"
            />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
