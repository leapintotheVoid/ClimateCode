import {
  buffer, dt, floor, fract, length, max, min, mix, mod, picture, shader, sin, size,
  smoothstep, abs, time, values, vec2, vec4,
} from 'claude-code/shader'
import type { Buffer } from 'claude-code/shader'

// All math here is on plain numbers, so the file can also be drawn off the GPU.
const mood = values({ level: [0, 1], busy: [0, 1], good: [0, 1], bad: [0, 1] })

const hash = (x: number, y: number) =>
  fract(sin(mod(x, 97) * 127.1 + mod(y, 89) * 311.7) * 43758.5453)

// How far the snow has fallen and blown. Kept as a running total, because
// time * speed would jump each time the speed changes.
const travel: Buffer = buffer({ size: [1, 1], float: 32 }, () => {
  const was = travel.at(vec2(0, 0))
  const fall = 0.75 + mood.level * 0.9 + mood.busy * 0.6
  const wind = 0.12 + mood.level * mood.level * 1.5 + mood.busy * 0.3

  return vec4(was.x + dt * fall, was.y + dt * wind, 0, 1)
})

// The still landscape, drawn once for each window size.
const land = buffer({ once: true }, p => {
  const u = p.uv.x
  const v = p.uv.y
  const wide = size.x / max(size.y, 1)

  // Dusk sky and a moon with a soft halo.
  const up = smoothstep(0.2, 1, v)
  let r = mix(0.205, 0.047, up)
  let g = mix(0.262, 0.075, up)
  let b = mix(0.37, 0.133, up)
  const moon = length(vec2((u - 0.79) * wide, v - 0.8))
  const halo = smoothstep(0.42, 0, moon)
  const disc = smoothstep(0.036, 0.032, moon)
  r += halo * halo * 0.2 + disc * 0.5
  g += halo * halo * 0.225 + disc * 0.52
  b += halo * halo * 0.26 + disc * 0.5

  // Far hills.
  const s = u * wide
  const hills = 0.27 + 0.045 * sin(s * 2.3 + 1) + 0.025 * sin(s * 5.1 + 4)
  const far = smoothstep(hills + 0.004, hills, v)
  r = mix(r, 0.152, far)
  g = mix(g, 0.205, far)
  b = mix(b, 0.305, far)

  // A row of pines along the middle ridge.
  const ridge = 0.185 + 0.02 * sin(s * 3.1) + 0.012 * sin(s * 7.3 + 2)
  let pines = 0
  for (let i = 0; i < 2; i++) {
    const step = 0.05 + i * 0.023
    const col = floor(s / step + i * 0.5)
    const tall = 0.07 + 0.075 * hash(col, i + 3)
    const middle = 0.35 + 0.3 * hash(col, i + 9)
    const t = (v - ridge + 0.02) / tall
    const jag = 0.72 + 0.28 * (1 - fract(t * 5))
    const room = (0.5 - abs(middle - 0.5)) * step
    const half = max(1 - t, 0) * min(tall * 0.27, room) * jag
    const away = abs(fract(s / step + i * 0.5) - middle) * step
    pines = max(pines, smoothstep(half + 0.0015, half, away) * smoothstep(1, 0.98, t))
  }
  r = mix(r, 0.085, pines)
  g = mix(g, 0.12, pines)
  b = mix(b, 0.18, pines)

  // Snowy ground, nearer and paler.
  const near = smoothstep(ridge + 0.003, ridge, v)
  const lit = smoothstep(0, 0.2, v)
  r = mix(r, mix(0.255, 0.2, lit), near)
  g = mix(g, mix(0.32, 0.262, lit), near)
  b = mix(b, mix(0.43, 0.365, lit), near)

  // A speck of noise hides banding in the sky.
  const grain = (hash(floor(p.point.x), floor(p.point.y)) - 0.5) / 120

  return vec4(r + grain, g + grain, b + grain, 1)
})

const sky = picture(p => {
  const u = p.uv.x
  const v = p.uv.y
  const x = p.point.x
  const y = p.point.y
  const ground = land.sample(p.uv)
  let r = ground.x
  let g = ground.y
  let b = ground.z

  // Blowing haze thickens with the level.
  const gust = 0.5 + 0.5 * sin(u * 3 - travel.at(vec2(0, 0)).y * 0.35 + v * 2)
  const haze = (mood.level * 0.42 + mood.busy * 0.06) * (0.65 + 0.35 * gust)
  r = mix(r, 0.36, haze)
  g = mix(g, 0.43, haze)
  b = mix(b, 0.54, haze)

  // Six sheets of flakes, far to near.
  const amount = 0.09 + mood.level * 0.6 + mood.busy * 0.2
  const gone = travel.at(vec2(0, 0))
  let snow = 0
  for (let i = 0; i < 6; i++) {
    const close = i / 5
    const cell = mix(26, 104, close)
    const speed = mix(13, 50, close)
    const sx = x - gone.y * speed * 1.5 + i * 37
    const col = floor(sx / cell)
    const sy = y + gone.x * speed + hash(col, i) * cell * 9
    const row = floor(sy / cell)
    const pick = hash(col + i * 13, row)
    const radius = mix(1.2, 5.2, close) * (0.7 + 0.5 * fract(pick * 29))
    const cx = 0.25 + 0.5 * fract(pick * 57) + 0.1 * sin(time * 0.7 + pick * 40)
    const cy = 0.25 + 0.5 * fract(pick * 113)
    const d = length(vec2(fract(sx / cell) - cx, fract(sy / cell) - cy)) * cell
    const shown = smoothstep(0, 0.12, amount - pick)
    snow += shown * smoothstep(radius, radius * 0.25, d) * mix(0.42, 0.72, close)
  }
  snow = snow / (1 + snow * 0.35)
  r = mix(r, 0.88, snow)
  g = mix(g, 0.92, snow)
  b = mix(b, 0.98, snow)

  // Soft green when a turn is done, soft red when it failed.
  const wash = 0.65 + 0.35 * v
  const done = mood.good * 0.24 * wash
  r = mix(r, 0.2, done)
  g = mix(g, 0.56, done)
  b = mix(b, 0.36, done)
  const failed = mood.bad * 0.26 * wash
  r = mix(r, 0.6, failed)
  g = mix(g, 0.2, failed)
  b = mix(b, 0.22, failed)

  return vec4(r, g, b, 1)
})

export default shader({ fps: 30, passes: [land, travel, sky] })
