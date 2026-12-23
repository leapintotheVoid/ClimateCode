import { makeColors } from '../make-colors.js'
import { seeded } from './scene'
import type { Scene } from './scene'

const { theme, problems } = makeColors({
  label: 'ClimateCode Ocean',
  only: 'dark',
  roles: { accent: '#66bfc8', danger: '#e88672', success: '#86c9a0', warning: '#e8bb78', pro: '#a9b0e8' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#0e1829',
        'surface-1': '#141f32',
        'surface-2': '#1a263b',
        'surface-3': '#1d2a40',
        'text-primary': '#f3f0e6',
        'text-secondary': '#cbd2d8',
        'text-muted': '#a0adbb',
      },
    },
  },
})

const PAPER = '#dcdccd'
const INK = '#07152c'
const random = seeded(17)

const at = (cx: number, cy: number, r: number, degrees: number): string => {
  const a = (degrees * Math.PI) / 180

  return `${(cx + r * Math.cos(a)).toFixed(1)} ${(cy - r * Math.sin(a)).toFixed(1)}`
}

/** A row of foam claws along part of a circle, reaching `out` from it. */
const claws = (cx: number, cy: number, r: number, from: number, to: number, count: number, out: number): string => {
  const step = (to - from) / count
  let path = ''

  for (let i = 0; i < count; i++) {
    const a = from + i * step
    const far = r + out * (0.6 + random() * 0.8)
    path += `Q${at(cx, cy, far, a + step * 0.2)} ${at(cx, cy, far, a + step * 0.95)}`
    path += `Q${at(cx, cy, r + out * 0.3, a + step * 0.8)} ${at(cx, cy, r, a + step)}`
  }

  return path
}

// One breaker: a crescent, cut with lines round its hollow, under a foam lip.
const lines = [64, 71, 79, 88, 98, 109, 121, 134]
  .map((r, i) => `<circle cx="36" cy="10" r="${r}" stroke="${i % 3 === 2 ? '#86bcc2' : '#2a7d92'}" stroke-width="${i % 3 === 2 ? 1.6 : 3.4}"/>`)
  .join('')
const foam = `M${at(-10, 15, 86, 172)}${claws(-10, 15, 86, 172, 42, 22, 9)}L${at(36, 10, 58, 66)}${claws(36, 10, 58, 66, 128, 9, -15)}L${at(-10, 15, 74, 104)}${claws(-10, 15, 74, 104, 172, 10, -9)}Z`
const breaker = `<path d="M65.7 59.8A88 88 0 1 1 54.3 -45A58 58 0 1 0 65.7 59.8Z" fill="#123a66" stroke="${INK}" stroke-width="1.2"/><g clip-path="url(#body)" fill="none">${lines}</g><path d="${foam}" fill="${PAPER}" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/>`

