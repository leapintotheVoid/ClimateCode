import { makeColors } from '../make-colors.js'
import { seeded } from './scene'
import type { Scene } from './scene'

const { theme, problems } = makeColors({
  label: 'ClimateCode Snow',
  only: 'dark',
  roles: { accent: '#8fb8e8', danger: '#e58a86', success: '#8ccaa0', warning: '#e0bd7c', pro: '#b9a8e6' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#131a27',
        'surface-1': '#192131',
        'surface-2': '#1f283a',
        'surface-3': '#212b3d',
        'text-primary': '#eef3fb',
        'text-secondary': '#c6d1e2',
        'text-muted': '#9fadc3',
      },
    },
  },
})

const flakes = (seed: number, count: number, size: number): string => {
  const random = seeded(seed)
  let dots = ''

  for (let i = 0; i < count; i++) {
    const x = Math.round(random() * 1600)
    const y = Math.round(random() * 1000)
    const r = (size * (0.6 + random() * 0.7)).toFixed(1)

    // The second copy sits one screen up, so the fall loops with no seam.
    dots += `<circle cx="${x}" cy="${y}" r="${r}"/><circle cx="${x}" cy="${y - 1000}" r="${r}"/>`
  }

  return dots
}

const pines = (): string => {
  const random = seeded(77)
  let trees = ''

  for (let x = 10; x < 1600; x += 34 + Math.round(random() * 46)) {
    const h = 60 + Math.round(random() * 70)
    const w = Math.round(h * 0.23)
    const foot = 800

    trees += `M${x} ${foot - h}L${x + w} ${foot + 50}H${x - w}Z`
  }

  return trees
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
<style>
.far{animation:fall 46s linear infinite}
.mid{animation:fall 30s linear infinite}
.near{animation:fall 19s linear infinite}
@keyframes fall{from{transform:translateY(0)}to{transform:translateY(1000px)}}
</style>
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0c1322"/><stop offset="0.75" stop-color="#34435e"/></linearGradient>
<radialGradient id="moon"><stop offset="0" stop-color="#c9d8f0" stop-opacity="0.45"/><stop offset="1" stop-color="#c9d8f0" stop-opacity="0"/></radialGradient>
</defs>
<rect width="1600" height="1000" fill="url(#sky)"/>
<circle cx="1250" cy="200" r="260" fill="url(#moon)"/>
<circle cx="1250" cy="200" r="34" fill="#dbe6f7"/>
<path d="M0 760Q200 640 420 720T860 690T1240 720T1600 670V1000H0Z" fill="#283650"/>
<path d="${pines()}" fill="#17202f"/>
<path d="M0 815Q300 760 640 815T1220 800T1600 820V1000H0Z" fill="#35455f"/>
<path d="M0 900Q420 840 820 895T1600 880V1000H0Z" fill="#43546f"/>
<g fill="#dfe9f8"><g class="far" opacity="0.45">${flakes(11, 70, 1.8)}</g><g class="mid" opacity="0.6">${flakes(23, 45, 2.8)}</g><g class="near" opacity="0.7">${flakes(41, 22, 4.2)}</g></g>
</svg>`

export const snow: Scene = {
  title: 'Snow',
  alt: 'Snow falling over dark pine hills under a pale moon',
  svg,
  colors: theme,
  problems,
  glass: { blur: 18, tint: '#131a27', opacity: 0.66 },
  sound: {
    ambience: {
      layers: [
        // The body of the wind, then a thin gust that comes and goes above it.
        { wave: 'brown', drone: true, gain: 0.34, filter: { type: 'lowpass', hz: 260, to: 480 } },
        { wave: 'pink', drone: true, gain: 0.1, filter: { type: 'bandpass', hz: 500, to: 950 }, tremolo: { hz: 0.07, depth: 0.7 } },
      ],
      reverb: 0.25,
    },
  },
}
