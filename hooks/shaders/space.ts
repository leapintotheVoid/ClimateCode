import {
  abs, buffer, clamp, dt, exp, floor, fract, length, max, mix, mod, picture,
  shader, sin, size, smoothstep, sqrt, time, values, vec2, vec4,
} from 'claude-code/shader'
import type { Buffer } from 'claude-code/shader'

// All math here is on plain numbers, so the file can also be drawn off the GPU.
const mood = values({ level: [0, 1], busy: [0, 1], good: [0, 1], bad: [0, 1] })

const hash = (x: number, y: number) =>
  fract(sin(mod(x, 97) * 127.1 + mod(y, 89) * 311.7) * 43758.5453)

/** Smooth noise over a plane, 0 to 1. */
const noise = (x: number, y: number) => {
  const cx = floor(x)
  const cy = floor(y)
  const fx = smoothstep(0, 1, fract(x))
  const fy = smoothstep(0, 1, fract(y))

  return mix(
    mix(hash(cx, cy), hash(cx + 1, cy), fx),
    mix(hash(cx, cy + 1), hash(cx + 1, cy + 1), fx),
    fy,
  )
}

// How far the ship has flown, kept as a running total so that a change of
// speed never makes the stars jump.
const travel: Buffer = buffer({ size: [1, 1], float: 32 }, () => {
  const was = travel.at(vec2(0, 0))

  return vec4(was.x + dt * (1 + mood.level * 3.5 + mood.busy * 5), 0, 0, 1)
})

// The still part: gas clouds and a ringed planet, drawn once for each window
// size. The last lane says where stars may show through.
const deep = buffer({ once: true }, p => {
  const v = p.uv.y
  const wide = size.x / max(size.y, 1)
  const s = p.uv.x * wide

  // Clouds along a slanted band, bent by a slower noise.
  const bend = noise(s * 1.6 + 3, v * 1.6 + 8)
  let gas = 0
  let part = 0.52
  let zoom = 2.4
  for (let i = 0; i < 5; i++) {
    gas += part * noise(s * zoom + bend * 1.8 + i * 7, v * zoom - bend * 1.4 + i * 3)
    part = part * 0.5
    zoom = zoom * 2.03
  }
  const off = v - 0.24 - s * 0.3
  const band = exp(0 - off * off * 7)
  const cloud = smoothstep(0.34, 0.86, gas) * band
  const warm = smoothstep(0.35, 0.75, bend)
  let r = 0.03 + cloud * mix(0.15, 0.33, warm) + band * 0.022
  let g = 0.032 + cloud * mix(0.16, 0.135, warm) + band * 0.018
  let b = 0.068 + cloud * mix(0.33, 0.3, warm) + band * 0.045
  let open = 1 - cloud * 0.35

  // The planet, lit from the upper left, with its ring tipped over.
  const px = s - wide * 0.84
  const py = v - 0.27
  const ball = 0.105
  const far = length(vec2(px, py)) / ball
  const disc = smoothstep(1.01, 0.99, far)
  const high = sqrt(max(1 - far * far, 0))
  const light = clamp((0 - px * 0.62 + py * 0.5) / ball + high * 0.6, 0, 1)
  const stripe = 0.86 + 0.14 * sin((py * 0.94 + px * 0.34) / ball * 9 + bend * 3)
  const day = (0.07 + light * 0.72) * stripe
  r = mix(r, 0.74 * day, disc)
  g = mix(g, 0.56 * day, disc)
  b = mix(b, 0.6 * day, disc)

  const qx = px * 0.94 - py * 0.34
  const qy = (py * 0.94 + px * 0.34) / 0.24
  const out = length(vec2(qx, qy)) / ball
  const lanes = 0.6 + 0.4 * sin(out * 34) * sin(out * 13)
  const ring = smoothstep(1.32, 1.38, out) * smoothstep(2.15, 2.08, out) * lanes
  const front = smoothstep(0.004, 0 - 0.004, qy)
  const shows = ring * max(front, 1 - disc) * 0.5
  r = mix(r, 0.7, shows)
  g = mix(g, 0.6, shows)
  b = mix(b, 0.66, shows)
  open = open * (1 - disc) * (1 - shows)

  // A speck of noise hides banding in the dark.
  const grain = (hash(floor(p.point.x), floor(p.point.y)) - 0.5) / 120

  return vec4(r + grain, g + grain, b + grain, open)
})

