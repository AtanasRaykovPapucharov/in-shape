<template>
  <div class="puzzle">
    <h2 class="ask" aria-live="polite">{{ say(looking ? q.look : q.ask) }}</h2>

    <div v-if="q.stage" class="stage" :class="q.stage.kind">
      <template v-if="q.stage.kind === 'matrix'">
        <span v-for="(g, i) in q.stage.cells" :key="i" class="cell"
          ><PuzzleGlyph v-bind="g"
        /></span>
        <span class="cell gap">?</span>
      </template>
      <template v-else-if="q.stage.kind === 'lines'">
        <p v-for="(l, i) in q.stage.lines" :key="i">{{ say(l) }}</p>
        <p v-if="q.stage.end" class="end">
          <strong>{{ $t('mind.follows.ask') }}</strong> {{ say(q.stage.end) }}
        </p>
      </template>
      <template v-else-if="q.stage.kind === 'series'">
        <span v-for="(n, i) in q.stage.items" :key="i" class="num">{{ n }}</span><span class="gap"
          >?</span
        >
      </template>
      <span v-else-if="q.stage.kind === 'sum'" class="num">{{ q.stage.text }}</span>
      <span
        v-else-if="q.stage.kind === 'ink'"
        :class="{ flip: q.stage.flip }"
        :style="{ color: INK[q.stage.color] }"
        >{{ $t(`mind.inks.${q.stage.word}`) }}</span
      >
      <template v-else-if="q.stage.kind === 'field'">
        <span class="target"><PuzzleGlyph v-bind="q.stage.target" /></span>
        <span class="items" :style="{ '--n': q.stage.size }">
          <PuzzleGlyph v-for="(g, i) in q.stage.items" :key="i" v-bind="g" />
        </span>
      </template>
      <PuzzlePoly v-else-if="q.stage.kind === 'poly'" :cells="q.stage.cells" />
      <PuzzleCubes v-else-if="q.stage.kind === 'cubes'" :heights="q.stage.heights" />
      <span v-else-if="q.stage.kind === 'digits'" class="num">{{
        looking ? q.stage.text : typed || '…'
      }}</span>
      <div
        v-else-if="q.stage.kind === 'cells'"
        class="board"
        :style="{ '--n': q.stage.size }"
        role="group"
        :aria-label="say(q.ask)"
      >
        <button
          v-for="i in q.stage.size ** 2"
          :key="i"
          type="button"
          :aria-label="`${i}`"
          :aria-pressed="lit(i - 1)"
          :class="{ missed: shown && !marked.includes(i - 1) && q.answer.includes(i - 1) }"
          :disabled="looking || done"
          @click="mark(i - 1)"
        />
      </div>
      <i v-if="looking" class="clock" :style="{ animationDuration: `${q.show}ms` }" />
    </div>

    <div v-if="q.type === 'keys'" class="keys" :class="{ wait: looking }">
      <button
        v-for="k in [1, 2, 3, 4, 5, 6, 7, 8, 9, 'x', 0]"
        :key="k"
        type="button"
        class="num"
        :disabled="looking || done"
        :aria-label="k === 'x' ? $t('mind.erase') : String(k)"
        @click="type(k)"
      >
        <q-icon v-if="k === 'x'" :name="iBack" size="26px" /><template v-else>{{ k }}</template>
      </button>
    </div>
    <div v-else-if="!q.type" class="options" :class="[q.options[0].kind, `n${q.options.length}`]">
      <button
        v-for="(o, i) in q.options"
        :key="i"
        type="button"
        :class="{ right: shown && i === q.answer, wrong: shown && i === given && i !== q.answer }"
        :disabled="done"
        :aria-label="label(o, i)"
        @click="choose(i)"
      >
        <span v-if="o.kind === 'text'" class="num">{{ o.text }}</span>
        <span v-else-if="o.kind === 'say'">{{ say(o) }}</span>
        <PuzzleGlyph v-else-if="o.kind === 'glyph'" v-bind="{ ...o, kind: undefined }" />
        <PuzzlePoly v-else :cells="o.cells" :turn="o.turn" />
      </button>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import PuzzleCubes from './PuzzleCubes.vue'
import PuzzleGlyph from './PuzzleGlyph.vue'
import PuzzlePoly from './PuzzlePoly.vue'
import { useSay } from '@/composables/useSay'
import { iBack } from '@/icons'

/** One question. `reveal` shows the right answer afterwards, `review` shows it at once. */
const props = defineProps({
  q: { type: Object, required: true },
  reveal: { type: Boolean, default: true },
  review: { type: Boolean, default: false },
  answer: { type: [Number, String, Array], default: null },
})
const emit = defineEmits(['answer'])
const { t } = useI18n()
const say = useSay()
const INK = { red: '#ff6464', blue: '#66a8ff', green: '#3ed598', yellow: '#ffd84a' }

const given = ref(null)
const typed = ref('')
const marked = ref([])
const looking = ref(false)
const done = ref(false)
const shown = computed(() => done.value && (props.reveal || props.review))
let timer = 0

watch(
  () => props.q,
  (q) => {
    clearTimeout(timer)
    done.value = props.review
    given.value = props.review ? props.answer : null
    typed.value = props.review && q.type === 'keys' ? (props.answer ?? '') : ''
    marked.value = props.review && q.type === 'cells' ? [...(props.answer ?? [])] : []
    looking.value = Boolean(q.show) && !props.review
    if (looking.value) timer = setTimeout(() => (looking.value = false), q.show)
  },
  { immediate: true },
)
onBeforeUnmount(() => clearTimeout(timer))

