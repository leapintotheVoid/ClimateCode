import {
  abs, atan, buffer, clamp, cos, dt, floor, fract, length, max, min, mix, mod,
  picture, px, shader, shapes, sin, size, smoothstep, sqrt, step, time, values, vec2,
  vec4,
} from 'claude-code/shader'
import type { Buffer } from 'claude-code/shader'

// A sea in the manner of old Japanese woodblock prints. The waves are drawn
// once into textures, as shapes and lines and not as colors, and each frame
// only moves, inks and colors them. That keeps rich waves cheap to play.

// All math here is on plain numbers, so the file can also be drawn off the GPU.
const mood = values({ level: [0, 1], busy: [0, 1], good: [0, 1], bad: [0, 1] })

const TURN = 6.2831853

const hash = (x: number, y: number) =>
  fract(sin(mod(x, 97) * 127.1 + mod(y, 89) * 311.7) * 43758.5453)

/** Smooth noise over a plane that repeats every `across` cells sideways. */
const noise = (x: number, y: number, across: number) => {
  const cx = floor(x)
  const cy = floor(y)
  const fx = smoothstep(0, 1, fract(x))
  const fy = smoothstep(0, 1, fract(y))
  const ax = mod(cx, across)
  const bx = mod(cx + 1, across)

  return mix(mix(hash(ax, cy), hash(bx, cy), fx), mix(hash(ax, cy + 1), hash(bx, cy + 1), fx), fy)
}

/**
 * A row of foam claws, one to a cell of `q`, reaching out along `h` and hooked
 * to one side. Above 0 inside a claw, below 0 outside.
 */
const claws = (q: number, h: number, across: number, seed: number) => {
  // Bending the whole row, and not each claw, keeps every claw in its cell.
  const bent = q + max(h, 0) * max(h, 0) * 0.42
  const reach = 0.5 + 0.8 * hash(mod(floor(bent), across), seed)
  const out = max(h, 0) / reach

  return 0.49 * sqrt(max(1 - out * out, 0)) - abs(fract(bent) - 0.5) - max(out - 1, 0) * 0.6
}

// How far the sea has rolled, kept as a running total so that a change of
// speed never makes it jump.
const travel: Buffer = buffer({ size: [1, 1], float: 32 }, () => {
  const was = travel.at(vec2(0, 0))

  return vec4(was.x + dt * (0.5 + mood.level * 0.35 + mood.busy * 0.4), 0, 0, 1)
})