const space = picture(p => {
  const v = p.uv.y
  const x = p.point.x
  const y = p.point.y
  const ground = deep.sample(p.uv)
  const glow = 1 + mood.level * 0.24 + mood.busy * 0.16
  let r = ground.x * glow
  let g = ground.y * glow
  let b = ground.z * glow

  // Five sheets of stars, far to near, sliding past at their own speeds.
  const flown = travel.at(vec2(0, 0)).x
  const amount = 0.3 + mood.level * 0.4 + mood.busy * 0.16
  let stars = 0
  let tone = 0
  for (let i = 0; i < 5; i++) {
    const close = i / 4
    const cell = mix(24, 118, close)
    const sx = x + flown * mix(0.8, 6.5, close) + i * 41
    const sy = y + flown * mix(0.2, 1.4, close) + i * 23
    const pick = hash(floor(sx / cell) + i * 13, floor(sy / cell))
    const ax = (fract(sx / cell) - 0.2 - 0.6 * fract(pick * 57)) * cell
    const ay = (fract(sy / cell) - 0.2 - 0.6 * fract(pick * 113)) * cell
    const d = length(vec2(ax, ay))
    const radius = mix(0.9, 2.1, close) * (0.7 + 0.6 * fract(pick * 29))
    const shown = smoothstep(0, 0.1, amount - pick)
    const twinkle = 0.78 + 0.22 * sin(time * (0.5 + fract(pick * 71)) + pick * 60)
    const halo = close * smoothstep(radius * 4.5, 0, d) * 0.16
    const star = shown * twinkle * (smoothstep(radius, radius * 0.2, d) * mix(0.55, 0.95, close) + halo)
    stars += star
    tone += star * (fract(pick * 43) - 0.5)
  }

  // Now and then a shooting star, more often as things get busy.
  let trail = 0
  for (let i = 0; i < 3; i++) {
    const clock = time / 6.5 + i / 3
    const turn = floor(clock)
    const go = fract(clock) * 6.5
    const shown = smoothstep(0, 0.05, 0.1 + mood.level * 0.5 + mood.busy * 0.35 - hash(turn, i + 5))
    const hx = (0.25 + 0.8 * hash(turn + 11, i)) * size.x - go * 520
    const hy = (0.6 + 0.45 * hash(turn + 23, i)) * size.y - go * 230
    // Along the path from the head, and away from it.
    const along = (x - hx) * 0.915 + (y - hy) * 0.404
    const away = abs((y - hy) * 0.915 - (x - hx) * 0.404)
    const body = smoothstep(0 - 2, 2, along) * smoothstep(170, 0, along)
    trail += shown * body * smoothstep(1.8, 0.2, away) * smoothstep(0, 0.15, go) * smoothstep(1.3, 0.7, go) * 0.75
  }
  const shine = clamp((stars + trail) * ground.w, 0, 1)
  r = mix(r, 0.9 + tone * 0.2, shine)
  g = mix(g, 0.92, shine)
  b = mix(b, 1 - tone * 0.2, shine)

  // Soft green when a turn is done, soft red when it failed.
  const wash = 0.65 + 0.35 * v
  const done = mood.good * 0.2 * wash
  r = mix(r, 0.2, done)
  g = mix(g, 0.56, done)
  b = mix(b, 0.36, done)
  const failed = mood.bad * 0.26 * wash
  r = mix(r, 0.6, failed)
  g = mix(g, 0.2, failed)
  b = mix(b, 0.22, failed)

  return vec4(r, g, b, 1)
})

export default shader({ fps: 30, passes: [deep, travel, space] })
