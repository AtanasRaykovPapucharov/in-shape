<template>
  <!-- a live miniature of the game itself -->
  <div class="art" :class="id" aria-hidden="true">
    <HeroFigure v-if="id === 'poses'" :pose="keyPose('tree')" fit />
    <span v-else-if="id === 'digits'" class="big num">739</span>
    <span v-else-if="id === 'grid'" class="tri"
      ><i v-for="i in 9" :key="i" :class="{ on: [1, 5, 6].includes(i) }"
    /></span>
    <span v-else-if="id === 'matrix'" class="tri"
      ><PuzzleGlyph
        v-for="i in 8"
        :key="i"
        :shape="['circle', 'square', 'triangle'][(i - 1) % 3]"
        :fill="Math.floor((i - 1) / 3)"
      /><b>?</b></span
    >
    <span v-else-if="id === 'deduce'" class="big">A→B</span>
    <span v-else-if="id === 'odd'" class="tri two"
      ><PuzzleGlyph shape="circle" /><PuzzleGlyph shape="circle" /><PuzzleGlyph
        shape="star" /><PuzzleGlyph shape="circle"
    /></span>
    <span v-else-if="id === 'stroop'" class="ink"><i>A</i><i>б</i><i>В</i></span>
    <span v-else-if="id === 'count'" class="tri"
      ><PuzzleGlyph
        v-for="i in 9"
        :key="i"
        :shape="i % 3 === 1 ? 'star' : 'diamond'"
        :fill="i % 2 ? 2 : 0"
    /></span>
    <span v-else-if="id === 'series'" class="big num">2 4 8</span>
    <span v-else-if="id === 'math'" class="big num">7×8</span>
    <PuzzlePoly v-else-if="id === 'rotate'" :cells="POLY" :turn="30" />
    <PuzzleCubes
      v-else
      :heights="[
        [3, 2],
        [2, 1],
      ]"
    />
  </div>
</template>

<script setup>
import HeroFigure from './HeroFigure.vue'
import PuzzleCubes from './PuzzleCubes.vue'
import PuzzleGlyph from './PuzzleGlyph.vue'
import PuzzlePoly from './PuzzlePoly.vue'
import { keyPose } from '@/figure/animate'

defineProps({ id: { type: String, required: true } })
const POLY = [
  [0, 0],
  [0, 1],
  [0, 2],
  [1, 2],
  [-1, 0],
]
</script>

<style lang="scss" scoped>
.art {
  container-type: inline-size;
  width: 100%;
  aspect-ratio: 1;
  display: grid;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  place-items: center;
  padding: 17%;
  border-radius: 20px;
  background: var(--wash);
  color: var(--mark);
  overflow: hidden;
}
/* a dark window on the light page */
.body--light .art {
  background: var(--deep);
  color: var(--deep-mark);
}
.art.poses,
.body--light .art.poses {
  padding: 12%;
  background: var(--tile);
}
.big {
  font-family: var(--display);
  font-weight: 800;
  font-size: 54cqw;
  line-height: 1;
  white-space: nowrap;
}
.series .big {
  font-size: 46cqw;
}
.tri {
  width: 100%;
  aspect-ratio: 1;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 7%;
  &.two {
    grid-template-columns: 1fr 1fr;
  }
  i {
    aspect-ratio: 1;
    border-radius: 22%;
    background: currentcolor;
    opacity: 0.22;
    &.on {
      opacity: 1;
    }
  }
  b {
    display: grid;
    place-items: center;
    font-size: 22cqw;
    line-height: 1;
  }
}
.ink {
  display: flex;
  gap: 4cqw;
  font-family: var(--display);
  font-weight: 800;
  font-size: 46cqw;
  line-height: 1;
  i {
    font-style: normal;
    color: #ff6464;
    &:nth-child(2) {
      color: #4c9bff;
    }
    &:nth-child(3) {
      color: #2fbf86;
    }
  }
}
</style>
