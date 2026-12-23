# ClimateCode

Animated scenes behind your chat in the Claude Code desktop app. Pick one, and it gets busier while Claude works, turns soft green when Claude finishes, turns soft red if the turn ends in an error, then goes calm again.

**Unofficial.** ClimateCode is a fan-made mod. It isn't made, endorsed or supported by Anthropic. It also has nothing to do with Code Climate or with climate research.

## Scenes

| Type this | You get |
|---|---|
| `/scene snow` | Snow over dark pine hills under a pale moon |
| `/scene rain` | A rainy city at night, with lit windows and a wet street |
| `/scene space` | Drifting stars, violet gas clouds and a ringed planet |
| `/scene ocean` | Great curling waves in the style of old Japanese woodblock prints |
| `/scene aurora` | Northern lights over mountains and a still lake (`/scene northern lights` works too) |

Every scene comes with matching dark colors for the app.

## More commands

| Type this | What it does |
|---|---|
| `/scene light`, `/scene heavy`, `/scene blizzard` | Sets how intense the scene is. Works on every scene. |
| `/scene sound on`, `/scene sound off` | Turns the scene's ambient sound on or off. It starts off. |
| `/scene off` | Goes back to the normal look |
| `/scene` | Shows your current settings |

You can combine words, as in `/scene ocean heavy`. Your choices are remembered.

To hear the sound, type `/scene sound on` and then press the speaker in the session's title bar.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install climatecode --marketplace leapintotheVoid/climatecode
```

From a shell:

```
claude plugin install climatecode --marketplace leapintotheVoid/climatecode
```

In the desktop app: click **+** next to the prompt box, then **Plugins**, then **Add marketplace** with `leapintotheVoid/climatecode`, then **Add plugin**.

Then start a new session in the desktop app and type `/scene snow`.

To remove it: `claude plugin uninstall climatecode@climatecode`

## Good to know

- **Desktop app only.** The terminal and code editors don't draw scenes.
- **The install warning.** Claude Code warns that the mod "may approve or rewrite every tool call". It shows that for mods like this one because it can't check what their code does. ClimateCode never approves, blocks or changes anything Claude does. It only notices when a tool call has finished, to make the scene busier. The code is in [`hooks/register.tsx`](hooks/register.tsx).
- **Private.** It sends nothing anywhere and saves only your scene choices.
- **If a scene looks simpler or stops reacting,** the app has switched to a backup drawing. That happens when the graphics card can't keep up, or when your system is set to reduce motion.

## License

[MIT](LICENSE), except `hooks/make-colors.js` and `hooks/make-colors.d.ts`. Those two files are a helper that comes with Claude Code for mods to copy, and they belong to Anthropic.

All the scenes, colors and sounds were made for this project.
