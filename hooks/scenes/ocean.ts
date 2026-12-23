import { makeColors } from '../make-colors.js'
import type { Scene } from './scene'

const { theme, problems } = makeColors({
  label: 'ClimateCode Ocean',
  only: 'dark',
  roles: { accent: '#6fbfca', danger: '#ea8c7c', success: '#84c9a0', warning: '#eab278', pro: '#a9abe4' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#0e1a22',
        'surface-1': '#14212a',
        'surface-2': '#1a2832',
        'surface-3': '#1d2c37',
        'text-primary': '#ecf4f6',
        'text-secondary': '#c1d1d7',
        'text-muted': '#99afb8',
      },
    },
  },
})

/** One row of waves, two screens long, so it can slide by a screen and loop. */
const waves = (y: number, high: number, count: number): string => {
  const step = 1600 / count
  let path = `M0 ${y}`

  for (let i = 0; i < count * 2; i++) {
    const x = i * step
    path += `C${Math.round(x + step * 0.3)} ${y - high} ${Math.round(x + step * 0.45)} ${y - high} ${Math.round(x + step * 0.6)} ${y - high * 0.3}S${Math.round(x + step * 0.85)} ${y} ${Math.round(x + step)} ${y}`
  }

  return `${path}V1040H0Z`
}

const ROWS = [
  { y: 556, high: 6, count: 20, color: '#333a47', seconds: 90 },
  { y: 590, high: 10, count: 16, color: '#2c3643', seconds: 80 },
  { y: 640, high: 16, count: 10, color: '#24323f', seconds: 72 },
  { y: 710, high: 24, count: 8, color: '#1b2b38', seconds: 60 },
  { y: 800, high: 34, count: 5, color: '#132431', seconds: 52 },
  { y: 905, high: 44, count: 4, color: '#0d1d29', seconds: 44 },
]

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
<style>
path{animation:roll linear infinite}
@keyframes roll{from{transform:translateX(0)}to{transform:translateX(-1600px)}}
</style>
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a1628"/><stop offset="0.6" stop-color="#2b3c50"/><stop offset="1" stop-color="#7c5a5a"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#e29a6a" stop-opacity="0.6"/><stop offset="1" stop-color="#e29a6a" stop-opacity="0"/></radialGradient>
</defs>
<rect width="1600" height="532" fill="url(#sky)"/>
<circle cx="432" cy="508" r="330" fill="url(#glow)"/>
<circle cx="432" cy="508" r="46" fill="#f2ab7c"/>
<rect y="530" width="1600" height="470" fill="#40424e"/>
${ROWS.map(({ y, high, count, color, seconds }) => `<path d="${waves(y, high, count)}" fill="${color}" style="animation-duration:${seconds}s"/>`).join('\n')}
</svg>`

export const ocean: Scene = {
  title: 'Ocean',
  alt: 'Waves rolling in under the last light of a sunset',
  svg,
  colors: theme,
  problems,
  glass: { blur: 18, tint: '#0e1a22', opacity: 0.66 },
  sound: {
    ambience: {
      layers: [
        // Two swells that come and go out of step, over the open water's roar.
        { wave: 'pink', drone: true, gain: 0.24, filter: { type: 'lowpass', hz: 650, to: 1300 }, tremolo: { hz: 0.09, depth: 0.8 } },
        { wave: 'white', drone: true, gain: 0.06, pan: 0.3, filter: { type: 'bandpass', hz: 1900, to: 2800 }, tremolo: { hz: 0.07, depth: 0.9 } },
        { wave: 'brown', drone: true, gain: 0.26, filter: { type: 'lowpass', hz: 260 } },
      ],
      reverb: 0.2,
    },
  },
}
