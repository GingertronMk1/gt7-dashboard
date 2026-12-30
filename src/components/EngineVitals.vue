<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useTelemetryStore } from '../stores/telemetry'

const { telemetry } = storeToRefs(useTelemetryStore())

const fuelLow = computed(() => telemetry.value.fuelCapacity > 0 && telemetry.value.fuelPercent < 15)

const boostPercent = computed(() => {
  // Map -1.0 .. +2.5 bar to 0..100%
  return Math.min(100, Math.max(0, ((telemetry.value.boostBar + 1.0) / 3.5) * 100))
})
</script>

<template>
  <div class="dash-panel rounded-2xl p-4 space-y-4">
    <div class="flex items-center justify-between">
      <h2 class="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
        Engine &amp; Fuel
      </h2>
      <span
        v-if="telemetry.flags.hasTurbo"
        class="rounded bg-sky-500/15 border border-sky-500/40 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sky-300"
      >
        Turbo
      </span>
    </div>

    <!-- Fuel Bar -->
    <div class="space-y-1.5">
      <div class="flex items-baseline justify-between text-xs">
        <span class="font-medium text-slate-400">Fuel</span>
        <span
          class="font-bold tabular-nums"
          :class="fuelLow ? 'text-red-400 animate-pulse' : 'text-slate-100'"
        >
          {{ telemetry.fuelPercent.toFixed(1) }}%
          <span class="text-slate-500 font-normal">
            ({{ telemetry.fuelLevel.toFixed(1) }} / {{ telemetry.fuelCapacity.toFixed(0) }} L)
          </span>
        </span>
      </div>
      <div class="h-2.5 w-full rounded-full bg-slate-900 border border-slate-800 overflow-hidden">
        <div
          class="h-full rounded-full transition-[width] duration-150"
          :class="
            fuelLow ? 'bg-red-500' : telemetry.fuelPercent < 30 ? 'bg-amber-400' : 'bg-emerald-400'
          "
          :style="{ width: `${telemetry.fuelPercent}%` }"
        />
      </div>
    </div>

    <!-- Boost Bar -->
    <div class="space-y-1.5">
      <div class="flex items-baseline justify-between text-xs">
        <span class="font-medium text-slate-400">Boost</span>
        <span class="font-bold tabular-nums text-sky-300">
          {{ telemetry.boostBar >= 0 ? '+' : '' }}{{ telemetry.boostBar.toFixed(2) }} bar
        </span>
      </div>
      <div class="h-2 w-full rounded-full bg-slate-900 border border-slate-800 overflow-hidden">
        <div
          class="h-full rounded-full transition-[width] duration-75"
          :class="telemetry.boostBar >= 0 ? 'bg-sky-400' : 'bg-slate-600'"
          :style="{ width: `${boostPercent}%` }"
        />
      </div>
    </div>

    <!-- Vitals Grid -->
    <div class="grid grid-cols-3 gap-2 pt-1">
      <div class="rounded-xl bg-slate-950/70 border border-slate-800/80 p-2.5 text-center">
        <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Oil P</div>
        <div class="mt-0.5 text-sm font-bold tabular-nums text-slate-100">
          {{ telemetry.oilPressureBar.toFixed(1) }}
          <span class="text-[10px] font-normal text-slate-500">bar</span>
        </div>
      </div>

      <div class="rounded-xl bg-slate-950/70 border border-slate-800/80 p-2.5 text-center">
        <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Oil T</div>
        <div class="mt-0.5 text-sm font-bold tabular-nums text-slate-100">
          {{ Math.round(telemetry.oilTempC) }}°
        </div>
      </div>

      <div class="rounded-xl bg-slate-950/70 border border-slate-800/80 p-2.5 text-center">
        <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Water</div>
        <div class="mt-0.5 text-sm font-bold tabular-nums text-slate-100">
          {{ Math.round(telemetry.waterTempC) }}°
        </div>
      </div>
    </div>
  </div>
</template>