// The great wave, in a square from -1 to 1: a crescent, which is one circle
// with a second one (the hollow under the lip) cut from it.
// Lanes: body, foam, the running count of its lines, and dabs in the foam.
const breaker = buffer({ once: true, size: [1024, 1024], float: 16 }, p => {
  const x = p.uv.x * 2 - 1
  const y = p.uv.y * 2 - 1
  const wob = (noise(x * 5 + 9, y * 5 + 9, 64) - 0.5) * 0.05
  const outer = 0.88 - length(vec2(x + 0.1, y + 0.15)) + wob
  const hx = x - 0.36
  const hy = y + 0.1
  const hollow = length(vec2(hx, hy)) - 0.58 + wob * 0.6
  const body = min(outer, hollow)

  // Round the hollow: 0 at its left, below 0 on the way up to the lip.
  const round = atan(0 - hy, 0 - hx)
  const lip = smoothstep(0.35, 1.25, 0 - round) * smoothstep(2.3, 1.95, 0 - round)

  // Claws hang from the lip into the hollow, with smaller ones on their tips.
  const drop = (0 - hollow) / 0.2 / max(lip, 0.05)
  const q = round * 4.6 + 40
  const big = claws(q, drop, 97, 3)
  const small = claws(q * 2.6 + 0.3, (drop - 0.34) * 1.9, 97, 5)
  const tiny = claws(q * 5.8 + 0.6, (drop - 0.62) * 3.4, 97, 7)
  const hang = max(max(big, small * 0.7), tiny * 0.5)
  // Above the lip the foam spills a little way back over the wave.
  const spill = claws(q * 1.7 + 0.2, (hollow - lip * 0.13) / 0.13 / max(lip, 0.05), 97, 9)
  const edge = hollow > 0 ? max(spill, (lip * 0.13 - hollow) * 6) : hang
  const roof = smoothstep(0.08, 0.3, lip) * smoothstep(0 - 0.2, 0 - 0.08, outer)

  // A frothing crest along the back, thickest toward the lip.
  const back = atan(y + 0.15, x + 0.1)
  const crown = smoothstep(2.9, 1.1, back) * smoothstep(0.2, 0.7, back)
  const thick = 0.035 + crown * 0.045
  const froth = claws(back * 9 + 30, (0 - outer) / 0.075, 97, 11)
  const fringe = claws(back * 21 + 30.4, (0 - outer - 0.03) / 0.035, 97, 12)
  const curl = claws(back * 6.5 + 60, (outer - thick) / 0.13, 97, 13)
  const curls = claws(back * 17 + 60.5, (outer - thick - 0.05) / 0.06, 97, 15)
  const cap = outer > 0 ? max(max(curl, curls * 0.6), (thick - outer) * 8) : max(froth, fringe * 0.6)
  const crest = mix(0 - 0.5, min(cap, hollow * 9 + 0.6), smoothstep(0.05, 0.3, crown))
  // Thin strands of foam running up the face.
  const strand = noise(hollow * 34 + round * 1.6 + 7, round * 3.4 + 9, 97) - 0.86
  const foam = max(max(mix(0 - 0.5, edge, roof), crest), min(strand, body * 9))

  // The lines sweep up from the trough and bunch together at the lip.
  const lines = hollow * (11 + 6 * lip) + round * 0.55 + noise(round * 2 + 8, hollow * 6 + 5, 97) * 0.55
  const dabs = noise(x * 21 + y * 8 + 40, y * 25 - x * 6 + 40, 97)

  return vec4(body, foam, lines, dabs)
})

// A strip of rolling swell that repeats sideways, drawn the same way. Its
// height runs from -1 to 1, and `q` once around the strip.
const swell = buffer({ once: true, size: [2048, 512], float: 16, wrap: 'repeat' }, p => {
  const q = p.uv.x
  const h = p.uv.y * 2 - 1
  const a = q * TURN
  // Steep on one side, long on the other.
  const lean = a * 5 + 0.9 * sin(a * 2) + 0.65 * sin(a * 5 + 0.9 * sin(a * 2) + 0.4)
  const hump = 0.5 + 0.5 * sin(lean)
  const tall = 0.62 + 0.38 * sin(a * 3 + 1.2)
  const crest = 0 - 0.35 + 0.78 * hump * hump * tall + 0.05 * sin(a * 11 + 2)
  const body = crest - h
  const peak = smoothstep(0.42, 0.95, hump) * smoothstep(0.35, 0.8, tall)

  // Claws thrown up off the peaks, and scallops of foam sliding down behind.
  const up = (h - crest) / 0.3 / max(peak, 0.05)
  const big = claws(q * 72, up, 72, 3)
  const small = claws(q * 216 + 0.4, (up - 0.4) * 2.4, 216, 5)
  const down = (body - 0.03 - peak * 0.1) / 0.32 / max(peak, 0.05)
  const slide = claws(q * 60 + 0.2 - body * 5, down, 60, 9)
  const drip = claws(q * 165 + 0.7 - body * 14, (down - 0.35) * 2, 165, 11)
  const cap = body > 0 ? max(slide, drip * 0.6) : max(big, small * 0.6)
  const strand = noise(q * 40 + 3, body * 30 + sin(a * 5) * 2 + 40, 40) - 0.87
  // None at the very foot, which is stretched down behind the next row.
  const foot = smoothstep(0 - 0.6, 0 - 0.8, h)
  const foam = mix(max(mix(0 - 0.5, cap, smoothstep(0.02, 0.25, peak)), min(strand, body * 6)), 0 - 0.5, foot)

  // Lines lie along the wave, wide on its shoulder and close in the trough.
  const lines = body * (3.4 + 3.4 * (1 - hump)) + 0.42 * sin(a * 5 + 1) + noise(q * 24, h * 4 + 9, 24) * 0.7
  const dabs = noise(q * 260, h * 32 + 40, 260)

  return vec4(body, foam, lines, dabs)
})

