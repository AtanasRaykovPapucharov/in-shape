<template>
  <q-page>
    <TopBar :title="$t(`mind.games.${id}.name`)" @back="$router.push('/mind')" />
    <div class="wrap play">
      <!-- before -->
      <template v-if="phase === 'idle'">
        <div class="icon"><GameArt :id="id" /></div>
        <h1>{{ $t(`mind.games.${id}.name`) }}</h1>
        <p class="lead">{{ $t(`mind.games.${id}.how`) }}</p>
        <p class="sub">
          {{ $t(game.sprint ? 'mind.sprint' : 'mind.rounds', { n: game.sprint ?? ROUNDS }) }}
        </p>
        <q-btn no-caps unelevated class="btn" :label="$t('common.start')" @click="begin" />
        <p v-if="saved" class="sub num">
          {{ $t('mind.record', { level: saved.level, best: saved.best }) }}
        </p>
      </template>

      <!-- playing -->
      <template v-else-if="phase === 'play'">
        <div class="status num">
          <span>{{ $t('mind.level', { n: level }) }}</span>
          <span class="bar"><i :style="{ transform: `scaleX(${progress})` }" /></span>
          <span>{{ game.sprint ? right : `${index + 1}/${ROUNDS}` }}</span>
        </div>
        <PuzzleCard :key="serial" :q="q" @answer="answer" />
        <div v-if="wrong" class="why" role="status">
          <p v-for="(w, i) in q.why" :key="i">
            {{ say(w)
            }}<template v-if="w.list">
              {{ w.list.map((k) => say({ key: k })).join(', ') }}.</template
            >
          </p>
          <q-btn no-caps unelevated class="btn" :label="$t('common.next')" @click="next" />
        </div>
      </template>

      <!-- after -->
      <template v-else>
        <h1 class="score num">{{ game.sprint ? right : `${right}/${ROUNDS}` }}</h1>
        <p class="lead">{{ $t(right >= goal ? 'mind.won' : 'mind.lost', { n: goal }) }}</p>
        <p class="sub num">{{ $t('mind.reached', { n: top }) }}</p>
        <q-btn no-caps unelevated class="btn" :label="$t('memory.again')" @click="begin" />
        <q-btn
          no-caps
          unelevated
          class="btn quiet"
          :label="$t('mind.other')"
          @click="$router.push('/mind')"
        />
      </template>
    </div>
  </q-page>
</template>

<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import GameArt from '@/components/GameArt.vue'
import PuzzleCard from '@/components/PuzzleCard.vue'
import TopBar from '@/components/TopBar.vue'
import { useGame } from '@/stores/game'
import { useSettings } from '@/stores/settings'
import { useCheer } from '@/composables/useCheer'
import { useSay } from '@/composables/useSay'
import { GAMES, ROUNDS, goalFor, isRight } from '@/mind/games'
import { MAX_LEVEL } from '@/mind/puzzles'
import { makeRandom } from '@/mind/random'
import { buzz, cue, unlockAudio } from '@/audio/engine'

const route = useRoute()
const router = useRouter()
const store = useGame()
const settings = useSettings()
const cheer = useCheer()
const say = useSay()

const known = Object.hasOwn(GAMES, route.params.game)
if (!known) router.replace('/mind')
const id = known ? route.params.game : 'matrix'
const game = GAMES[id]
const goal = goalFor(id)
const saved = computed(() => store.mind[id])

const random = makeRandom()
const phase = ref('idle') // idle | play | over
const level = ref(1)
const top = ref(1)
const index = ref(0)
const right = ref(0)
const serial = ref(0)
const wrong = ref(false)
const q = ref(null)
const left = ref(1)
const progress = computed(() => (game.sprint ? left.value : index.value / ROUNDS))
let timer = 0
let wait = 0
let last = ''

function deal() {
  // never the same question twice in a row
  do q.value = game.make(level.value, random)
  while (JSON.stringify(q.value) === last)
  last = JSON.stringify(q.value)
  wrong.value = false
  serial.value++
}
function begin() {
  unlockAudio()
  level.value = top.value = store.startLevel(id)
  index.value = right.value = 0
  phase.value = 'play'
  left.value = 1
  deal()
  if (!game.sprint) return
  const end = Date.now() + game.sprint * 1000
  clearInterval(timer)
  timer = setInterval(() => {
    left.value = Math.max(0, (end - Date.now()) / (game.sprint * 1000))
    if (!left.value) finish()
  }, 100)
}
function answer(value) {
  const ok = isRight(q.value, value)
  if (ok) {
    right.value++
    level.value = Math.min(MAX_LEVEL, level.value + (game.sprint && right.value % 3 ? 0 : 1))
    top.value = Math.max(top.value, level.value)
    if (settings.cues) cue('tick', 0.5)
  } else {
    level.value = Math.max(1, level.value - 1)
    if (settings.haptics) buzz([80])
  }
  if (game.sprint) wait = setTimeout(next, ok ? 160 : 700)
  else if (ok) wait = setTimeout(next, 750)
  else wrong.value = true
}
function next() {
  if (phase.value !== 'play') return
  index.value++
  if (!game.sprint && index.value >= ROUNDS) finish()
  else deal()
}
function finish() {
  clearInterval(timer)
  clearTimeout(wait)
  phase.value = 'over'
  cheer(store.saveGame(id, { right: right.value, level: level.value }))
}
onBeforeUnmount(() => {
  clearInterval(timer)
  clearTimeout(wait)
})
</script>

<style lang="scss" scoped>
.play {
  max-width: 520px;
  display: grid;
  gap: 16px;
}
.icon {
  width: 180px;
  margin-inline: auto;
}
.lead {
  font-size: 20px;
  line-height: 1.4;
}
.status {
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: 14px;
  font-weight: 750;
}
.bar {
  height: 10px;
  border-radius: 99px;
  background: var(--wash);
  overflow: hidden;
  i {
    display: block;
    height: 100%;
    background: var(--accent);
    transform-origin: 0 50%;
    transition: transform 0.2s linear;
  }
}
.why {
  display: grid;
  gap: 6px;
  font-size: 18px;
  .btn {
    margin-top: 8px;
  }
}
.score {
  font-size: 130px;
  line-height: 0.85;
}
</style>
