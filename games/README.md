# Games

Every folder here with a `game.json` shows up in the arcade (`apps/arcade`).

    pnpm new-game space-rocks     # makes games/space-rocks with a page you can start editing
    pnpm arcade                   # build everything and play it at http://localhost:8787
    pnpm arcade:publish           # build everything and put it live

Publishing uses the Cloudflare CLI, `cf`, with its settings in `apps/arcade/cloudflare.config.ts`. Run `pnpm --filter @ericclemmons/arcade exec cf auth login` first if you are signed out.

There are three kinds of game:

- **Hosted here.** The folder has a `package.json` whose `build` script leaves a static site in `dist/`, with an `index.html` at the top. Use any tools you like. Load files with relative paths (`assets/x.png`, not `/assets/x.png`), because the game is served from `/<folder>/`.
- **Hosted here, with a server.** Add a `cloudflare.config.ts`. The game is then its own Worker, on the route `arcade.ericclemmons.com/<folder>/*`, and gets published with the rest. Copy `quarter-turn`, which keeps each room in a Durable Object.
- **Hosted somewhere else.** Give `game.json` a `url` and skip the rest.

## game.json

| Field | |
|---|---|
| `title`, `line` | Name, and one sentence about it. Also used for link previews |
| `added` | `YYYY-MM-DD`. Newest comes first |
| `poster` | A tall picture, about 900 px wide |
| `clip` | Optional: a short silent looping mp4 shown instead of the poster |
| `background`, `ink`, `button`, `buttonInk` | Optional colors for its screen in the arcade |
| `url` | Optional: play it at this address instead of hosting it here |
| `hidden` | Optional: `true` keeps it out of the list. It still gets its own address |
