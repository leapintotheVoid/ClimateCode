import { describe, expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'

type Theme = { backdrop?: { scene?: string }; colors?: unknown; sound?: unknown }

/** Stands for the engine beneath the mod, and records what reaches it. */
const engine = (on: On, saved: Record<string, unknown> = {}) => {
  const seen = { themes: [] as Theme[], clears: 0, toasts: 0 }
  mock.store(on, saved)
  const clock = mock.clock(on)
  on('command.register', () => ({ value: { command: 'scene' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('classic.PostToolUse', () => ({}))
  on('theme.set', (_, e) => {
    seen.themes.push(e as Theme)

    return { value: { isDrawn: true, requestId: 'backdrop' } }
  })
  on('theme.clear', () => {
    seen.clears++

    return { value: { isDrawn: false, reason: 'cleared' } }
  })
  on('ui.toast', () => {
    seen.toasts++

    return { value: undefined }
  })

  return { seen, clock }
}

const START = { cwd: '/', surface: 'desktop', isInteractive: true } as const
const TYPED = {
  origin: { kind: 'composer' },
  presentation: { isFullscreen: false, columns: 80 },
} as const
const run = (args: string) => ({ command: 'scene', args, ...TYPED })
const BACKDROP = {
  plugin: 'climatecode',
  component: 'Backdrop',
  requestId: 'backdrop',
  surface: 'desktop',
  props: { scene: 'snow', plugin: 'climatecode', glass: false },
} as const
const end = (reason: 'answer' | 'aborted' | 'error', turnId = 't1') => ({
  reason,
  answer: '',
  durationMs: 1,
  isAborted: reason === 'aborted',
  turnId,
})

describe('/scene', () => {
  test('nothing is drawn until a scene is picked', async ($, on) => {
    const { seen } = engine(on)
    await $.session.start(START)
    expect(seen.themes.length).toBe(0)
    expect(seen.toasts).toBe(1)
  })

  test('a scene brings its backdrop and colors, and no sound', async ($, on) => {
    const { seen } = engine(on)
    await $.session.start(START)
    const { text } = await $.command.run(run('snow'))
    expect(text).toContain('Snow, light, sound off')
    expect(seen.themes[0]?.backdrop?.scene).toBe('snow')
    expect(seen.themes[0]?.colors).toBeDefined()
    expect(seen.themes[0]?.sound).toBe(undefined)
  })

  test('sound plays only after it is asked for, and goes again', async ($, on) => {
    const { seen } = engine(on)
    await $.session.start(START)
    await $.command.run(run('snow'))
    await $.command.run(run('sound on'))
    expect(seen.themes.at(-1)?.sound).toBeDefined()
    await $.command.run(run('sound off'))
    expect(seen.themes.at(-1)?.sound).toBe(undefined)
  })

  test('words combine, and case does not matter', async ($, on) => {
    engine(on)
    await $.session.start(START)
    expect((await $.command.run(run('Snow HEAVY'))).text).toContain('Snow, heavy')
  })

  test('off clears the look', async ($, on) => {
    const { seen } = engine(on)
    await $.session.start(START)
    await $.command.run(run('snow'))
    expect((await $.command.run(run('off'))).text).toBe('ClimateCode is off.')
    expect(seen.clears).toBe(1)
  })

  test("off while already off leaves another mod's theme alone", async ($, on) => {
    const { seen } = engine(on)
    await $.session.start(START)
    await $.command.run(run('off'))
    expect(seen.clears).toBe(0)
  })

  test('a word it does not know changes nothing', async ($, on) => {
    const { seen } = engine(on)
    await $.session.start(START)
    for (const args of ['lava', 'snow lava', 'sound', 'toString', 'snow off']) {
      expect((await $.command.run(run(args))).text).toContain("doesn't know")
    }
    expect(seen.themes.length).toBe(0)
  })
})

describe('every scene', () => {
  for (const [name, title] of [
    ['snow', 'Snow'],
    ['rain', 'Rain'],
    ['space', 'Space'],
    ['ocean', 'Ocean'],
    ['aurora', 'Northern lights'],
  ] as const) {
    test(`${name} sets its look and draws its own animation`, async ($, on) => {
      const { seen } = engine(on)
      await $.session.start(START)
      expect((await $.command.run(run(`${name} sound on`))).text).toContain(`${title}, light, sound on`)
      expect(seen.themes[0]?.backdrop?.scene).toBe(name)
      expect(seen.themes[0]?.sound).toBeDefined()

      const ui = await $.ui.mount({ ...BACKDROP, props: { ...BACKDROP.props, scene: name } })
      const shader = (await ui.find({ type: 'Shader' })) as unknown as { props: { module: string } }
      expect(shader.props.module).toContain(`${name}.ts`)
      expect(await ui.find({ type: 'Svg' })).toBeDefined()
      await ui.unmount()
    })
  }

  test('northern lights is another name for aurora', async ($, on) => {
    engine(on)
    await $.session.start(START)
    for (const args of ['northern lights', 'Northern-Lights heavy', 'northernlight']) {
      expect((await $.command.run(run(args))).text).toContain('Northern lights')
    }
  })
})

test("another mod's backdrop is left alone", async ($, on) => {
  engine(on)
  on('ui.render', (_$, e) => {
    const { Text } = _$.ui.resolve(e)

    return <Text>engine</Text>
  })
  const ui = await $.ui.mount({ ...BACKDROP, props: { ...BACKDROP.props, plugin: 'other' } })
  expect(await ui.find({ type: 'Shader' })).toBe(undefined)
  await ui.unmount()
})

describe('saved choices', () => {
  test('come back in the next session', async ($, on) => {
    const { seen } = engine(on, { look: { scene: 'snow', level: 'blizzard', sound: true } })
    await $.session.start(START)
    expect(seen.themes[0]?.backdrop?.scene).toBe('snow')
    expect(seen.themes[0]?.sound).toBeDefined()
    expect(seen.toasts).toBe(0)
    expect((await $.command.run(run(''))).text).toContain('Snow, blizzard, sound on')
  })

  test('that make no sense are read as off', async ($, on) => {
    const { seen } = engine(on, { look: { scene: 'lava', level: 7, sound: 'yes' } })
    await $.session.start(START)
    expect(seen.themes.length).toBe(0)
    expect((await $.command.run(run(''))).text).toContain('ClimateCode is off')
  })
})

test('the scene follows the work', async ($, on) => {
  const { clock } = engine(on)
  await $.session.start(START)
  await $.command.run(run('snow blizzard'))
  const ui = await $.ui.mount(BACKDROP)
  const values = async () => {
    const found = await ui.find({ type: 'Shader' })

    return (found as unknown as { props: { values: Record<string, number> } }).props.values
  }
  expect(await values()).toEqual({ level: 1, busy: 0, good: 0, bad: 0 })

  await $.turn.start({ text: 'hi', turnId: 't1' })
  expect((await values()).busy).toBe(0.35)
  const used = { tool_name: 'Bash', tool_input: {}, tool_response: {}, tool_use_id: 'u1' }
  await $.classic.PostToolUse(used)
  await clock.settle()
  expect((await values()).busy).toBeGreaterThan(0.4)

  // A subagent's turns and calls don't count.
  const before = await values()
  await $.turn.start({ text: 'sub', turnId: 's1', agentId: 'a1' })
  await $.classic.PostToolUse({ ...used, agent_id: 'a1' })
  await $.turn.complete({ ...end('error', 's1'), agentId: 'a1' })
  await clock.settle()
  expect(await values()).toEqual(before)

  await $.turn.complete(end('answer'))
  expect(await values()).toEqual({ level: 1, busy: 0, good: 1, bad: 0 })
  await clock.advance(6000)
  expect(await values()).toEqual({ level: 1, busy: 0, good: 0, bad: 0 })

  await $.turn.start({ text: 'again', turnId: 't2' })
  await $.turn.complete(end('error', 't2'))
  expect((await values()).bad).toBe(1)

  // A new turn starts before the red has gone: the old timer must not end it.
  await $.turn.start({ text: 'more', turnId: 't3' })
  await clock.advance(6000)
  expect((await values()).busy).toBe(0.35)

  await $.turn.complete(end('aborted', 't3'))
  expect(await values()).toEqual({ level: 1, busy: 0, good: 0, bad: 0 })
  await ui.unmount()
})
