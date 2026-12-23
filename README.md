# Kabza Kar

A 3D open-world territory game for mobile browsers. Walk free land to make it yours, gather, build with pieces or one-metre blocks, shape the ground, talk to your neighbours and hold your land.

- What is new, limits and tests: [docs/STAGE7.md](docs/STAGE7.md). Plan: [PLAN.md](PLAN.md)
- Stage 6: [docs/STAGE6.md](docs/STAGE6.md)
- Stage 5: [docs/STAGE5.md](docs/STAGE5.md)
- Stage 4: [docs/STAGE4.md](docs/STAGE4.md)
- Stage 3: [docs/STAGE3.md](docs/STAGE3.md)
- Playing online with friends, and putting the game on a free server: [docs/ONLINE.md](docs/ONLINE.md)
- Land and building rules: [docs/STAGE2.md](docs/STAGE2.md)
- Source and licence of every asset: [docs/CREDITS.md](docs/CREDITS.md), and [ASSETS_CREDITS.md](ASSETS_CREDITS.md) for the HD heroes

```
npm test     # rules and world
npm start    # http://localhost:8080, solo only
npm install && npm run online   # with online rooms, on this computer
```

| Folder | Contents |
|---|---|
| `src/core` | Rules, world, bots, saving. No graphics, so it can also run on a server |
| `src/render` | Land, plants, water, sky, buildings, people, effects |
| `server` | The online room server (Cloudflare Worker and Durable Object) |
| `src/app` | Controls, camera, menus, settings |
| `tools` | Asset pipeline, screenshots, phone QA suite |
