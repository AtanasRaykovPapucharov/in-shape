<template>
  <div class="ch">
    <router-link to="/trail" class="road" :aria-label="$t('home.openTrail')">
      <strong class="display num">{{
        game.finished ? $t('trail.summit') : $t('home.dayOf', { n: game.current })
      }}</strong>
      <span class="days" aria-hidden="true"
        ><i :style="{ width: `${(game.done / DAYS) * 100}%` }"
      /></span>
    </router-link>
    <q-btn
      no-caps
      unelevated
      class="btn"
      :to="ready ? `/day/${game.current}` : '/trail'"
      :label="$t(ready ? 'trail.startDay' : 'home.openTrail', { n: game.current })"
    />
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useGame } from '@/stores/game'
import { useSettings } from '@/stores/settings'
import { DAYS } from '@/data/plan'

const game = useGame()
const settings = useSettings()
const ready = computed(() => !game.finished && (!game.waiting || settings.freePace))
</script>

<style lang="scss" scoped>
.ch {
  display: grid;
  gap: 14px;
}
.road {
  display: grid;
  gap: 10px;
  color: #fff;
  text-decoration: none;
}
.display {
  font-size: 30px;
  line-height: 1;
}
@media (max-height: 740px) and (max-width: 759px) {
  .display {
    font-size: 23px;
  }
}
/* forty steps; the walked ones light up in all colours */
.days {
  display: block;
  height: 10px;
  background: rgb(255 255 255 / 0.32);
  mask: repeating-linear-gradient(90deg, #000 0 calc(2.5% - 3px), transparent 0 2.5%);
  i {
    display: block;
    height: 100%;
    background: linear-gradient(90deg, #ffd257, #ff8a5b, #ff6fa3, #a98bff, #6fb3ff, #5fd6a4);
    background-size: min(640px, 100vw) 100%;
  }
}
.btn {
  min-height: 60px;
  font-size: 20px;
}
/* a phone lying on its side */
@media (max-height: 480px) {
  .ch {
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: end;
  }
}
</style>
