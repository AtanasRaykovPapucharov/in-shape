<template>
  <!-- the 24 hands: drawings, or the same hands in 3D -->
  <button
    v-if="can3d()"
    type="button"
    class="mode"
    :aria-pressed="settings.mudras3d"
    :aria-label="$t('world.seeIn3d')"
    @click="settings.mudras3d = !settings.mudras3d"
  >
    3D
  </button>
</template>

<script setup>
import { can3d } from '@/composables/use3d'
import { useSettings } from '@/stores/settings'

const settings = useSettings()
</script>

<style lang="scss" scoped>
.mode {
  min-width: 56px;
  min-height: 44px;
  padding: 0 14px;
  border: 0;
  border-radius: 22px;
  box-shadow: inset 0 0 0 2px rgb(255 255 255 / 0.6);
  background: rgb(10 14 40 / 0.45);
  color: #fff;
  font: inherit;
  font-size: 17px;
  font-weight: 800;
  line-height: 1;
  cursor: pointer;
  transition: background-color 0.2s;
  &[aria-pressed='true'] {
    box-shadow: none;
    background: #fff;
    color: #14143c;
  }
}
</style>
