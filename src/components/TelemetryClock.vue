<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { Clock } from 'lucide-vue-next'
import { useTelemetryStore } from '../stores/telemetry'

const { telemetry } = storeToRefs(useTelemetryStore())

const formattedTime = computed(() => {
  const ts = telemetry.value.timestamp
  if (!Number.isFinite(ts) || ts <= 0) return '--:--:--'
  const d = new Date(ts)
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  const ss = String(d.getSeconds()).padStart(2, '0')
  return `${hh}:${mm}:${ss}`
})
</script>

<template>
  <div
    class="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1 text-xs font-mono font-semibold tabular-nums text-slate-200"
    title="Telemetry payload timestamp"
  >
    <Clock class="h-3.5 w-3.5 text-slate-400" />
    <span>{{ formattedTime }}</span>
  </div>
</template>
