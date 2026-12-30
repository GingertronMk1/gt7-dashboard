<script setup lang="ts">
import type { Gt7Telemetry, TireData } from '../types/telemetry'

defineProps<{
  tires: Gt7Telemetry['tires']
  unit: 'kmh' | 'mph'
}>()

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
      </div>
    </div>
  </div>
</template>
