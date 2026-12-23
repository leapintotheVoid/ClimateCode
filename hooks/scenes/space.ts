import { makeColors } from '../make-colors.js'
import { seeded } from './scene'
import type { Scene } from './scene'

const { theme, problems } = makeColors({
  label: 'ClimateCode Space',
  only: 'dark',
  roles: { accent: '#a9a0f0', danger: '#e98a94', success: '#86cba6', warning: '#e4bb7a', pro: '#d59be0' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#11111d',
        'surface-1': '#171727',
        'surface-2': '#1d1d30',
        'surface-3': '#212136',
        'text-primary': '#f0effa',
        'text-secondary': '#cac8df',
        'text-muted': '#a5a2c0',
      },
    },
  },
})

const stars = (seed: number, count: number, size: number): string => {
  const random = seeded(seed)
  let dots = ''

  for (let i = 0; i < count; i++) {
    const x = Math.round(random() * 1600)
    const y = Math.round(random() * 1000)
    const r = (size * (0.5 + random() * 0.8)).toFixed(1)

    // The second copy sits one screen over, so the drift loops with no seam.
    dots += `<circle cx="${x}" cy="${y}" r="${r}"/><circle cx="${x + 1600}" cy="${y}" r="${r}"/>`
  }

  return dots
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
<style>
.far{animation:drift 900s linear infinite}
.near{animation:drift 420s linear infinite}
@keyframes drift{from{transform:translateX(0)}to{transform:translateX(-1600px)}}
</style>
<defs>
<radialGradient id="rose"><stop offset="0" stop-color="#7a3f8c" stop-opacity="0.55"/><stop offset="1" stop-color="#7a3f8c" stop-opacity="0"/></radialGradient>
<radialGradient id="blue"><stop offset="0" stop-color="#3d4aa0" stop-opacity="0.6"/><stop offset="1" stop-color="#3d4aa0" stop-opacity="0"/></radialGradient>
<radialGradient id="ball" cx="0.32" cy="0.3" r="0.8"><stop offset="0" stop-color="#b98a94"/><stop offset="0.55" stop-color="#6b4d56"/><stop offset="1" stop-color="#120e12"/></radialGradient>
</defs>
<rect width="1600" height="1000" fill="#0a0a14"/>
<g transform="rotate(-17 800 500)"><ellipse cx="560" cy="640" rx="620" ry="220" fill="url(#rose)"/><ellipse cx="1150" cy="480" rx="640" ry="260" fill="url(#blue)"/><ellipse cx="900" cy="600" rx="420" ry="150" fill="url(#rose)"/></g>
<g fill="#eceafc"><g class="far" opacity="0.6">${stars(7, 130, 1.3)}</g><g class="near" opacity="0.85">${stars(19, 45, 2.1)}</g></g>
<g transform="translate(1344 730) rotate(20)" fill="none" stroke="#b39aa8"><path d="M-185 0A185 44 0 0 1 185 0" stroke-width="20" opacity="0.4"/><circle r="105" fill="url(#ball)" stroke="none"/><path d="M-185 0A185 44 0 0 0 185 0" stroke-width="20" opacity="0.6"/></g>
</svg>`

export const space: Scene = {
  title: 'Space',
  alt: 'Stars drifting past violet gas clouds and a ringed planet',
  svg,
  colors: theme,
  problems,
  glass: { blur: 18, tint: '#11111d', opacity: 0.66 },
  sound: {
    ambience: {
      layers: [
        // A deep hum that breathes, a faint hiss, and a rare far-off chime.
        { wave: 'sine', drone: true, notes: ['A1', 'E2'], gain: 0.3, tremolo: { hz: 0.06, depth: 0.45 } },
        { wave: 'triangle', drone: true, notes: ['A2', 'C#3'], gain: 0.07, filter: { type: 'lowpass', hz: 300, to: 620 } },
        { wave: 'brown', drone: true, gain: 0.14, filter: { type: 'lowpass', hz: 180 } },
        { wave: 'bell', notes: ['E5', 'A5', 'B5', 'C#6'], scatter: 0.05, gain: 0.05, attack: 0.4, release: 3 },
      ],
      reverb: 0.6,
    },
  },
}
