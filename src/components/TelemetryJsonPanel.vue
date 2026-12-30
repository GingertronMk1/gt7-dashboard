<script setup lang="ts">
import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { Check, Code2, Copy } from 'lucide-vue-next'
import { useTelemetryStore } from '../stores/telemetry'

const { telemetry } = storeToRefs(useTelemetryStore())
const copied = ref(false)

const formattedJson = computed(() => JSON.stringify(telemetry.value, null, 2))

async function copyJson() {
  try {
    await navigator.clipboard.writeText(formattedJson.value)
    copied.value = true
    setTimeout(() => {
      copied.value = false
    }, 1500)
  } catch {
    // Ignore clipboard errors in restricted contexts
  }
}
</script>

<template>
  <section class="dash-panel rounded-2xl p-4 space-y-3">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <Code2 class="h-4 w-4 text-sky-400" />
        <h2 class="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
          Telemetry JSON
        </h2>
        <span
          class="rounded bg-amber-500/15 border border-amber-500/40 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300"
        >
          DEV
        </span>
      </div>

      <div class="flex items-center gap-2">
        <span class="text-[11px] font-mono text-slate-500"> packet #{{ telemetry.packetId }} </span>
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/80 hover:bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-300 transition-colors"
          @click="copyJson"
        >
          <Check v-if="copied" class="h-3.5 w-3.5 text-emerald-400" />
          <Copy v-else class="h-3.5 w-3.5" />
          <span>{{ copied ? 'Copied' : 'Copy JSON' }}</span>
        </button>
      </div>
    </div>

    <pre
      class="max-h-96 overflow-auto rounded-xl bg-slate-950/90 border border-slate-800/80 p-4 text-xs font-mono leading-relaxed text-slate-200 tabular-nums"
    ><code>{{ formattedJson }}</code></pre>
  </section>
</template>
