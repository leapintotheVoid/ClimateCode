import {
  abs, buffer, dt, exp, floor, fract, length, max, mix, mod, picture, shader,
  sin, size, smoothstep, time, values, vec2, vec4,
} from 'claude-code/shader'
import type { Buffer } from 'claude-code/shader'

// All math here is on plain numbers, so the file can also be drawn off the GPU.
const mood = values({ level: [0, 1], busy: [0, 1], good: [0, 1], bad: [0, 1] })

const hash = (x: number, y: number) =>
  fract(sin(mod(x, 97) * 127.1 + mod(y, 89) * 311.7) * 43758.5453)

/** Smooth noise that repeats every `across` cells, 0 to 1. */
const cells = (x: number, y: number, across: number) => {
  const cx = floor(x)
  const cy = floor(y)
  const fx = smoothstep(0, 1, fract(x))
  const fy = smoothstep(0, 1, fract(y))
  const nx = mod(cx + 1, across)
  const ny = mod(cy + 1, across)

  return mix(mix(hash(cx, cy), hash(nx, cy), fx), mix(hash(cx, ny), hash(nx, ny), fx), fy)
}

// That noise in a tile, worked out once: each wave reads it, which would be
// slow to work out again for every pixel. One lane is smooth, one is torn.
const tile = buffer({ once: true, size: [512, 512], float: 16, wrap: 'repeat' }, p => {
  const soft = cells(p.uv.x * 32, p.uv.y * 32, 32)

  return vec4(soft, soft * 0.6 + cells(p.uv.x * 64, p.uv.y * 64, 64) * 0.4, 0, 1)
})

/** The smooth noise, over a plane without end. */
const noise = (x: number, y: number) => tile.sample(vec2(x / 32, y / 32)).x

/** Where the sea meets the sky. */
const HORIZON = 0.47

// How far the waves have rolled, kept as a running total so that a change of
// speed never makes them jump.
const travel: Buffer = buffer({ size: [1, 1], float: 32 }, () => {
  const was = travel.at(vec2(0, 0))

  return vec4(was.x + dt * (0.42 + mood.level * 0.5 + mood.busy * 0.4), 0, 0, 1)
})

const sea = picture(p => {
  const u = p.uv.x
  const v = p.uv.y
  const wide = size.x / max(size.y, 1)
  const s = u * wide
  const rolled = travel.at(vec2(0, 0)).x
  const storm = mood.level

  // The last light of the day.
  const up = smoothstep(HORIZON - 0.02, 1, v)
  const low = smoothstep(0.78, HORIZON, v)
  let r = mix(0.2, 0.04, up) + low * low * 0.27
  let g = mix(0.27, 0.085, up) + low * low * 0.1
  let b = mix(0.36, 0.15, up) + low * low * 0.02
  const sx = s - wide * 0.27
  const sun = length(vec2(sx, v - HORIZON - 0.022))
  const halo = smoothstep(0.5, 0, sun)
  const disc = smoothstep(0.047, 0.043, sun)
  r += halo * halo * 0.24 + disc * 0.3
  g += halo * halo * 0.11 + disc * 0.22
  b += halo * halo * 0.03 + disc * 0.1

  // Cloud banks, heavier in a storm.
  const drift = rolled * 0.05
  const bank = noise(s * 1.5 + drift, v * 6) * 0.65 + noise(s * 3.7 + drift * 1.7, v * 14 + 5) * 0.35
  const cloud = smoothstep(0.62 - storm * 0.34, 0.95 - storm * 0.2, bank) * (0.55 + storm * 0.35)
  r = mix(r, 0.12 + low * 0.1, cloud)
  g = mix(g, 0.16 + low * 0.045, cloud)
  b = mix(b, 0.215 + low * 0.01, cloud)

  // Eight rows of waves, from the horizon to the shore.
  const swell = 0.3 + storm * 1.05 + mood.busy * 0.4
  const water = smoothstep(HORIZON + 0.0012, HORIZON, v)
  r = mix(r, 0.29, water)
  g = mix(g, 0.27, water)
  b = mix(b, 0.31, water)
  let foam = 0
  for (let i = 0; i < 8; i++) {
    const near = i / 7
    const base = HORIZON - 0.012 - 0.43 * near * (0.35 + 0.65 * near)
    const zoom = mix(30, 3.4, 1 - (1 - near) * (1 - near))
    const ahead = s * zoom + i * 2.4 - rolled * mix(1.5, 1, near)
    // A sine pushed into itself leans up into peaks, as a swell does.
    const wave = sin(ahead + 0.45 * sin(ahead + 0.6)) * 0.62
      + sin(ahead * 2.27 + rolled * 0.6 + i) * 0.2
      + sin(ahead * 0.41 - rolled * 0.3 + i * 1.7) * 0.4
    const crest = base + wave * swell * mix(0.0022, 0.034, near)
    const under = smoothstep(crest + 0.0012 + near * 0.001, crest, v)
    const depth = max(crest - v, 0)
    const lit = exp(0 - depth * mix(90, 16, near)) * under
    r = mix(r, mix(0.2, 0.022, near) + lit * mix(0.1, 0.05, near), under)
    g = mix(g, mix(0.235, 0.075, near) + lit * mix(0.075, 0.105, near), under)
    b = mix(b, mix(0.29, 0.115, near) + lit * mix(0.07, 0.12, near), under)
    // White water on the peaks, once the wind is up.
    const fine = mix(74, 26, near)
    const torn = tile.sample(
      vec2(((s + v * 1.3) * fine - rolled * 1.4 + i * 9) / 32, ((v * 2.6 - s * 0.8) * fine) / 32),
    ).y
    const cap = smoothstep(0.25, 0.95, wave) * exp(0 - depth * mix(240, 52, near))
    foam = mix(foam, 0, under) + under * cap * smoothstep(0.36, 0.72, torn) * (storm * 0.62 + mood.busy * 0.2)
  }

  // The sun's path on the water.
  const down = max(HORIZON - v, 0)
  const path = smoothstep(0.035 + down * 0.42, 0, abs(sx)) * water
  const glint = noise(s * 34 + v * 24 - rolled * 0.5, v * 150 - s * 9 + rolled * 1.6)
  const gold = path * smoothstep(0.5, 0.9, glint) * exp(0 - down * 4.5) * (0.62 - storm * 0.34)
  r = mix(r, 0.95, gold)
  g = mix(g, 0.68, gold)
  b = mix(b, 0.47, gold)
  r = mix(r, 0.72, foam)
  g = mix(g, 0.82, foam)
  b = mix(b, 0.86, foam)

  // A speck of noise hides banding in the sky.
  const grain = (hash(floor(p.point.x), floor(p.point.y)) - 0.5) / 120
  r += grain
  g += grain
  b += grain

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

export default shader({ fps: 30, passes: [tile, travel, sea] })