// The far sky, drawn once: ink rolled out in bands, a red sun and a white peak.
// The last lane is the grain of the paper, which the waves share.
const sky = buffer({ once: true, scale: 1 }, p => {
  const v = p.uv.y
  const wide = size.x / max(size.y, 1)
  const s = p.uv.x * wide
  const fibre = noise(p.point.x / 34, p.point.y / 1.7, 4096) * 0.55 + noise(p.point.x / 3, p.point.y / 3, 4096) * 0.45

  const up = smoothstep(0.42, 0.96, v)
  const low = smoothstep(0.66, 0.4, v)
  let r = mix(0.2, 0.05, up) + low * 0.36
  let g = mix(0.3, 0.1, up) + low * 0.21
  let b = mix(0.38, 0.2, up) + low * 0.08

  // Long flat clouds with round ends.
  for (let i = 0; i < 4; i++) {
    const cy = 0.6 + i * 0.085
    const cx = wide * (0.44 + 0.5 * hash(i, 3))
    const reach = 0.12 + 0.17 * hash(i, 5)
    const thick = 0.011 + 0.007 * hash(i, 7)
    const d = length(vec2(max(abs(s - cx) - reach, 0), v - cy)) - thick
    const cloud = smoothstep(0.0015, 0, d) * 0.17
    r = mix(r, 0.56, cloud)
    g = mix(g, 0.55, cloud)
    b = mix(b, 0.52, cloud)
  }

  const sun = smoothstep(0.0735, 0.072, length(vec2(s - wide * 0.72, v - 0.605)))
  r = mix(r, 0.66, sun * 0.85)
  g = mix(g, 0.25, sun * 0.85)
  b = mix(b, 0.19, sun * 0.85)

  // The mountain, with snow running down its gullies.
  const mx = s - wide * 0.565
  const slope = 0.545 - abs(mx) * 0.52 - mx * mx * 0.5 + 0.09 * smoothstep(0.05, 0, abs(mx)) * (0 - abs(mx)) * 4
  const flat = min(slope, 0.532)
  const rock = smoothstep(flat + 0.001, flat - 0.0005, v)
  const gully = 0.044 + 0.026 * sin(mx * 150) * sin(mx * 67 + 1)
  const white = smoothstep(gully, gully - 0.003, 0.532 - v + abs(mx) * 0.12)
  r = mix(r, mix(0.15, 0.74, white), rock)
  g = mix(g, mix(0.235, 0.74, white), rock)
  b = mix(b, mix(0.34, 0.7, white), rock)

  return vec4(r, g, b, fibre)
})

/** The colors of one wave: `near` is 0 at the horizon and 1 at the shore. */
const ink = (body: number, full: number, lines: number, dabs: number, near: number, soft: number) => {
  // Three inks, cut into lines, each a little uneven as if by hand.
  const cut = 0.5 + 0.5 * sin(lines * TURN) + (dabs - 0.5) * 0.16
  const teal = smoothstep(0.5, 0.62, cut) * mix(0.55, 0.92, near)
  const pale = smoothstep(0.88, 0.96, cut) * mix(0.3, 0.6, near)
  // White foam with a dark line round it, then blue contours and dabs inside.
  const line = smoothstep(0 - 0.13, 0 - 0.06, full) * mix(0.4, 0.85, near)
  const white = smoothstep(0 - 0.02, 0.03, full)
  const contour = smoothstep(0.05, 0, abs(full - 0.2)) * 0.55
  const dab = max(contour, smoothstep(0.7, 0.8, dabs) * smoothstep(0.05, 0.16, full) * 0.5)
  const wet = smoothstep(0, soft, body)
  const r = mix(mix(mix(0.16, 0.035, near), 0.16, teal), 0.52, pale)
  const g = mix(mix(mix(0.27, 0.125, near), 0.49, teal), 0.74, pale)
  const b = mix(mix(mix(0.38, 0.29, near), 0.55, teal), 0.75, pale)
  const dark = max(line, 1 - wet)

  return vec4(
    mix(mix(r, 0.025, dark), mix(0.86, 0.34, dab), white),
    mix(mix(g, 0.08, dark), mix(0.86, 0.62, dab), white),
    mix(mix(b, 0.17, dark), mix(0.8, 0.68, dab), white),
    1,
  )
}

