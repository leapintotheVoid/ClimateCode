import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, ThemeSetArgs, Timer } from 'claude-code'

import type { Level, Look, Mood, SceneName } from '../types'
import { aurora } from './scenes/aurora'
import { ocean } from './scenes/ocean'
import { rain } from './scenes/rain'
import type { Scene } from './scenes/scene'
import { snow } from './scenes/snow'
import { space } from './scenes/space'

const SCENES: Record<SceneName, Scene> = { snow, rain, space, ocean, aurora }
const NAMES = Object.keys(SCENES) as SceneName[]
const LEVELS: Record<Level, number> = { light: 0, heavy: 0.5, blizzard: 1 }

const OFF: Look = { scene: null, level: 'light', sound: false }
const CALM: Mood = { phase: 'calm', energy: 0 }
/** How long the green or red stays before the scene calms down. */
const TINT_MS = 6000

const look = atom({ plugin: 'climatecode', key: 'look' } as const, OFF, { shape: 'look-1' })
const mood = atom({ plugin: 'climatecode', key: 'mood' } as const, CALM, { shape: 'mood-1' })

const isScene = (word: unknown): word is SceneName =>
  typeof word === 'string' && Object.hasOwn(SCENES, word)
const isLevel = (word: unknown): word is Level =>
  typeof word === 'string' && Object.hasOwn(LEVELS, word)

/** Reads a saved choice, falling back wherever a field isn't one we know. */
const toLook = (saved: unknown): Look => {
  const { scene, level, sound } = (saved ?? {}) as Partial<Record<keyof Look, unknown>>

  return {
    scene: isScene(scene) ? scene : null,
    level: isLevel(level) ? level : OFF.level,
    sound: sound === true,
  }
}

const HELP = `Scenes: ${NAMES.join(', ')}. Levels: ${Object.keys(LEVELS).join(', ')}. Also: sound on, sound off, off.`

const describe = ({ scene, level, sound }: Look): string =>
  scene === null
    ? `ClimateCode is off. ${HELP}`
    : `${SCENES[scene].title}, ${level}, sound ${sound ? 'on' : 'off'}. ${HELP}`

/** Puts the chosen scene, its colors and its sound on the session. */
const wear = async ($: EngineInterface, { scene, sound }: Look): Promise<void> => {
  if (scene === null) {
    return
  }
  const { colors, glass, sound: noise } = SCENES[scene]
  const theme: ThemeSetArgs = { colors, backdrop: { scene, glass }, overrideColorScheme: 'dark' }

  if (!sound) {
    await $.theme.set(theme)

    return
  }

  try {
    await $.theme.set({ ...theme, sound: noise })
  } catch (error) {
    // An older app takes no sound: keep the scene without it.
    $.ui.log(`ClimateCode: no sound here (${String(error)})`)
    await $.theme.set(theme)
  }
}

export const register: Register = on => {
  let calming: Timer | undefined

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'scene',
      description: 'Pick a ClimateCode scene, its intensity or its sound',
      argumentHint: `[${NAMES.join('|')}|light|heavy|blizzard|sound on|sound off|off]`,
      immediate: true,
    })
    const saved = await $.store.get('look')
    const chosen = toLook(saved)
    await update($, look, () => chosen)
    await update($, mood, () => CALM)
    await wear($, chosen)

    if (saved === undefined && (await $.store.get('greeted')) !== true) {
      await $.store.set('greeted', true)
      $.ui.toast('ClimateCode is ready. Type /scene snow, or try rain, space, ocean or aurora.')
    }

    return next(e)
  })

  on('command.run', { command: 'scene' }, async ($, e) => {
    const words = e.args
      .trim()
      .toLowerCase()
      .replace(/\bnorthern[\s-]*lights?\b/g, 'aurora')
      .split(/\s+/)
      .filter(Boolean)
    const now = await read($, look)
    const wanted: Look = { ...now }

    if (words.length === 0) {
      return { text: describe(now), isTextDisplayOnly: true }
    }

    // Words combine, so `/scene snow heavy` sets both at once.
    for (let i = 0; i < words.length; i++) {
      const word = words[i]

      if (isScene(word)) {
        wanted.scene = word
      } else if (isLevel(word)) {
        wanted.level = word
      } else if (word === 'sound' && (words[i + 1] === 'on' || words[i + 1] === 'off')) {
        wanted.sound = words[i + 1] === 'on'
        i++
      } else if (word === 'off' && words.length === 1) {
        wanted.scene = null
      } else {
        return { text: `ClimateCode doesn't know "${words.join(' ')}". ${HELP}`, isTextDisplayOnly: true }
      }
    }

    await $.store.set('look', wanted)
    await update($, look, () => wanted)

    if (wanted.scene === null) {
      if (now.scene !== null) {
        await $.theme.clear()
      }

      return {
        text: words[0] === 'off' ? 'ClimateCode is off.' : `Saved. Pick a scene to see it: ${NAMES.join(', ')}.`,
        isTextDisplayOnly: true,
      }
    }

    // A new level only changes the animation, so the theme stays as it is.
    if (wanted.scene !== now.scene || wanted.sound !== now.sound) {
      await wear($, wanted)
    }
    const speaker = wanted.sound && !now.sound ? ' Press the speaker in the title bar to hear it.' : ''

    return {
      text: `${SCENES[wanted.scene].title}, ${wanted.level}, sound ${wanted.sound ? 'on' : 'off'}.${speaker}`,
      isTextDisplayOnly: true,
    }
  })

  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      calming?.cancel()
      calming = undefined
      await update($, mood, () => ({ phase: 'working', energy: 0.35 }))
    }

    return next(e)
  })

  // Heard after each tool call, so the mod has no say in whether or how it runs.
  on('classic.PostToolUse', ($, e, next) => {
    if (e.agent_id === undefined) {
      update($, mood, was =>
        was.phase === 'working' ? { ...was, energy: Math.min(1, was.energy + 0.08) } : was,
      ).catch(() => {})
    }

    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    if (e.agentId === undefined) {
      calming?.cancel()
      calming = undefined
      const phase = e.reason === 'answer' ? 'done' : e.reason === 'error' ? 'error' : 'calm'
      await update($, mood, () => ({ phase, energy: 0 }))

      if (phase !== 'calm') {
        calming = $.clock.after(TINT_MS, () => {
          update($, mood, was => (was.phase === phase ? CALM : was)).catch(() => {})
        })
      }
    }

    return next(e)
  })

  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    const { plugin, scene } = e.props

    if (e.surface !== 'desktop' || plugin !== 'climatecode' || !isScene(scene)) {
      return next(e)
    }
    const { Shader, Svg } = $.ui.resolve(e)
    const { level } = await read($, look)
    const { phase, energy } = await read($, mood)
    const values = {
      level: LEVELS[level],
      busy: energy,
      good: phase === 'done' ? 1 : 0,
      bad: phase === 'error' ? 1 : 0,
    }
    const { svg, alt } = SCENES[scene]
    const still = <Svg source={svg} alt={alt} isInteractive />

    // The engine reads each shader's path off the source, so each is spelled out.
    switch (scene) {
      case 'snow':
        return <Shader module="./shaders/snow.ts" values={values}>{still}</Shader>
      case 'rain':
        return <Shader module="./shaders/rain.ts" values={values}>{still}</Shader>
      case 'space':
        return <Shader module="./shaders/space.ts" values={values}>{still}</Shader>
      case 'ocean':
        return <Shader module="./shaders/ocean.ts" values={values}>{still}</Shader>
      case 'aurora':
        return <Shader module="./shaders/aurora.ts" values={values}>{still}</Shader>
    }
  })
}
