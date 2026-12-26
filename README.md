# Prontera Party web client

The browser client of [Prontera Party](https://prontera.party/), a Ragnarok Online private server. It is a fork of
[roBrowserLegacy](https://github.com/MrAntares/roBrowserLegacy) and runs at [play.prontera.party](https://play.prontera.party/).

> **Work in progress.** It is playable, but not finished: expect bugs and changes without notice.

*Em português: este é o código do cliente web do Prontera Party. Ainda está em desenvolvimento.*

## What is here

| Folder | Contents |
|---|---|
| `robrowser/` | roBrowserLegacy with our changes: the same client that runs on our site |
| `web/` | A plain first page (choice of world and language) you can adapt. Our own page has our addresses and artwork, so it is not here |

The history starts with roBrowserLegacy at commit [`76c0977`](https://github.com/MrAntares/roBrowserLegacy/commit/76c09775acab5986a1de8bf0719d57cd54236e22),
unmodified, so `git diff acbcb7e -- robrowser` shows everything we changed.

## What we changed in the client

**Useful to any server**

- Phones held sideways: touch controls that do not overlap, clear of the camera cutout (`src/UI/MobileLayout.js`).
- Windows drawn smaller when they do not fit the screen (`src/UI/FitToScreen.js`, `src/UI/ClampToViewport.js`).
- Interface texts in Portuguese and Spanish, by the language of the page (`src/Utils/PageLanguage.js`).
- Login background without stretching, and buttons without magenta edges.

**Made for our server**

- `src/Core/PlayIndex.js` and a branch in `src/Core/FileManager.js`: game files found through an index of hashes, in the format of our file server.
  They only act when `remoteClient` has our `play/@…` format, whose world names (`legacy`, `renewal`) are fixed. With a normal remote client they do nothing.
- A few lines in `PageLanguage.js` translate messages our Portuguese and Spanish tables still had in English.

## Run it with your server

You need Node 22 or newer, your own game files served by a [remote client](https://github.com/MrAntares/roBrowserLegacy#remote-client),
and a WebSocket proxy in front of rAthena (`robrowser/wsproxy.js` is a simple one).

```sh
cp web/config.example.js web/config.js     # then set your name, addresses, worlds and languages
cd robrowser
npm ci --ignore-scripts
node applications/tools/builder-web.mjs -O -T --m
cd ..
node web/build.mjs                         # writes www/, ready for any web server
```

Tests: `node --test web/boot.test.mjs`, and `npx vitest run` inside `robrowser/`.

Problems that also happen in the original roBrowserLegacy are better reported [there](https://github.com/MrAntares/roBrowserLegacy/issues).

## License and credits

The code is under the [GNU GPL v3](LICENSE), like roBrowserLegacy. If you publish a site or an app made from it, your players must be able to get
the source code of your version, with your changes.

roBrowser was created by Vincent Thibault and is continued as roBrowserLegacy by [MrAntares and its contributors](https://github.com/MrAntares/roBrowserLegacy/graphs/contributors).
Their copyright and author notices are kept in the files.

**Not covered by this license, and not included:**

- The Prontera Party name, logo and artwork. Please do not use them for your server or present your site as ours.
- Ragnarok Online and its game files, which belong to Gravity. This project is not affiliated with Gravity and does not distribute them.
