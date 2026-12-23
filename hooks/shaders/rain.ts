import {
  abs, buffer, dt, floor, fract, length, max, mix, mod, picture, shader, sin,
  size, smoothstep, step, time, values, vec2, vec4,
} from 'claude-code/shader'
import type { Buffer } from 'claude-code/shader'

// All math here is on plain numbers, so the file can also be drawn off the GPU.
const mood = values({ level: [0, 1], busy: [0, 1], good: [0, 1], bad: [0, 1] })

const hash = (x: number, y: number) =>
  fract(sin(mod(x, 97) * 127.1 + mod(y, 89) * 311.7) * 43758.5453)

/** Where the wet street begins. */
const STREET = 0.2

// How far the rain has fallen, kept as a running total so that a change of
// speed never makes it jump.
const travel: Buffer = buffer({ size: [1, 1], float: 32 }, () => {
  const was = travel.at(vec2(0, 0))

  return vec4(was.x + dt * (0.8 + mood.level * 0.35 + mood.busy * 0.2), 0, 0, 1)
})

// The still city, drawn once for each window size.
const city = buffer({ once: true }, p => {
  const v = p.uv.y
  const s = p.uv.x * (size.x / max(size.y, 1))

  // Low cloud, lit from below by the city.
  const up = smoothstep(0.2, 1, v)
  const cloud = 0.5 + 0.25 * sin(s * 2.1 + v * 5) + 0.25 * sin(s * 4.7 - v * 9 + 2)
  let r = mix(0.25, 0.068, up) + cloud * 0.018
  let g = mix(0.255, 0.09, up) + cloud * 0.02
  let b = mix(0.285, 0.125, up) + cloud * 0.024

  // Three rows of buildings, far to near, on a grid their windows share.
  for (let i = 0; i < 3; i++) {
    const near = i / 2
    const pane = 0.0125
    const wide = pane * (5 + i * 2)
    const col = floor(s / wide + i * 0.4)
    const tall = mix(0.4, 0.27, near) + mix(0.24, 0.15, near) * hash(col, i + 3)
    const body = smoothstep(tall + 0.0015, tall, v)
    r = mix(r, mix(0.165, 0.062, near), body)
    g = mix(g, mix(0.185, 0.079, near), body)
    b = mix(b, mix(0.225, 0.105, near), body)

    const wx = s / pane + i * 0.4 * (5 + i * 2)
    const wy = v / 0.021
    const lit = step(mix(0.9, 0.76, near), hash(floor(wx) + i * 11, floor(wy)))
    const inX = smoothstep(0.24, 0.32, fract(wx)) * smoothstep(0.78, 0.7, fract(wx))
    const inY = smoothstep(0.24, 0.3, fract(wy)) * smoothstep(0.76, 0.7, fract(wy))
    const glow = lit * inX * inY * step((floor(wy) + 1) * 0.021, tall - 0.004) * (0.3 + 0.35 * hash(floor(wy), floor(wx)))
    r = mix(r, 0.93, glow)
    g = mix(g, 0.7, glow)
    b = mix(b, 0.4, glow)
  }

  // A speck of noise hides banding in the sky.
  const grain = (hash(floor(p.point.x), floor(p.point.y)) - 0.5) / 120

  return vec4(r + grain, g + grain, b + grain, 1)
})

const rain = picture(p => {
  const u = p.uv.x
  const v = p.uv.y
  const x = p.point.x
  const y = p.point.y
  const wet = smoothstep(STREET + 0.001, STREET, v)

  // The street is the city upside down, broken up by the water.
  const deep = STREET - v
  const sway = sin(v * 104 + time * 1.1) * 0.0016 + sin(v * 47 - time * 0.7) * 0.0026
  const seen = city.sample(vec2(u + sway * wet, mix(v, STREET + deep * 1.5, wet)))
  let r = mix(seen.x, seen.x * 0.62 + 0.012, wet)
  let g = mix(seen.y, seen.y * 0.64 + 0.017, wet)
  let b = mix(seen.z, seen.z * 0.68 + 0.026, wet)

  // Mist thickens with the level.
  const mist = (mood.level * 0.34 + mood.busy * 0.06) * (0.8 + 0.2 * sin(u * 4 + v * 3 + time * 0.15))
  r = mix(r, 0.235, mist)
  g = mix(g, 0.27, mist)
  b = mix(b, 0.32, mist)

  const amount = 0.14 + mood.level * 0.56 + mood.busy * 0.24

  // Rings where drops land on the street.
  const gx = x / 74 + floor(y / 21) * 0.37
  const gy = y / 21
  const spot = hash(floor(gx), floor(gy) + 7)
  const life = time * 0.5 + spot * 9
  const age = fract(life)
  const lands = smoothstep(0, 0.1, amount * 0.8 - hash(floor(gx) + floor(life), floor(gy)))
  const ring = length(vec2(fract(gx) - 0.5, fract(gy) - 0.5)) - age * 0.42
  const rings = lands * smoothstep(0.075, 0, abs(ring)) * (1 - age) * smoothstep(0, 0.1, age) * wet * 0.2

  // Five sheets of rain, far to near.
  const fell = travel.at(vec2(0, 0)).x
  const lean = 0.05 + mood.level * 0.2 + mood.busy * 0.04
  let drops = 0
  for (let i = 0; i < 5; i++) {
    const close = i / 4
    const wide = mix(13, 44, close)
    const tall = mix(120, 310, close)
    const sx = x - y * lean + i * 31
    const col = floor(sx / wide)
    const sy = y + fell * mix(360, 760, close) + hash(col, i) * tall * 7
    const pick = hash(col + i * 17, floor(sy / tall))
    const along = fract(sy / tall)
    const across = abs(fract(sx / wide) - 0.15 - 0.7 * fract(pick * 57)) * wide
    const shown = smoothstep(0, 0.12, amount - pick)
    const line = smoothstep(mix(0.9, 1.7, close), 0, across)
    drops += shown * line * smoothstep(0.01, 0.04, along) * smoothstep(0.4, 0.06, along) * mix(0.2, 0.42, close)
  }
  const shine = drops + rings
  r = mix(r, 0.7, shine)
  g = mix(g, 0.78, shine)
  b = mix(b, 0.88, shine)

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

export default shader({ fps: 30, passes: [city, travel, rain] })