const sea = picture(p => {
  const v = p.uv.y
  const wide = size.x / max(size.y, 1)
  const s = p.uv.x * wide
  const rolled = travel.at(vec2(0, 0)).x
  const back = sky.sample(p.uv)
  const dot = px / max(size.y, 1)
  const flow = rolled * 0.16

  // Only the front wave at this spot is colored, and the one it is drawn over:
  // `cover` is how much of the front one shows.
  let front = vec4(0 - 1, 0 - 1, 0, 0)
  let behind = vec4(0 - 1, 0 - 1, 0, 0)
  let frontNear = 0
  let behindNear = 0
  let frontSoft = 1
  let behindSoft = 1
  let cover = 0
  let floorCover = 0

  /** Lays a wave over the ones so far. `unit` is its scale on the screen. */
  const lay = (body: number, foam: number, lines: number, dabs: number, near: number, unit: number) => {
    // Rougher seas carry more foam.
    const soft = (dot / unit) * 1.5
    const full = foam + mood.level * 0.05 + mood.busy * 0.03
    const shows = max(
      clamp(max(body / soft, full * 20 + 0.4), 0, 1),
      smoothstep(0 - 0.13, 0 - 0.06, full) * mix(0.4, 0.85, near),
    )
    if (shows > 0) {
      behind = front
      behindNear = frontNear
      behindSoft = frontSoft
      floorCover = max(floorCover, cover)
      front = vec4(body, full, lines - flow, dabs)
      frontNear = near
      frontSoft = soft
      cover = shows
    }
  }

  // The great wave on the left, or its smaller mirror image on the right.
  // Both shrink in a narrow window, so that they never meet.
  const fit = min(1, wide / 1.14)
  const great = step(s, wide - 0.43 * fit)
  const rock = rolled * 0.8 + great * 2.1
  const grown = fit * (mix(0.2, 0.37, great) + (mood.level * 0.12 + mood.busy * 0.03) * mix(0.6, 1, great))
  const side = mix(wide - 0.17 * fit - s, s - 0.27 * fit, great) - 0.016 * sin(rock)
  const rise = v - 0.17 - (1 - great) * 0.12 - grown * 0.6 - 0.012 * sin(rock + 1.2)
  const tilt = 0.035 * sin(rock + 0.5)
  const wx = (side * cos(tilt) + rise * sin(tilt)) / grown
  const wy = (rise * cos(tilt) - side * sin(tilt)) / grown
  const wave = breaker.sample(vec2(wx * 0.5 + 0.5, wy * 0.5 + 0.5))
  const inside = smoothstep(1, 0.98, abs(wx)) * smoothstep(1, 0.98, abs(wy))

  // Five rows of swell, far to near. At any height at most three can show, so
  // only those are read. The breakers stand between the second and the third.
  const first = v > 0.32 ? 0 : v > 0.21 ? 1 : 2
  for (let i = 0; i < 3; i++) {
    const row = first + i
    if (row === 2) {
      lay(mix(0 - 1, wave.x, inside), mix(0 - 1, wave.y, inside), wave.z, wave.w, mix(0.35, 0.6, great), grown)
    }
    const near = row / 4
    const high = mix(0.03, 0.135, near) * (0.72 + mood.level * 0.5 + mood.busy * 0.13)
    const base = mix(0.425, 0.045, near * (0.55 + 0.45 * near))
    const h = (v - base) / high - 0.1 * sin(rolled * 1.1 + row * 1.9 + s * 2)
    const across = s / mix(0.85, 2.7, near) - rolled * mix(0.012, 0.03, near) + row * 0.37
    const seen = swell.sample(vec2(across, clamp(h, 0 - 0.99, 0.99) * 0.5 + 0.5))
    lay(seen.x, seen.y, seen.z + max(0 - 0.99 - h, 0) * 5, seen.w, near, high)
  }
  const under = ink(behind.x, behind.y, behind.z, behind.w, behindNear, behindSoft)
  const over = ink(front.x, front.y, front.z, front.w, frontNear, frontSoft)
  let r = mix(mix(back.x, under.x, floorCover), over.x, cover)
  let g = mix(mix(back.y, under.y, floorCover), over.y, cover)
  let b = mix(mix(back.z, under.z, floorCover), over.z, cover)

  // Everything is printed on the same paper.
  const paper = 0.9 + 0.17 * back.w
  r = r * paper
  g = g * paper
  b = b * paper

  // Soft green when a turn is done, soft red when it failed.
  const wash = 0.65 + 0.35 * v
  const done = mood.good * 0.26 * wash
  r = mix(r, 0.2, done)
  g = mix(g, 0.56, done)
  b = mix(b, 0.36, done)
  const failed = mood.bad * 0.28 * wash
  r = mix(r, 0.6, failed)
  g = mix(g, 0.2, failed)
  b = mix(b, 0.22, failed)

  return vec4(r, g, b, 1)
})

