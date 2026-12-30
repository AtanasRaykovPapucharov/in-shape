/**
 * The two looks of the app. `classic` is the default; `ninja` is optional and
 * can be switched at any time in the profile, settings or on the welcome screen.
 * Texts that differ live in src/i18n/<lang>/ninja.js, CSS colours in src/css/app.scss.
 */
import { drawClassic } from '@/figure/drawClassic'
import { drawNinja } from '@/figure/drawNinja'

export const SKIN_IDS = ['classic', 'ninja']

export const SKINS = {
  classic: {
    draw: drawClassic,
    outfits: {
      base: { top: '#FF6B5E', topFar: '#D24E48' },
      forest: { top: '#2E9E7B', topFar: '#1F7A5D' },
      ice: { top: '#4FA9D8', topFar: '#3482AD' },
      shadow: { top: '#4B4660', topFar: '#343046' },
      ember: { top: '#B8325A', topFar: '#8D2142' },
      sunrise: { top: '#F6B73C', topFar: '#CF9120' },
    },
    accents: {
      first: { pants: '#163B4D', pantsFar: '#0E2A38' },
      moon: { pants: '#7C6A58', pantsFar: '#5E4F41' },
      jade: { pants: '#1F5C50', pantsFar: '#14443B' },
      violet: { pants: '#5A4A8C', pantsFar: '#43366C' },
    },
    sky: ['#FFE9C2', '#FFD0B0', '#F9B7A6'],
    sun: '#FF7A5C',
    ridges: [
      '#D9C7D6',
      '#B9C3D9',
      '#93B4CB',
      '#6E9FB6',
      '#4E8B9D',
      '#3B7C86',
      '#2F6E70',
      '#265F5C',
      '#1E504B',
      '#17413D',
      '#113431',
    ],
    scene: [
      { bg: '#1F5B55', disc: '#CDE6D8', hill: '#164641', ink: '#FFFFFF' },
      { bg: '#23707A', disc: '#D3ECEB', hill: '#195760', ink: '#FFFFFF' },
      { bg: '#2E6E95', disc: '#D9EAF5', hill: '#215577', ink: '#FFFFFF' },
      { bg: '#4C6FA8', disc: '#E8EEFA', hill: '#3A5788', ink: '#FFFFFF' },
      { bg: '#FFB199', disc: '#FFE9C2', hill: '#F08D77', ink: '#12303F' },
    ],
  },
  ninja: {
    draw: drawNinja,
    outfits: {
      base: { suit: '#2B3C86', suitFar: '#1C2960', wrap: '#CDD4F5', wrapFar: '#949FD2' },
      forest: { suit: '#1F6A59', suitFar: '#144A3E', wrap: '#CBE8DC', wrapFar: '#8DBBAA' },
      ice: { suit: '#5E8FC4', suitFar: '#416C9C', wrap: '#EFF6FF', wrapFar: '#B4CBE3' },
      shadow: { suit: '#2A2733', suitFar: '#16141C', wrap: '#8B859C', wrapFar: '#5F596E' },
      ember: { suit: '#8C2F4B', suitFar: '#641E34', wrap: '#F8D3CB', wrapFar: '#CC9B95' },
      sunrise: { suit: '#D9932A', suitFar: '#AC7118', wrap: '#FFF4D6', wrapFar: '#E2CD98' },
    },
    accents: {
      first: { sash: '#FF5A45', sashFar: '#D23F2D' },
      moon: { sash: '#FFC93C', sashFar: '#D9A01A' },
      jade: { sash: '#2FBF8F', sashFar: '#1D9870' },
      violet: { sash: '#B07CF0', sashFar: '#8856CC' },
    },
    sky: ['#FFDFA3', '#FFB59A', '#F09AA0'],
    sun: '#FF5A45',
    ridges: [
      '#CF9DBB',
      '#A78FC4',
      '#8186C6',
      '#6277B9',
      '#4A66A8',
      '#3A5595',
      '#2F4682',
      '#273A70',
      '#1F2F5F',
      '#182450',
      '#121B40',
    ],
    scene: [
      { bg: '#1B2559', disc: '#FFEFC4', hill: '#121A42', ink: '#FFFFFF' },
      { bg: '#27407E', disc: '#FFEFC4', hill: '#1C3062', ink: '#FFFFFF' },
      { bg: '#3D5C9E', disc: '#FFF3D2', hill: '#2C467E', ink: '#FFFFFF' },
      { bg: '#6660A8', disc: '#FFF3D2', hill: '#4B4687', ink: '#FFFFFF' },
      { bg: '#FF9D85', disc: '#FFE7A8', hill: '#E67C68', ink: '#1B2559' },
    ],
  },
}

export const TONES = ['#F7CBA8', '#E3A277', '#B97850', '#7E4D31']
export const TONES_FAR = ['#D9A27C', '#BE7E55', '#925A39', '#5F3722']
export const HAIRS = ['short', 'bun', 'long', 'none']
