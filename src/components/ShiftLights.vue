<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useTelemetryStore } from '../stores/telemetry'

const { telemetry } = storeToRefs(useTelemetryStore())

const LED_COUNT = 15

const activeCount = computed(() => {
  const max = telemetry.value.maxAlertRpm > 0 ? telemetry.value.maxAlertRpm : 8000
  const start = telemetry.value.minAlertRpm > 0 ? telemetry.value.minAlertRpm * 0.65 : max * 0.55
  if (telemetry.value.rpm <= start) return 0
  const progress = Math.min(
    1,
    Math.max(0, (telemetry.value.rpm - start) / Math.max(1, max - start)),
  )
  return Math.round(progress * LED_COUNT)
})

function ledClasses(index: number) {
  const revLimitBlink = telemetry.value.flags.revLimitBlink
  const isLit = revLimitBlink || index < activeCount.value
  if (!isLit) {
    return 'bg-slate-800/80 border-slate-700/60'
  }
  if (revLimitBlink) {
    return 'bg-fuchsia-500 border-fuchsia-300 shadow-[0_0_16px_rgba(217,70,239,0.95)] animate-pulse'
  }
  if (index < 5) {
    return 'bg-emerald-400 border-emerald-200 shadow-[0_0_12px_rgba(52,211,153,0.85)]'
  }
  if (index < 10) {
    return 'bg-amber-400 border-amber-200 shadow-[0_0_12px_rgba(251,191,36,0.85)]'
  }
  return 'bg-red-500 border-red-300 shadow-[0_0_14px_rgba(239,68,68,0.95)]'
}
</script>

<template>
  <div class="dash-panel rounded-xl px-4 py-2.5 flex items-center justify-between gap-2">
    <div
      v-for="i in LED_COUNT"
      :key="i"
      class="h-3.5 flex-1 rounded-full border transition-all duration-75"
      :class="ledClasses(i - 1)"
    />
  </div>
</template>
