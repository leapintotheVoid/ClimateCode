export type SceneName = 'snow' | 'rain' | 'space' | 'ocean' | 'aurora'

export type Level = 'light' | 'heavy' | 'blizzard'

/** What the person chose. `scene` is null while ClimateCode is off. */
export type Look = { scene: SceneName | null; level: Level; sound: boolean }

/** What Claude is doing. `energy` runs from 0 (calm) to 1 (very busy). */
export type Mood = {
  phase: 'calm' | 'working' | 'done' | 'error'
  energy: number
}

declare module 'claude-code' {
  interface PluginState {
    climatecode: { look: Shaped<Look>; mood: Shaped<Mood> }
  }
}
