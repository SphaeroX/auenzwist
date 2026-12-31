# Auenzwist

**Raise a castle, feed your people, take the river.** A medieval castle-building strategy game in 3D that runs in the browser.

### [▶ Play the demo in your browser](https://sphaerox.github.io/auenzwist/)

Free, no account, nothing to install. Made for a computer with mouse and keyboard; the game is in German.

[![Teaser: scenes from the game](docs/media/teaser.webp)](docs/media/teaser.mp4?raw=true)

_Every scene is recorded in the running game. Click the picture to download the video in full HD with sound (10 MB)._

Two noble houses share one river valley. You start with a castle, a handful of people and the woods around you. Build up a settlement, keep it fed and content, and be ready when the other side declares its feud.

## What you can do today

- **Build a living settlement.** Woodcutters, quarries, fishers and gardens feed a town whose people carry every good on foot, so roads and short distances matter.
- **Care for your people.** Food, housing, wells and feasts decide their mood, and their mood decides how your town grows.
- **Trade and refine.** Production chains, a market with moving prices, and rafts on the river.
- **Fight with a plan.** Every troop has its counter, and formations and high ground turn battles.
- **Fortify and besiege.** Palisades, stone walls, gates and towers on one side; ladders, rams, catapults, fire and beehives on the other.
- **Meet an opponent who plays by your rules.** The computer gets no free goods and sees only what you could see. It has three levels of difficulty.
- **Choose your house and your rival.** Garbenau trades, Sturmhut trains more knights, Binsenfurt raids with archers, Quendelstein builds more towers. Your own house gives no advantage, only its name, arms and colours.
- **Answer the feud letter.** Before the first feud there is a short peace. Accept the feud, or give up your pastures for more time to prepare.
- **Win in one of two ways.** Storm the rival castle, or hold the rights to all three markets for ten minutes in total. The computer fights for them too.
- **Stop whenever you like.** The match saves itself in your browser, and you can keep any match as a file.
- **Never play the same valley twice.** Every map grows from a seed that you can share, on a small or a large map.

## Status

Auenzwist (a working title) is in active development. A complete match against the computer is playable in the [demo](https://sphaerox.github.io/auenzwist/), which always shows the latest tested version. The game is currently in **German only**.

Still to come: research, seasons, rumours, floods, online matches for up to four players and a conquest map. The [roadmap](Roadmap/README.md) (in German) shows where things stand.

It is and stays free: no purchases, no ads, no account.

## Run it yourself

You need a computer with a current browser, [Node.js](https://nodejs.org) 24 and [Rust](https://rustup.rs). The right Rust version is picked up from `rust-toolchain.toml`.

```bash
git clone https://github.com/SphaeroX/auenzwist.git
cd auenzwist
npm ci
npm run dev
```

The game then opens in your browser. It uses WebGPU where that is the better choice and WebGL 2 everywhere else.

Add `?seed=7` to the address to play a certain valley, or `?steward=1` to watch what the computer plans to build and why.

## How it is made

| Part       | Built with                                                    |
| ---------- | ------------------------------------------------------------- |
| Simulation | Rust, compiled to WebAssembly, running in a web worker        |
| Graphics   | [Babylon.js](https://www.babylonjs.com) on WebGPU or WebGL 2  |
| Interface  | TypeScript and Vite                                           |
| Tests      | cargo test, Vitest and Playwright (Chromium, Firefox, WebKit) |

The simulation uses whole numbers only and is deterministic: the same seed and the same commands lead to the same match in every browser. Saved files are checked by playing the match again, and online play will build on the same idea.

```bash
npm test             # TypeScript tests
npm run test:sim     # Rust tests
npm run test:e2e     # browser tests, after `npx playwright install`
npm run lint && npm run lint:sim
```

The documentation in [`docs/`](docs) is in German. Good places to start are [architecture](docs/architecture.md) and [testing](docs/testing.md).

## Licence

No licence has been chosen yet, so all rights are reserved for now. Licences of the third-party parts are in [`public/licenses`](public/licenses).
