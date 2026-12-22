# Kabza Kar

A 3D open-world territory game for mobile browsers. Walk free land to make it yours, gather, build with pieces or one-metre blocks, shape the ground, talk to your neighbours and hold your land.

- What is new, limits and tests: [docs/STAGE3.md](docs/STAGE3.md)
- Land and building rules: [docs/STAGE2.md](docs/STAGE2.md)
- Source and licence of every asset: [docs/CREDITS.md](docs/CREDITS.md)

```
npm test     # rules and world
npm start    # http://localhost:8080
```

| Folder | Contents |
|---|---|
| `src/core` | Rules, world, bots, saving. No graphics, so it can also run on a server |
| `src/render` | Land, plants, water, sky, buildings, people, effects |
| `src/app` | Controls, camera, menus, settings |
| `tools` | Asset pipeline, screenshots, phone QA suite |
