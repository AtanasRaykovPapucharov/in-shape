<template>
  <q-page>
    <TopBar :title="$t('mind.test.title')" @back="leave" />
    <div class="wrap play">
      <template v-if="phase === 'idle'">
        <h1>{{ $t('mind.test.title') }}</h1>
        <p class="lead">{{ $t('mind.test.text') }}</p>
        <button v-for="(t, k) in TESTS" :key="k" type="button" class="pick" @click="begin(k)">
          <strong>{{ $t(`mind.test.${k}`) }}</strong>
          <span>{{ $t('mind.test.size', { n: t.plan.length, m: t.minutes }) }}</span>
        </button>
        <p class="sub">{{ $t('mind.test.honest') }}</p>
      </template>

      <template v-else-if="phase === 'play'">
        <div class="status num">
          <span>{{ index + 1 }}/{{ plan.length }}</span>
          <span class="bar"><i :style="{ transform: `scaleX(${index / plan.length})` }" /></span>
          <span :class="{ late: left < 60 }">{{ clock(left) }}</span>
        </div>
        <PuzzleCard :key="index" :q="q" :reveal="false" @answer="answer" />
        <q-btn flat no-caps class="skip" :label="$t('mind.test.skip')" @click="answer(null)" />
      </template>

      <template v-else>
        <p class="sub">{{ $t(`mind.test.${kind}`) }}</p>
        <h1 class="score num">{{ result.total }}</h1>
        <p class="lead">
          {{ $t('mind.test.points', { n: right.filter(Boolean).length, all: plan.length }) }}
          <template v-if="before">{{
            $t(diff > 0 ? 'mind.test.up' : diff < 0 ? 'mind.test.down' : 'mind.test.same', {
              n: Math.abs(diff),
            })
          }}</template>
        </p>
        <MindRadar :areas="result.areas" :before="before?.areas" />
        <p v-if="result.areas[strong] > result.areas[weak]">
          {{
            $t('mind.test.advice', {
              strong: $t(`mind.areas.${strong}.name`),
              weak: $t(`mind.areas.${weak}.name`),
            })
          }}
        </p>
        <q-btn
          no-caps
          unelevated
          class="btn"
          :to="weakGame === 'poses' ? '/memory' : `/play/${weakGame}`"
          :label="$t('mind.test.train', { what: $t(`mind.games.${weakGame}.name`) })"
        />
        <q-btn no-caps unelevated class="btn quiet" to="/mind" :label="$t('mind.other')" />
        <p class="sub">{{ $t('mind.test.honest') }}</p>
        <details v-if="mistakes.length" class="fold">
          <summary>{{ $t('mind.test.mistakes', { n: mistakes.length }) }}</summary>
          <div v-for="m in mistakes" :key="m.i" class="mistake">
            <PuzzleCard :q="m.q" :answer="m.given" review />
            <p v-for="(w, i) in m.q.why" :key="i">
              {{ say(w)
              }}<template v-if="w.list">
                {{ w.list.map((k) => say({ key: k })).join(', ') }}.</template
              >
            </p>
          </div>
        </details>
      </template>
    </div>

    <q-dialog v-model="leaving">
      <div class="sheet stack w-mind ask">
        <h2>{{ $t('mind.test.leave') }}</h2>
        <q-btn v-close-popup no-caps unelevated class="btn" :label="$t('mind.test.stay')" />
        <q-btn
          no-caps
          unelevated
          class="btn quiet"
          :label="$t('mind.test.quit')"
          @click="$router.push('/mind')"
        />
      </div>
    </q-dialog>
  </q-page>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, shallowRef } from 'vue'
import { useRouter } from 'vue-router'
import MindRadar from '@/components/MindRadar.vue'
import PuzzleCard from '@/components/PuzzleCard.vue'
import TopBar from '@/components/TopBar.vue'
import { useGame } from '@/stores/game'
import { useCheer } from '@/composables/useCheer'
import { useSay } from '@/composables/useSay'
import { AREAS, GAMES, TESTS, isRight, scoreTest } from '@/mind/games'
import { makeRandom } from '@/mind/random'

