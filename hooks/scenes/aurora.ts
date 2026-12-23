import { makeColors } from '../make-colors.js'
import { seeded } from './scene'
import type { Scene } from './scene'

const { theme, problems } = makeColors({
  label: 'ClimateCode Northern lights',
  only: 'dark',
  roles: { accent: '#74cdb4', danger: '#e88b90', success: '#8fcf8e', warning: '#e2c077', pro: '#b19cec' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#0f1822',
        'surface-1': '#151f2b',
        'surface-2': '#1b2634',
        'surface-3': '#1e2a39',
        'text-primary': '#edf5f6',
        'text-secondary': '#c3d1d9',
        'text-muted': '#9baebb',
      },
    },
  },
})

const stars = (): string => {
  const random = seeded(31)
  let dots = ''

  for (let i = 0; i < 150; i++) {
    dots += `<circle cx="${Math.round(random() * 1600)}" cy="${Math.round(random() * 700)}" r="${(0.6 + random() * 1.1).toFixed(1)}"/>`
  }

  return dots
}

const ridge = (seed: number, y: number, vary: number, step: number): string => {
  const random = seeded(seed)
  let path = `M0 810V${y}`

  for (let x = step; x < 1600 + step; x += step) {
    path += `L${x} ${Math.round(y + (random() - 0.5) * vary)}`
  }

  return `${path}V810Z`
}

const far = ridge(12, 640, 130, 86)
const near = ridge(27, 725, 80, 52)

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
<style>
.one{opacity:0.75;animation:sway 34s ease-in-out infinite alternate}
.two{opacity:0.6;animation:sway 47s ease-in-out infinite alternate-reverse}
@keyframes sway{from{transform:translateX(-70px) skewX(-5deg);opacity:0.5}to{transform:translateX(70px) skewX(5deg);opacity:0.85}}
</style>
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#070b1a"/><stop offset="1" stop-color="#12202f"/></linearGradient>
<linearGradient id="light" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6a4bb0" stop-opacity="0"/><stop offset="0.55" stop-color="#5a55b0" stop-opacity="0.35"/><stop offset="0.88" stop-color="#3fae94" stop-opacity="0.6"/><stop offset="1" stop-color="#3fae94" stop-opacity="0"/></linearGradient>
</defs>
<rect width="1600" height="1000" fill="url(#sky)"/>
<g fill="#e6f0fa" opacity="0.7">${stars()}</g>
<path class="one" d="M-200 60Q200 -40 620 90T1300 60T1900 20V440Q1500 560 1180 470T560 450T-200 380Z" fill="url(#light)"/>
<path class="two" d="M-200 -80Q300 0 760 -60T1900 -90V270Q1480 200 1100 300T400 250T-200 310Z" fill="url(#light)"/>
<path d="${far}" fill="#16202d"/>
<path d="${near}" fill="#0a1018"/>
<rect y="808" width="1600" height="192" fill="#101c2a"/>
<g transform="matrix(1 0 0 -0.4 0 1132)" opacity="0.7"><path d="${near}" fill="#0a1018"/></g>
<rect y="900" width="1600" height="60" fill="#3fae94" opacity="0.08"/>
</svg>`

export const aurora: Scene = {
  title: 'Northern lights',
  alt: 'Green and violet northern lights over snowy mountains and a still lake',
  svg,
  colors: theme,
  problems,
  glass: { blur: 18, tint: '#0f1822', opacity: 0.66 },
  sound: {
    ambience: {
      layers: [
        // A slow open chord, a breath of cold wind, and a few high glints.
        { wave: 'triangle', drone: true, notes: ['D3', 'A3', 'E4'], gain: 0.13, filter: { type: 'lowpass', hz: 420, to: 900 }, tremolo: { hz: 0.05, depth: 0.5 } },
        { wave: 'sine', drone: true, notes: ['D2'], gain: 0.2 },
        { wave: 'pink', drone: true, gain: 0.07, filter: { type: 'bandpass', hz: 700, to: 1200 }, tremolo: { hz: 0.06, depth: 0.7 } },
        { wave: 'sine', notes: ['A5', 'D6', 'E6', 'F#6'], scatter: 0.08, gain: 0.05, attack: 0.6, release: 3 },
      ],
      reverb: 0.55,
    },
  },
}
