// Game Book Hub: адресът на хъба, дали книгата е отворена през него и краищата.
import { gbh } from './gbh.js'

export const HUB_URL = 'https://gamebookhub.com'
/** къде води бутонът ← (блокът в хъба) */
export const HUB_BACK = `${HUB_URL}/#books`

/** отворена като път на хъба (gamebookhub.com/inshape/) */
export const inHub =
  typeof location !== 'undefined' && /(^|\.)gamebookhub\.com$/.test(location.hostname)

/** открит край → в профила в хъба („N от M края“). Без връзка с хъба се пази и се праща по-късно. */
export function reportEnding(id) {
  if (id) gbh.ending(String(id)).catch(() => {})
}

/** краищата, открити преди връзката с хъба (или на друго устройство) – от запазената игра в localStorage */
export function reportSavedEndings(key = 'forma.game.v1', field = 'badges') {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || 'null')
    const v = field ? saved?.[field] : saved
    // { id: брой/дата } или [id, …]
    const ids = Array.isArray(v) ? v : v && typeof v === 'object' ? Object.keys(v) : []
    const known = new Set(gbh.localEndings())
    for (const id of ids) if (!known.has(id)) reportEnding(id)
  } catch {
    /* няма запис или е повреден */
  }
}

/** „Докъде си стигнал“ в профила в хъба: дните от 40-дневното предизвикателство (само при промяна) */
let lastDays = -1
export function reportDays(n, total = 40) {
  if (!n || n === lastDays) return
  lastDays = n
  gbh.status({
    label: `Ден ${n} от ${total}`,
    label_en: `Day ${n} of ${total}`,
    percent: Math.round((Math.min(n, total) / total) * 100),
  })
}
