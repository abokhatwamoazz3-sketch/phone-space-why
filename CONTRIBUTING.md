# Contributing to Phone Space Why

Thanks for helping. The goal: **show people what fills their phone and let them clear it with confidence**, never deleting or choosing for them.

## Rules

1. Nothing is ever deleted without the person picking it and the phone confirming it.
2. Nothing is pre-selected. Suggestions are a button the person presses.
3. Favourites are never suggested.
4. `src/engine/` stays pure: no Expo, React Native or network calls. A test enforces this. Only `src/library/media.ts` talks to the photo library.

## Good places to start

See [docs/GOOD_FIRST_ISSUES.md](docs/GOOD_FIRST_ISSUES.md). Improving the size estimates with real measurements is very welcome: add a test with the real file size and the phone it came from.

## Running things

```bash
npm install
npm test
npm run typecheck
npm start
```

Keep each pull request to one change and describe which photos or videos it handles better.
