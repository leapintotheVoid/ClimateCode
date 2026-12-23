import {
  buffer, dt, exp, floor, fract, length, max, mix, mod, picture, shader, sin,
  size, smoothstep, time, values, vec2, vec4,
} from 'claude-code/shader'
import type { Buffer } from 'claude-code/shader'

// All math here is on plain numbers, so the file can also be drawn off the GPU.
const mood = values({ level: [0, 1], busy: [0, 1], good: [0, 1], bad: [0, 1] })

const hash = (x: number, y: number) =>
  fract(sin(mod(x, 97) * 127.1 + mod(y, 89) * 311.7) * 43758.5453)

/** Smooth noise along a line, 0 to 1. */
const ripple = (x: number, y: number) =>
  mix(hash(floor(x), y), hash(floor(x) + 1, y), smoothstep(0, 1, fract(x)))

/** The far shore of the lake. */
const SHORE = 0.19

// How far the lights have moved, kept as a running total so that a change of
// speed never makes them jump.
const travel: Buffer = buffer({ size: [1, 1], float: 32 }, () => {
  const was = travel.at(vec2(0, 0))

  return vec4(was.x + dt * (0.32 + mood.level * 0.35 + mood.busy * 0.5), 0, 0, 1)
})

// The still night: stars and mountains, drawn once for each window size. The
// last lane says where the lights show: all of the sky, none of the land.
const night = buffer({ once: true }, p => {
  const v = p.uv.y
  const s = p.uv.x * (size.x / max(size.y, 1))
  const up = smoothstep(0.15, 1, v)
  let r = mix(0.07, 0.024, up)
  let g = mix(0.118, 0.04, up)
  let b = mix(0.185, 0.098, up)

  for (let i = 0; i < 2; i++) {
    const cell = 26 + i * 34
    const sx = p.point.x / cell
    const sy = p.point.y / cell + i * 5
    const pick = hash(floor(sx) + i * 13, floor(sy))
    const d = length(vec2(fract(sx) - 0.2 - 0.6 * fract(pick * 57), fract(sy) - 0.2 - 0.6 * fract(pick * 113))) * cell
    const star = smoothstep(0, 0.08, 0.36 - pick) * smoothstep(1.1 + i * 0.5, 0.2, d) * (0.4 + 0.5 * fract(pick * 29))
    r = mix(r, 0.85, star)
    g = mix(g, 0.9, star)
    b = mix(b, 1, star)
  }

  // Two ranges of mountains, the near one with snow on its shoulders.
  let open = 1
  for (let i = 0; i < 2; i++) {
    const zoom = 3.4 + i * 1.9
    const x = s * zoom + i * 17
    const rough = ripple(x * 4.3, i + 5) * 0.028 + ripple(x * 11, i + 7) * 0.012 + ripple(x * 29, i + 9) * 0.005
    const peak = SHORE + mix(0.085, 0.022, i) + ripple(x, i + 3) * mix(0.17, 0.13, i) + rough
    const rock = smoothstep(peak + 0.0014, peak, v)
    const snow = smoothstep(0.052, 0.006, peak - v + ripple(x * 9 + (peak - v) * 130, i + 11) * 0.016 + ripple(x * 23 - (peak - v) * 210, i + 13) * 0.012) * rock * mix(0.3, 0.42, i)
    r = mix(mix(r, mix(0.062, 0.028, i), rock), 0.3, snow)
    g = mix(mix(g, mix(0.092, 0.046, i), rock), 0.4, snow)
    b = mix(mix(b, mix(0.145, 0.075, i), rock), 0.5, snow)
    open = open * (1 - rock)
  }

  // A speck of noise hides banding in the dark.
  const grain = (hash(floor(p.point.x), floor(p.point.y)) - 0.5) / 120

  return vec4(r + grain, g + grain, b + grain, open)
})

const lights = picture(p => {
  const u = p.uv.x
  const v = p.uv.y
  const s = u * (size.x / max(size.y, 1))
  const moved = travel.at(vec2(0, 0)).x

  // Below the shore everything is seen in the lake, upside down.
  const lake = smoothstep(SHORE + 0.001, SHORE, v)
  const deep = max(SHORE - v, 0)
  const sway = (sin(v * 210 + time * 0.8) * 0.0016 + sin(v * 83 - time * 0.5) * 0.0024) * lake
  const high = mix(v, SHORE + deep * 2.6, lake)
  const seen = night.sample(vec2(u + sway, high))
  let r = seen.x
  let g = seen.y
  let b = seen.z

  // Four curtains of light: a sharp lower hem, long rays fading upward.
  const x = s + sway * 3
  const power = 0.42 + mood.level * 0.34 + mood.busy * 0.26
  let teal = 0
  let violet = 0
  for (let i = 0; i < 4; i++) {
    const hem = 0.43 + i * 0.115
      + 0.07 * sin(x * 1.9 + i * 2.1 + moved * 0.5)
      + 0.032 * sin(x * 4.6 - moved * 0.8 + i * 1.3)
    const lift = high - hem
    const fold = x * 15 + 2.2 * sin(x * 3.1 + moved * 0.6 + i) + i * 19
    const rays = 0.35 + 0.4 * ripple(fold + moved * 0.9, i + 3) + 0.25 * ripple(fold * 2.7 - moved * 1.3, i + 5)
    const patch = smoothstep(0.62 - mood.level * 0.3 - mood.busy * 0.12, 1, 0.25 + ripple(x * 1.35 + moved * 0.22 + i * 7, i + 9))
    const body = smoothstep(0 - 0.02, 0.022, lift) * rays * patch
    teal += body * exp(0 - max(lift, 0) * 8.5)
    violet += body * exp(0 - max(lift, 0) * 3.6) * smoothstep(0, 0.16, lift)
  }
  // Bright folds level off, so words over them stay easy to read.
  const full = 1 / (1 + (teal + violet) * power * 0.75)
  const air = seen.w * power * full * mix(1, 0.62, lake)
  r += (teal * 0.13 + violet * 0.3) * air
  g += (teal * 0.62 + violet * 0.14) * air
  b += (teal * 0.47 + violet * 0.5) * air

  // The land takes a little of the color.
  const spill = (1 - seen.w) * (teal + violet) * power * 0.07
  g += spill
  b += spill
  r = mix(r, r * 0.8 + 0.008, lake)
  g = mix(g, g * 0.84 + 0.016, lake)
  b = mix(b, b * 0.88 + 0.026, lake)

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

export default shader({ fps: 30, passes: [night, travel, lights] })
