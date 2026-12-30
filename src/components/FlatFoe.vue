<template>
  <!-- the five guardians: everyday habits that keep us on the sofa -->
  <svg
    viewBox="0 0 120 120"
    class="foe"
    :class="{ hit, beaten }"
    :role="label ? 'img' : null"
    :aria-label="label || null"
    :aria-hidden="label ? null : 'true'"
  >
    <g v-if="n === 1">
      <path d="M20 46c0-12 8-20 20-20h40c12 0 20 8 20 20v22H20z" fill="#B8325A" />
      <path d="M60 28v40" stroke="#8D2142" stroke-width="3" />
      <path
        d="M10 60a11 11 0 0 1 22 0v12h56V60a11 11 0 0 1 22 0v34a6 6 0 0 1-6 6H16a6 6 0 0 1-6-6z"
        fill="#D9456F"
      />
      <path d="M22 100v10M98 100v10" stroke="#5E1630" stroke-width="7" stroke-linecap="round" />
      <path
        d="M44 85q16 12 32 0"
        stroke="#5E1630"
        stroke-width="4"
        fill="none"
        stroke-linecap="round"
      />
    </g>
    <g v-else-if="n === 2">
      <path
        d="M34 98l-10 12M86 98l10 12"
        stroke="#1C4B5C"
        stroke-width="7"
        stroke-linecap="round"
      />
      <circle cx="32" cy="26" r="15" fill="#F6B73C" />
      <circle cx="88" cy="26" r="15" fill="#F6B73C" />
      <circle cx="60" cy="64" r="44" fill="#1F6F86" />
      <circle cx="60" cy="64" r="35" fill="#E9F6F8" />
      <path
        d="M47 86q13-9 26 0"
        stroke="#1C4B5C"
        stroke-width="4"
        fill="none"
        stroke-linecap="round"
      />
      <path
        d="M92 8h14L92 24h14M106 32h9l-9 10h9"
        stroke="#F6B73C"
        stroke-width="4"
        fill="none"
        stroke-linejoin="round"
        stroke-linecap="round"
      />
    </g>
    <g v-else-if="n === 3">
      <path
        d="M26 74q-18 4-16 22M94 74q18 4 16 22"
        stroke="#4B3F8F"
        stroke-width="7"
        fill="none"
        stroke-linecap="round"
      />
      <rect x="28" y="8" width="64" height="104" rx="14" fill="#5B4DB0" />
      <rect x="35" y="18" width="50" height="84" rx="7" fill="#CFC8FF" />
      <path
        d="M42 74h36M42 84h36M42 94h22"
        stroke="#8D80DC"
        stroke-width="5"
        stroke-linecap="round"
      />
      <path d="M48 62h24" stroke="#2E2566" stroke-width="4" stroke-linecap="round" />
    </g>
    <g v-else-if="n === 4">
      <rect x="16" y="20" width="88" height="88" rx="12" fill="#F4F7F8" />
      <path d="M16 44V32a12 12 0 0 1 12-12h64a12 12 0 0 1 12 12v12z" fill="#E8573F" />
      <path d="M38 12v16M82 12v16" stroke="#6E2417" stroke-width="7" stroke-linecap="round" />
      <path
        d="M46 92q14-10 28 4"
        stroke="#33454D"
        stroke-width="4"
        fill="none"
        stroke-linecap="round"
      />
      <path d="M104 78v18a12 12 0 0 1-12 12H76z" fill="#C5D3D8" />
    </g>
    <g v-else>
      <path
        d="M60 6c26 0 42 20 42 46 0 22 6 40 12 58-12-2-16-8-24-8s-12 10-20 10-8-8-14-8-10 8-18 8-8-10-16-10-10 6-16 8c6-20 12-36 12-58C18 26 34 6 60 6z"
        fill="#2A2733"
      />
      <path
        d="M46 76q14 10 28 0"
        stroke="#8B859C"
        stroke-width="4"
        fill="none"
        stroke-linecap="round"
      />
    </g>
    <g :transform="eyes" class="eyes">
      <template v-if="beaten">
        <path
          d="M-17-5l9 9m0-9l-9 9M8-5l9 9m0-9l-9 9"
          stroke="#12303F"
          stroke-width="4"
          stroke-linecap="round"
        />
      </template>
      <template v-else>
        <circle cx="-12" r="8" fill="#fff" />
        <circle cx="12" r="8" fill="#fff" />
        <circle cx="-10" cy="1" r="3.6" fill="#12303F" />
        <circle cx="10" cy="1" r="3.6" fill="#12303F" />
        <path d="M-22-9l14 4M22-9l-14 4" stroke="#12303F" stroke-width="4" stroke-linecap="round" />
      </template>
    </g>
  </svg>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  n: { type: Number, required: true },
  hit: { type: Boolean, default: false },
  beaten: { type: Boolean, default: false },
  label: { type: String, default: '' },
})
const eyes = computed(() => `translate(60 ${{ 1: 50, 2: 60, 3: 42, 4: 68, 5: 48 }[props.n]})`)
</script>

<style scoped>
.foe {
  display: block;
  width: 100%;
  height: 100%;
}
.beaten {
  opacity: 0.75;
  transform: rotate(-9deg);
}
.hit {
  animation: hit 0.5s;
}
@keyframes hit {
  25% {
    transform: translateX(8px) rotate(7deg);
  }
  60% {
    transform: translateX(-4px) rotate(-3deg);
  }
}
</style>
