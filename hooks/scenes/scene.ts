import type { ThemeSetArgs } from 'claude-code'

/** Everything a scene needs besides its GPU animation. */
export type Scene = {
  /** How the scene is named to the person. */
  title: string
  /** What the drawing shows, for a reader that can't see it. */
  alt: string
  /** The simpler drawing, shown where the GPU animation can't play. */
  svg: string
  colors: NonNullable<ThemeSetArgs['colors']>
  /** Lines from makeColors: a "Desktop won't paint" one must be fixed. */
  problems: string[]
  glass: { blur: number; tint: string; opacity: number }
  sound: NonNullable<ThemeSetArgs['sound']>
}

/** A repeatable stand-in for Math.random, so a drawing never changes. */
export const seeded = (seed: number): (() => number) => {
  let state = seed

  return () => {
    state = (state * 16807) % 2147483647

    return state / 2147483647
  }
}