// Spray thrown off the lips of both breakers: drops that fly up, hang and fall.
const spray = shapes(
  { count: 1, instances: 190, cover: 0.1, draw: 'points' },
  (vertex, i) => {
    const great = i < 125 ? 1 : 0
    const wide = size.x / max(size.y, 1)
    const rolled = travel.at(vec2(0, 0)).x
    const rock = rolled * 0.8 + great * 2.1
    const fit = min(1, wide / 1.14)
    const grown = fit * (mix(0.2, 0.37, great) + (mood.level * 0.12 + mood.busy * 0.03) * mix(0.6, 1, great))
    const lasts = 2.2 + 1.6 * hash(i, 3)
    const clock = time / lasts + hash(i, 5)
    const age = fract(clock)
    const throwNo = floor(clock)
    const along = hash(i + throwNo, 7)
    // From the back of the crest round to the tip of the lip.
    const from = mix(1.75, 0.62, along)
    const x0 = 0 - 0.1 + 0.9 * cos(from)
    const y0 = 0 - 0.15 + 0.9 * sin(from)
    const push = (0.25 + 0.5 * hash(i, throwNo + 11)) * (0.75 + mood.level * 0.6 + mood.busy * 0.25)
    const x = x0 + age * (0.18 + 0.5 * hash(i, throwNo + 13)) * (0.8 + mood.level * 0.5)
    const y = y0 + age * push * 1.7 - age * age * (push * 1.2 + 0.55)
    const s = mix(wide - 0.17 * fit - x * grown, 0.27 * fit + x * grown, great) + mix(0 - 1, 1, great) * 0.016 * sin(rock)
    const v = 0.17 + (1 - great) * 0.12 + grown * 0.6 + 0.012 * sin(rock + 1.2) + y * grown
    const shown = 0.34 + mood.level * 0.42 + mood.busy * 0.24

    return {
      at: vec2((s / wide) * 2 - 1, v * 2 - 1),
      size: clamp(((2.4 + 8 * hash(i, 17) * hash(i, 19) * hash(i, 29)) * (0.7 + 0.5 * great)) / px, 1, 64),
      a: vec4(smoothstep(0, 0.08, age) * smoothstep(1, 0.72, age), 0, 0, 0),
      hide: hash(i, 23) > shown,
    }
  },
  spot => {
    const d = length(vec2(spot.coord.x - 0.5, spot.coord.y - 0.5))
    const alpha = smoothstep(0.5, 0.36, d) * spot.a.x * 0.9
    const tint = 0.35 * (mood.good + mood.bad)

    return vec4(
      mix(0.86, mix(0.55, 0.8, mood.bad), tint) * alpha,
      mix(0.86, mix(0.8, 0.6, mood.bad), tint) * alpha,
      mix(0.8, 0.65, tint) * alpha,
      alpha,
    )
  },
)

export default shader({ fps: 30, passes: [breaker, swell, sky, travel, sea, spray] })