const router = useRouter()
const store = useGame()
const cheer = useCheer()
const say = useSay()

const phase = ref('idle') // idle | play | over
const kind = ref('short')
const plan = computed(() => TESTS[kind.value].plan)
const questions = shallowRef([])
const given = ref([])
const right = ref([])
const index = ref(0)
const q = computed(() => questions.value[index.value])
const left = ref(0)
const result = ref(null)
const before = ref(null)
let end = 0
let timer = 0

const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

function begin(k) {
  kind.value = k
  const random = makeRandom()
  questions.value = plan.value.map(([id, level]) => GAMES[id].make(level, random))
  given.value = []
  right.value = []
  index.value = 0
  before.value = [...store.mindTests].reverse().find((t) => t.kind === k) ?? null
  end = Date.now() + TESTS[k].minutes * 60_000
  left.value = TESTS[k].minutes * 60
  phase.value = 'play'
  timer = setInterval(() => {
    left.value = Math.max(0, (end - Date.now()) / 1000)
    if (!left.value) finish()
  }, 250)
}
function answer(value) {
  given.value.push(value)
  right.value.push(isRight(q.value, value))
  if (index.value + 1 >= plan.value.length) finish()
  else index.value++
}
function finish() {
  clearInterval(timer)
  leaving.value = false
  result.value = scoreTest(kind.value, right.value)
  phase.value = 'over'
  window.scrollTo(0, 0)
  const secs = Math.round(TESTS[kind.value].minutes * 60 - left.value)
  cheer(store.saveMindTest({ kind: kind.value, secs, ...result.value }))
}
const diff = computed(() => (before.value ? result.value.total - before.value.total : 0))
const ranked = computed(() =>
  Object.keys(AREAS).sort((a, b) => result.value.areas[b] - result.value.areas[a]),
)
const strong = computed(() => ranked.value[0])
const weak = computed(() => ranked.value.at(-1))
const weakGame = computed(() => AREAS[weak.value].at(-1))
const mistakes = computed(() =>
  questions.value
    .map((item, i) => ({ q: item, i, given: given.value[i] ?? null, ok: right.value[i] }))
    .filter((m) => !m.ok),
)

const leaving = ref(false)
function leave() {
  if (phase.value === 'play') leaving.value = true
  else router.push('/mind')
}
onBeforeUnmount(() => clearInterval(timer))
</script>

<style lang="scss" scoped>
.play {
  max-width: 520px;
  display: grid;
  gap: 16px;
}
.lead {
  font-size: 20px;
  line-height: 1.4;
}
.pick {
  display: grid;
  gap: 4px;
  padding: 20px 22px;
  border: 0;
  border-radius: 22px;
  background: var(--accent);
  color: var(--on-accent);
  font: inherit;
  text-align: start;
  cursor: pointer;
  strong {
    font-family: var(--display);
    font-weight: 800;
    font-size: 34px;
    line-height: 1;
  }
}
.status {
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: 14px;
  font-weight: 750;
}
.late {
  color: var(--mark);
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
    transition: transform 0.25s;
  }
}
.skip {
  color: var(--sub);
  min-height: 48px;
}
.score {
  font-size: 150px;
  line-height: 0.8;
}
.fold {
  border-top: 1px solid var(--line);
  summary {
    min-height: 60px;
    display: flex;
    align-items: center;
    font-family: var(--display);
    font-weight: 800;
    font-size: 28px;
    cursor: pointer;
    &::after {
      content: '+';
      margin-inline-start: auto;
      color: var(--sub);
    }
  }
}
.mistake {
  display: grid;
  gap: 8px;
  padding: 12px 0 32px;
}
.ask {
  border-radius: 24px !important;
}
</style>