function finish(value) {
  done.value = true
  emit('answer', value)
}
function choose(i) {
  given.value = i
  finish(i)
}
function type(k) {
  if (k === 'x') typed.value = typed.value.slice(0, -1)
  else typed.value += k
  if (typed.value.length === props.q.answer.length) finish(typed.value)
}
const lit = (i) => (looking.value ? props.q.stage.on.includes(i) : marked.value.includes(i))
function mark(i) {
  marked.value = marked.value.includes(i)
    ? marked.value.filter((x) => x !== i)
    : [...marked.value, i]
  if (marked.value.length === props.q.answer.length) finish(marked.value)
}
const label = (o, i) =>
  o.kind === 'text' ? o.text : o.kind === 'say' ? say(o) : t('mind.option', { n: i + 1 })
</script>

<style lang="scss" scoped>
.puzzle {
  display: grid;
  gap: 18px;
}
.puzzle button:disabled {
  opacity: 1 !important; /* an answered question stays readable */
}
.ask {
  font-size: 32px;
  text-align: center;
}
.stage {
  position: relative;
  display: grid;
  place-items: center;
  min-height: 150px;
  padding: 20px;
  border-radius: 24px;
  background: var(--wash);
  overflow: hidden;
}
.matrix {
  grid-template-columns: repeat(3, minmax(0, 92px));
  justify-content: center;
  gap: 8px;
  padding: 14px;
  .cell {
    width: 100%;
    aspect-ratio: 1;
    display: grid;
    place-items: center;
    padding: 10%;
    border-radius: 14px;
    background: var(--bg);
  }
}
.gap {
  font-family: var(--display);
  font-weight: 800;
  font-size: 46px;
  line-height: 1;
  color: var(--mark);
}
.lines {
  justify-items: start;
  align-content: center;
  gap: 8px;
  font-size: 20px;
  line-height: 1.35;
  .end {
    margin-top: 8px;
    padding-top: 14px;
    width: 100%;
    border-top: 1px solid var(--line);
  }
}
.series,
.sum,
.digits {
  font-family: var(--display);
  font-weight: 800;
  font-size: clamp(40px, 13vw, 58px);
  line-height: 1;
}
.series {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px 20px;
  .gap {
    font-size: inherit;
  }
}
.sum,
.digits {
  font-size: clamp(56px, 18vw, 84px);
}
.digits {
  letter-spacing: 0.08em;
}
.ink {
  background: #15161f;
  font-family: var(--display);
  font-weight: 800;
  font-size: clamp(64px, 21vw, 104px);
  line-height: 1;
  .flip {
    padding: 0 0.2em 0.08em;
    border: 4px dashed #fff;
    border-radius: 20px;
  }
}
.field {
  grid-template-columns: 72px minmax(0, 1fr);
  gap: 18px;
  .target {
    width: 72px;
    padding: 10px;
    border-radius: 16px;
    background: var(--bg);
    color: var(--mark);
  }
  .items {
    width: 100%;
    max-width: 280px;
    display: grid;
    grid-template-columns: repeat(var(--n), minmax(0, 1fr));
    gap: 4px;
  }
}
.stage.poly svg,
.stage.cubes svg {
  height: 170px;
  color: var(--mark);
}
.stage.cubes svg {
  height: 220px;
}
.board {
  width: min(100%, 300px);
  display: grid;
  grid-template-columns: repeat(var(--n), minmax(0, 1fr));
  gap: 7px;
  button {
    aspect-ratio: 1;
    padding: 0;
    border: 0;
    border-radius: 12px;
    background: var(--bg);
    cursor: pointer;
    transition: background 0.12s;
    touch-action: manipulation;
    &[aria-pressed='true'] {
      background: var(--accent);
    }
    &.missed {
      box-shadow: inset 0 0 0 4px var(--mark);
    }
    &:disabled {
      cursor: default;
    }
  }
}
/* the time left to look */
.clock {
  position: absolute;
  inset: auto 0 0;
  height: 6px;
  background: var(--accent);
  transform-origin: 0 50%;
  animation: run linear both;
}
@keyframes run {
  to {
    transform: scaleX(0);
  }
}
.options {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  button {
    min-height: 64px;
    padding: 10px 12px;
    border: 0;
    border-radius: 18px;
    background: var(--wash);
    color: var(--ink);
    font: inherit;
    font-size: 19px;
    font-weight: 700;
    line-height: 1.2;
    cursor: pointer;
    touch-action: manipulation;
    transition: box-shadow 0.12s;
    &:disabled {
      cursor: default;
    }
    &.right {
      background: var(--good);
      color: #fff;
    }
    &.wrong {
      background: #b8325a;
      color: #fff;
    }
  }
  .num {
    font-family: var(--display);
    font-weight: 800;
    font-size: 36px;
    line-height: 1;
  }
  &.glyph button {
    aspect-ratio: 1;
    padding: 12%;
  }
  &.poly button {
    height: 128px;
    color: var(--ink);
    &.right,
    &.wrong {
      color: #fff;
    }
  }
  &.glyph,
  &.n3,
  &.n5,
  &.n6 {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  &.glyph.n4 {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
.body--dark .options .right {
  color: #10221b;
}
.keys {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  button {
    min-height: 58px;
    border: 0;
    border-radius: 16px;
    background: var(--wash);
    color: var(--ink);
    font-family: var(--display);
    font-weight: 800;
    font-size: 34px;
    line-height: 1;
    cursor: pointer;
    touch-action: manipulation;
  }
  &.wait button:disabled {
    opacity: 0.35 !important;
  }
}
</style>
