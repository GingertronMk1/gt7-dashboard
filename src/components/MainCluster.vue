<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useTelemetryStore } from '../stores/telemetry'

const { telemetry, unit } = storeToRefs(useTelemetryStore())

const displaySpeed = computed(() =>
  Math.round(unit.value === 'kmh' ? telemetry.value.speedKmh : telemetry.value.speedMph),
)

const displayGear = computed(() => {
  const g = telemetry.value.gear
  if (g === 0) return 'R'
  if (g === 15) return 'N'
  return String(g)
})

const hasSuggestedGear = computed(
  () => telemetry.value.suggestedGear > 0 && telemetry.value.suggestedGear < 15,
)

const maxRpmScale = computed(() => {
  const max = telemetry.value.maxAlertRpm > 0 ? telemetry.value.maxAlertRpm : 8500
  return Math.ceil((max * 1.08) / 1000) * 1000
})

const rpmRatio = computed(() =>
  Math.min(1, Math.max(0, telemetry.value.rpm / Math.max(1, maxRpmScale.value))),
)

const redlineRatio = computed(() => {
  const red = telemetry.value.minAlertRpm > 0 ? telemetry.value.minAlertRpm : 7200
  return Math.min(1, Math.max(0, red / Math.max(1, maxRpmScale.value)))
})

const barColor = computed(() => {
  if (telemetry.value.flags.revLimitBlink) return 'bg-fuchsia-500'
  if (rpmRatio.value >= redlineRatio.value) return 'bg-red-500'
  if (rpmRatio.value >= redlineRatio.value * 0.8) return 'bg-amber-400'
  return 'bg-sky-400'
})

const ticks = computed(() => {
  const count = Math.round(maxRpmScale.value / 1000)
  return Array.from({ length: count + 1 }, (_, i) => i)
})
</script>

<template>
  <div class="dash-panel rounded-2xl p-5 flex flex-col justify-between gap-5">
    <!-- Linear Motorsport Tachometer -->
    <div class="space-y-2">
      <div class="flex items-baseline justify-between">
        <span class="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400"
          >Engine RPM</span
        >
        <span class="text-lg font-bold tabular-nums text-slate-100">
          {{ Math.round(telemetry.rpm).toLocaleString() }}
          <span class="text-xs font-medium text-slate-400">RPM</span>
        </span>
      </div>

      <div
        class="relative h-7 w-full rounded-lg bg-slate-900/90 border border-slate-800 overflow-hidden"
      >
        <!-- Redline zone backdrop -->
        <div
          class="absolute inset-y-0 right-0 bg-red-500/15 border-l border-red-500/50"
          :style="{ width: `${(1 - redlineRatio) * 100}%` }"
        />
        <!-- Live RPM fill -->
        <div
          class="h-full transition-[width] duration-75"
          :class="barColor"
          :style="{ width: `${rpmRatio * 100}%` }"
        />
      </div>

      <div class="flex justify-between text-[11px] font-medium tabular-nums text-slate-500 px-0.5">
        <span v-for="t in ticks" :key="t">{{ t }}</span>
      </div>
    </div>

    <!-- Center Gear + Speed Hero -->
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center py-2">
      <!-- Gear Box -->
      <div
        class="relative flex flex-col items-center justify-center rounded-2xl bg-slate-950/70 border border-slate-800/80 py-5 px-4"
      >
        <span class="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-400 mb-1"
          >Gear</span
        >
        <div class="flex items-baseline gap-3">
          <span
            class="text-8xl font-black leading-none tabular-nums tracking-tight"
            :class="
              telemetry.flags.revLimitBlink
                ? 'text-fuchsia-400 drop-shadow-[0_0_18px_rgba(232,121,249,0.55)]'
                : 'text-white'
            "
          >
            {{ displayGear }}
          </span>

          <div
            v-if="hasSuggestedGear"
            class="flex flex-col items-center rounded-lg bg-red-500/20 border border-red-500/60 px-2.5 py-1 animate-pulse"
          >
            <span class="text-[9px] font-bold uppercase tracking-wider text-red-300">Shift</span>
            <span class="text-2xl font-black tabular-nums leading-none text-red-400">
              {{ telemetry.suggestedGear }}
            </span>
          </div>
        </div>
      </div>

      <!-- Speed Box -->
      <div
        class="flex flex-col items-center justify-center rounded-2xl bg-slate-950/70 border border-slate-800/80 py-5 px-4"
      >
        <span class="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-400 mb-1"
          >Speed</span
        >
        <span class="text-7xl font-black leading-none tabular-nums tracking-tight text-white">
          {{ displaySpeed }}
        </span>
        <span class="mt-2 text-xs font-bold uppercase tracking-[0.22em] text-sky-400">
          {{ unit === 'kmh' ? 'KM/H' : 'MPH' }}
        </span>
      </div>
    </div>

    <!-- Assist & Car Flag Indicators -->
    <div class="grid grid-cols-3 sm:grid-cols-6 gap-2">
      <div
        class="rounded-lg border px-2 py-1.5 text-center text-[11px] font-bold tracking-wider uppercase transition-colors"
        :class="
          telemetry.flags.tcsActive
            ? 'bg-amber-500/25 border-amber-400 text-amber-300'
            : 'bg-slate-900/60 border-slate-800 text-slate-600'
        "
      >
        TCS
      </div>
      <div
        class="rounded-lg border px-2 py-1.5 text-center text-[11px] font-bold tracking-wider uppercase transition-colors"
        :class="
          telemetry.flags.asmActive
            ? 'bg-amber-500/25 border-amber-400 text-amber-300'
            : 'bg-slate-900/60 border-slate-800 text-slate-600'
        "
      >
        ASM
      </div>
      <div
        class="rounded-lg border px-2 py-1.5 text-center text-[11px] font-bold tracking-wider uppercase transition-colors"
        :class="
          telemetry.flags.revLimitBlink
            ? 'bg-fuchsia-500/25 border-fuchsia-400 text-fuchsia-300'
            : 'bg-slate-900/60 border-slate-800 text-slate-600'
        "
      >
        REV
      </div>
      <div
        class="rounded-lg border px-2 py-1.5 text-center text-[11px] font-bold tracking-wider uppercase transition-colors"
        :class="
          telemetry.flags.handbrake
            ? 'bg-red-500/25 border-red-400 text-red-300'
            : 'bg-slate-900/60 border-slate-800 text-slate-600'
        "
      >
        H-BRK
      </div>
      <div
        class="rounded-lg border px-2 py-1.5 text-center text-[11px] font-bold tracking-wider uppercase transition-colors"
        :class="
          telemetry.flags.highBeams
            ? 'bg-blue-500/25 border-blue-400 text-blue-300'
            : telemetry.flags.lights
              ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-300'
              : 'bg-slate-900/60 border-slate-800 text-slate-600'
        "
      >
        {{ telemetry.flags.highBeams ? 'HIGH' : 'LIGHTS' }}
      </div>
      <div
        class="rounded-lg border px-2 py-1.5 text-center text-[11px] font-bold tracking-wider uppercase transition-colors"
        :class="
          telemetry.flags.paused
            ? 'bg-yellow-500/25 border-yellow-400 text-yellow-300'
            : telemetry.flags.carOnTrack
              ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-400'
              : 'bg-slate-900/60 border-slate-800 text-slate-600'
        "
      >
        {{ telemetry.flags.paused ? 'PAUSED' : telemetry.flags.carOnTrack ? 'TRACK' : 'PIT' }}
      </div>
    </div>
  </div>
</template>
