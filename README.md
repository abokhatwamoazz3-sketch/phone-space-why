# Phone Space Why

See what's filling your phone, and pick what to delete. For Android and iPhone.

- **Finds the usual space hogs:** big videos, look-alike photos (bursts and saved-twice copies), screenshots older than a month, screen recordings, and photos and videos that WhatsApp and Telegram save automatically.
- **Biggest first, in plain sizes:** "About 870 MB you could free, plus 3.2 GB in 3 big videos to look at."
- **You pick, always.** Nothing is selected for you. "Select the suggested" is a button you press. Big videos are shown, never suggested. Favourites are never suggested.
- **Your phone asks before anything is deleted.** On iPhone, deleted items stay in Recently Deleted for 30 days.
- **Nothing leaves your phone.** The app reads only facts like size, date and file name. No account, no tracking, no server.

> Status: version 0.1. The sorting logic is covered by automated tests, and the app builds for Android and iOS. It has not had many runs on real phones yet. If it suggests something it shouldn't, please [tell us](../../issues/new/choose).

## Try it on your phone

1. Install **Expo Go** from Google Play or the App Store.
2. On a computer with [Node.js](https://nodejs.org) 22.18 or newer:
   ```bash
   git clone https://github.com/abokhatwamoazz3-sketch/phone-space-why.git
   cd phone-space-why
   npm install
   npm start
   ```
3. Scan the QR code: with the Expo Go app on Android, or with the Camera app on iPhone. Phone and computer must be on the same Wi-Fi.
4. Tap **Scan my photos** and allow access.

`npm run web` opens a preview in a browser with sample photos, since a browser cannot read a photo library.

## Install it as a real app

```bash
npx eas-cli@latest login
npx eas-cli@latest build --profile preview --platform android   # an .apk you can install directly
npx eas-cli@latest build --profile production --platform ios     # needs an Apple Developer account
```

Google Play allows full photo-library access only for apps whose main job needs it, and asks for a short declaration when you publish. A storage cleaner is that kind of app, but expect the question.

## How it works

```
App.tsx                  app entry
src/engine/scan.ts       sorts photos and videos into groups, biggest first
src/engine/estimate.ts   estimates file sizes and formats them
src/library/media.ts     the only file that reads or deletes from the photo library
src/library/demo.ts      a made-up library for the web preview
src/ui/                  screens, grid, button and design tokens
tests/                   the tests
```

Phones do not tell apps how big each photo file is, so sizes are **estimates** from the pixels, the video length and the file type (for example about 2.7 MB for a 12-megapixel HEIC photo, about 100 MB for a minute of 1080p video). They are rounded and always shown as "about".

| Group | What's in it | Suggested |
|---|---|---|
| Big videos | Videos over about 150 MB or 3 minutes | None: you decide |
| Look-alike photos | Same size, taken within 2 seconds, or the same name saved twice ("IMG_1 (1).jpg") | All but the first of each set |
| Old screenshots | Screenshots older than 30 days | All |
| Screen recordings | Screen recordings | All |
| Saved from chat apps | WhatsApp and Telegram file names | All |

Favourites are never suggested, whatever the group.

## Run the tests

```bash
npm test          # the sorting logic, with made-up libraries up to 50,000 items
npm run typecheck
npm run bundle    # build the Android and iOS JavaScript bundles
```

## Limits

- Look-alike photos are found from size, time and name, not by comparing the pictures. Always look before you delete.
- Sizes are estimates. The space your phone reports as freed will differ.
- On Android, screenshots are recognised by file name.
- If you allow access to some photos only, the scan covers just those.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT. See [LICENSE](LICENSE).
