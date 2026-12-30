<template>
  <div class="cmp">
    <div v-for="r in rows" :key="r.id" class="row">
      <strong>{{ $t(`test.${r.id}`) }}</strong>
      <span class="vals num">
        <span class="sub"
          >{{ $t('me.from', { n: r.first.day }) }}: {{ r.show(r.first.value) }}</span
        >
        <template v-if="r.last">
          <span
            >{{ $t('me.from', { n: r.last.day }) }}: <b>{{ r.show(r.last.value) }}</b></span
          >
          <span v-if="r.better" class="better"
            ><q-icon :name="iCheck" size="18px" />{{ $t('test.better') }}</span
          >
          <span v-else-if="r.same" class="sub">{{ $t('test.same') }}</span>
        </template>
      </span>
    </div>
    <p v-if="game.tests.length === 1" class="sub">{{ $t('me.oneTest') }}</p>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useGame } from '@/stores/game'
import { TESTS } from '@/data/tests'
import { iCheck } from '@/icons'

const { t } = useI18n()
const game = useGame()
const rows = computed(() =>
  TESTS.map((x) => {
    const got = game.tests
      .filter((r) => typeof r[x.id] === 'number')
      .map((r) => ({ day: r.day, value: r[x.id] }))
    const first = got[0]
    const last = got.length > 1 ? got[got.length - 1] : null
    const diff = last ? last.value - first.value : 0
    return {
      id: x.id,
      first,
      last,
      better: diff * x.dir > 0,
      same: last && diff === 0,
      show: (v) => (x.scale ? t(`test.${x.scale}[${v}]`) : `${v} ${t(`test.${x.id}Unit`)}`),
    }
  }).filter((r) => r.first),
)
</script>

<style lang="scss" scoped>
.cmp {
  display: grid;
}
.row {
  display: grid;
  gap: 2px;
  padding: 12px 0;
  border-bottom: 1px solid var(--line);
}
.vals {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 16px;
}
.better {
  color: var(--good);
  font-weight: 700;
}
.cmp > p {
  margin-top: 10px;
}
</style>
