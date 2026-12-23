import { makeColors } from '../make-colors.js'
import { seeded } from './scene'
import type { Scene } from './scene'

const { theme, problems } = makeColors({
  label: 'ClimateCode Rain',
  only: 'dark',
  roles: { accent: '#86b3cc', danger: '#e38a80', success: '#8fc79a', warning: '#e3b56c', pro: '#b5a6dc' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#14181f',
        'surface-1': '#1a1f27',
        'surface-2': '#20262f',
        'surface-3': '#232933',
        'text-primary': '#eef1f5',
        'text-secondary': '#c6ccd6',
        'text-muted': '#a1a9b6',
      },
    },
  },
})

const drops = (seed: number, count: number, length: number): string => {
  const random = seeded(seed)
  let lines = ''

  for (let i = 0; i < count; i++) {
    const x = Math.round(random() * 1700)
    const y = Math.round(random() * 1000)
    const l = Math.round(length * (0.7 + random() * 0.5))

    // The second copy sits one screen up, so the fall loops with no seam.
    lines += `M${x} ${y}l${-Math.round(l * 0.1)} ${l}M${x + 100} ${y - 1000}l${-Math.round(l * 0.1)} ${l}`
  }

  return lines
}

const city = (seed: number, top: number, vary: number, chance: number): { walls: string; panes: string } => {
  const random = seeded(seed)
  let walls = 'M0 800'
  let panes = ''
  let x = 0

  while (x < 1600) {
    const w = 70 + Math.round(random() * 60)
    const y = top + Math.round(random() * vary)
    walls += `V${y}H${x + w}`

    for (let wy = y + 14; wy < 780; wy += 24) {
      for (let wx = x + 9; wx < x + w - 12; wx += 15) {
        panes += random() < chance ? `M${wx} ${wy}h7v11h-7z` : ''
      }
    }
    x += w
  }

  return { walls: `${walls}V800Z`, panes }
}

const far = city(5, 480, 180, 0.07)
const near = city(9, 600, 120, 0.2)

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
<style>
.a{animation:fall 3.4s linear infinite}
.b{animation:fall 2.3s linear infinite}
@keyframes fall{from{transform:translate(0,0)}to{transform:translate(-100px,1000px)}}
</style>
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#131a24"/><stop offset="0.8" stop-color="#403f46"/></linearGradient></defs>
<rect width="1600" height="1000" fill="url(#sky)"/>
<path d="${far.walls}" fill="#262b35"/><path d="${far.panes}" fill="#9a7a4e"/>
<path d="${near.walls}" fill="#12161d"/><path d="${near.panes}" fill="#a88350"/>
<rect y="800" width="1600" height="200" fill="#161b23"/>
<g transform="matrix(1 0 0 -0.6 0 1280)" opacity="0.3"><path d="${near.panes}" fill="#a88350"/></g>
<g fill="none" stroke="#aebfd4" stroke-linecap="round"><path class="a" d="${drops(3, 70, 46)}" stroke-width="1.2" opacity="0.28"/><path class="b" d="${drops(8, 36, 80)}" stroke-width="1.8" opacity="0.34"/></g>
</svg>`

export const rain: Scene = {
  title: 'Rain',
  alt: 'Rain falling at night on a city with lit windows and a wet street',
  svg,
  colors: theme,
  problems,
  glass: { blur: 18, tint: '#14181f', opacity: 0.66 },
  sound: {
    ambience: {
      layers: [
        // The wash of the rain, drops close by, and a low rumble under it all.
        { wave: 'pink', drone: true, gain: 0.26, filter: { type: 'lowpass', hz: 1800, to: 2600 } },
        { wave: 'crackle', drone: true, gain: 0.16, filter: { type: 'bandpass', hz: 2400 } },
        { wave: 'brown', drone: true, gain: 0.2, filter: { type: 'lowpass', hz: 220 } },
      ],
      reverb: 0.15,
    },
  },
}
