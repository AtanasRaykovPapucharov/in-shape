/**
 * Background music, short cues and spoken guidance.
 * Tracks are PERIOD seconds long plus a 2 s overlap, so looping the inner
 * window is seamless whatever padding the MP3 decoder adds.
 */
const PERIOD = 64
const LOOP_FROM = 0.6
const base = import.meta.env.BASE_URL ?? './'

let ctx = null
let music = null // { id, source, gain }
let wanted = null
let volume = 0.5
const buffers = new Map()

function context() {
  if (!ctx) {
    const AC = window.AudioContext ?? window.webkitAudioContext
    if (!AC) return null
    ctx = new AC()
  }
  return ctx
}

function load(id) {
  if (!buffers.has(id)) {
    const p = fetch(`${base}audio/${id}.mp3`)
      .then((r) => {
        if (!r.ok) throw new Error(`audio ${id}: ${r.status}`)
        return r.arrayBuffer()
      })
      .then((b) => context().decodeAudioData(b))
    p.catch(() => buffers.delete(id))
    buffers.set(id, p)
  }
  return buffers.get(id)
}

/** Call from a tap: browsers only allow sound after one. */
export function unlockAudio() {
  const c = context()
  if (c && c.state !== 'running') c.resume().catch(() => {})
}

const curve = (v) => v * v * 0.9

export function setVolume(v) {
  volume = v
  if (music) music.gain.gain.setTargetAtTime(curve(v), ctx.currentTime, 0.15)
}

export async function playMusic(id) {
  const c = context()
  if (!c) return
  wanted = id
  if (music?.id === id) return
  try {
    const buffer = await load(id)
    if (wanted !== id || music?.id === id) return
    fadeOut(1.2)
    const source = c.createBufferSource()
    source.buffer = buffer
    source.loop = true
    source.loopStart = LOOP_FROM
    source.loopEnd = LOOP_FROM + PERIOD
    const gain = c.createGain()
    gain.gain.value = 0
    gain.gain.setTargetAtTime(curve(volume), c.currentTime, 0.9)
    source.connect(gain).connect(c.destination)
    source.start(0, LOOP_FROM)
    music = { id, source, gain }
  } catch {
    // no sound file or no decoder: training goes on in silence
  }
}

function fadeOut(secs) {
  if (!music) return
  const { source, gain } = music
  music = null
  gain.gain.cancelScheduledValues(ctx.currentTime)
  gain.gain.setTargetAtTime(0, ctx.currentTime, secs / 4)
  source.stop(ctx.currentTime + secs * 1.5)
}

export function stopMusic() {
  wanted = null
  fadeOut(1)
}

export const playingTrack = () => music?.id ?? null

export async function cue(id, level = 0.6) {
  const c = context()
  if (!c || c.state !== 'running') return
  try {
    const source = c.createBufferSource()
    source.buffer = await load(id)
    const gain = c.createGain()
    gain.gain.value = level
    source.connect(gain).connect(c.destination)
    source.start()
  } catch {
    // cues are optional
  }
}

export function voiceFor(lang) {
  const list = window.speechSynthesis?.getVoices() ?? []
  return list.find((v) => v.lang.toLowerCase().startsWith(lang)) ?? null
}

export function say(text, lang, { interrupt = true } = {}) {
  const synth = window.speechSynthesis
  const voice = voiceFor(lang)
  if (!synth || !voice) return false
  if (interrupt) synth.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.voice = voice
  u.lang = voice.lang
  u.rate = 0.92
  u.volume = 0.9
  synth.speak(u)
  return true
}

export const hush = () => window.speechSynthesis?.cancel()

export function buzz(pattern) {
  try {
    navigator.vibrate?.(pattern)
  } catch {
    // not supported
  }
}
