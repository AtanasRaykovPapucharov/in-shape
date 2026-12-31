import { defineStore } from 'pinia'
import {
  buildDay,
  buildFree,
  buildShort,
  breathStep,
  exerciseSteps,
  LEVELS,
  stageOf,
} from '@/data/plan'
import { EXERCISES } from '@/data/exercises'
import { buildKriya } from '@/data/kriyas'
import { useGame } from './game'

/** The session being played right now. Not persisted: a reload returns to the trail. */
export const useSession = defineStore('session', {
  state: () => ({
    kind: null, // day | free | breath | exercise | mudra | kriya
    day: null,
    kriya: null,
    short: false,
    steps: [],
    back: '/',
    result: null,
  }),
  actions: {
    begin(kind, steps, { day = null, kriya = null, short = false, back = '/' } = {}) {
      this.$patch({ kind, day, kriya, short, steps, back, result: null })
    },
    startDay(day, short = false) {
      const build = short ? buildShort : buildDay
      this.begin('day', build(day, useGame().profile), {
        short,
        day,
        back: `/day/${day}`,
      })
    },
    free(focus, minutes) {
      const game = useGame()
      this.begin(
        'free',
        buildFree({
          focus,
          minutes,
          unlocked: Object.keys(EXERCISES).filter(game.isOpen.exercise),
          conditions: game.profile.conditions,
          stage: stageOf(game.current),
        }),
        { back: '/body' },
      )
    },
    exercise(id) {
      const game = useGame()
      this.begin(
        'exercise',
        exerciseSteps(id, {
          stage: stageOf(game.current),
          factor: LEVELS[game.profile.level] ?? 1,
        }),
        { back: `/exercises/${id}` },
      )
    },
    startKriya(id, length) {
      const { conditions } = useGame().profile
      this.begin('kriya', buildKriya(id, { length, conditions }), {
        kriya: id,
        back: `/kriya/${id}`,
      })
    },
    breath(id, secs, kind = 'breath') {
      const steps = [breathStep(id, secs, stageOf(useGame().current))]
      this.begin(kind, steps, { back: kind === 'mudra' ? '/mind' : '/spirit' })
    },
  },
})