/** A row of swell, two screens long so that it can slide by one and loop. */
const swell = (y: number, high: number, count: number, blue: string, teal: string, seconds: number): string => {
  const step = 1600 / count
  const edge = (down: number): string => {
    let path = `M0 ${y + down}`

    for (let i = 0; i < count * 2; i++) {
      const x = i * step
      const top = y + down - high * (down === 0 ? 1 : 0.85)
      path += `C${Math.round(x + step * 0.25)} ${y + down} ${Math.round(x + step * 0.3)} ${Math.round(top)} ${Math.round(x + step * 0.45)} ${Math.round(top)}S${Math.round(x + step * 0.8)} ${y + down} ${Math.round(x + step)} ${y + down}`
    }

    return path
  }
  let caps = ''

  for (let i = 0; i < count; i++) {
    const x = Math.round((i + 0.42) * step)
    const h = Math.round(high * 0.5)
    const cap = (left: number): string =>
      `M${left - h * 1.6} ${y - high + h * 0.9}q${h * 0.3} ${-h * 1.5} ${h * 1.4} ${-h * 1.6}q${h * 0.1} ${h * 0.5} ${h * 0.7} ${h * 0.3}q0 ${h * 0.5} ${h * 0.8} ${h * 0.4}q0 ${h * 0.5} ${h * 0.9} ${h * 0.7}q${-h * 0.5} ${h * 0.6} ${-h * 1.1} ${h * 0.1}q${-h * 0.4} ${h * 0.6} ${-h * 0.9} 0q${-h * 0.7} ${h * 0.7} ${-h * 1.8} ${h * 0.1}Z`
    caps += cap(x) + cap(x + 1600)
  }
  const gap = high * 0.42

  return `<g class="roll" style="animation-duration:${seconds}s"><path d="${edge(0)}V1100H0Z" fill="${blue}" stroke="${INK}" stroke-width="2"/><path d="${edge(gap)}${edge(gap * 2)}${edge(gap * 3)}" fill="none" stroke="${teal}" stroke-width="${(high * 0.11).toFixed(1)}"/><path d="${caps}" fill="${PAPER}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/></g>`
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
<style>
.roll{animation:roll 90s linear infinite}
.rock{animation:rock 9s ease-in-out infinite alternate}
@keyframes roll{from{transform:translateX(0)}to{transform:translateX(-1600px)}}
@keyframes rock{from{transform:translate(-3px,2px) rotate(-1.5deg)}to{transform:translate(3px,-3px) rotate(1.5deg)}}
</style>
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0c1834"/><stop offset="0.6" stop-color="#2b4359"/><stop offset="1" stop-color="#8a7a70"/></linearGradient>
<clipPath id="body"><path d="M65.7 59.8A88 88 0 1 1 54.3 -45A58 58 0 1 0 65.7 59.8Z"/></clipPath>
</defs>
<rect width="1600" height="600" fill="url(#sky)"/>
<circle cx="1152" cy="395" r="72" fill="#a33f30"/>
<path d="M700 590Q830 500 875 468H935Q980 500 1110 590Z" fill="#1f3a5c"/>
<path d="M838 495L875 468H935L972 495L955 520L940 498L925 512L908 500L890 530L872 498L858 512Z" fill="${PAPER}"/>
${swell(588, 14, 9, '#24476a', '#36788c', 150)}
${swell(645, 26, 7, '#1d4066', '#2f7a90', 120)}
<g transform="translate(1440 618) scale(-2.5 2.5)"><g class="rock">${breaker}</g></g>
<g transform="translate(400 590) scale(4 4)"><g class="rock">${breaker}</g></g>
${swell(745, 42, 5, '#163a62', '#2a7b90', 95)}
${swell(850, 58, 4, '#11315a', '#2a7f93', 78)}
${swell(975, 78, 3, '#0c2850', '#2a8296', 62)}
</svg>`

export const ocean: Scene = {
  title: 'Ocean',
  alt: 'Great curling waves with white foam claws, a red sun and a snowy mountain, like an old Japanese woodblock print',
  svg,
  colors: theme,
  problems,
  // A little firmer than the other scenes, since white foam passes behind.
  glass: { blur: 20, tint: '#0e1829', opacity: 0.74 },
  sound: {
    ambience: {
      layers: [
        // The deep sea, always there, and the wash of water far off.
        { wave: 'brown', drone: true, gain: 0.26, filter: { type: 'lowpass', hz: 200, to: 320 } },
        { wave: 'pink', drone: true, gain: 0.1, filter: { type: 'lowpass', hz: 420, to: 900 } },
        // Single waves that swell, break and draw back: one near, two to the sides.
        { wave: 'pink', scatter: 0.16, gain: 0.34, attack: 1.3, release: 2.6, filter: { type: 'lowpass', hz: 1500, to: 380 } },
        { wave: 'pink', scatter: 0.14, gain: 0.2, pan: -0.5, attack: 1.5, release: 2.4, filter: { type: 'lowpass', hz: 900, to: 300 } },
        { wave: 'pink', scatter: 0.14, gain: 0.2, pan: 0.5, attack: 1.5, release: 2.4, filter: { type: 'lowpass', hz: 1000, to: 320 } },
        // Foam fizzing out on the water.
        { wave: 'crackle', scatter: 0.14, gain: 0.07, pan: 0.2, attack: 1, release: 2.8, filter: { type: 'bandpass', hz: 2600, to: 1500 } },
      ],
      reverb: 0.3,
    },
  },
}
