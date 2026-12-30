import { defineStore } from 'pinia'
import { buildDay, buildFree, breathStep, exerciseSteps, LEVELS, stageOf } from '@/data/plan'
import { EXERCISES } from '@/data/exercises'
import { useGame } from './game'

/** The session being played right now. Not persisted: a reload returns to the trail. */
export const useSession = defineStore('session', {
  state: () => ({
    kind: null, // day | free | breath | exercise
    day: null,
    steps: [],
    back: '/',
    result: null,
  }),
  actions: {
    begin(kind, steps, { day = null, back = '/' } = {}) {
      this.$patch({ kind, day, steps, back, result: null })
    },
    startDay(day) {
      const { level, conditions } = useGame().profile
      this.begin('day', buildDay(day, { level, conditions }), { day, back: `/day/${day}` })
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
    /** Falling asleep: long exhales, then a slow walk through the body. */
    sleep() {
      const steps = [breathStep('longExhale', 300), ...exerciseSteps('savasana', { secs: 600 })]
      this.begin('sleep', steps, { back: '/sleep' })
    },
    breath(id, secs, kind = 'breath') {
      const steps = [breathStep(id, secs, stageOf(useGame().current))]
      this.begin(kind, steps, { back: kind === 'mudra' ? '/mind' : '/spirit' })
    },
  },
})
