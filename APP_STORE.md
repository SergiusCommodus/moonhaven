# Getting Moonhaven into the App Store

Moonhaven is already a home-screen web app. The App Store needs one more wrapper step that only you can do (it needs your Apple account).

## What is ready
1. The app icon is drawn in code. The files are in `public/icons` (512, 192, 180 and a "maskable" one).
2. `public/manifest.webmanifest` gives it its name, colors and portrait mode.
3. `public/sw.js` lets it open without internet after the first visit.
4. `public/privacy.html` is the privacy page. Apple asks for its link.
5. In the game, Settings has Sound, Music, Buzz, How to play, and About & privacy.
6. The game collects no data. On Apple's privacy form, answer "Data Not Collected".

## Try it on your iPhone today
1. Open https://sergiuscommodus.github.io/moonhaven/ in Safari.
2. Tap Share, then **Add to Home Screen**.
3. It opens full screen, with its own icon.

## The App Store wrapper (Capacitor). Needs your OK and a Mac with Xcode.
1. Join the Apple Developer Program. It costs $99 a year, so it is not approved yet.
2. In D:\Moonhaven run:

```
npm install @capacitor/core @capacitor/cli @capacitor/ios
npx cap init Moonhaven com.sergiuscommodus.moonhaven --web-dir dist
```

3. In `vite.config.ts`, use base `'./'` for the app build. (GitHub Pages keeps `/moonhaven/`.)
4. Run:

```
npm run build
npx cap add ios
npx cap open ios
```

5. In Xcode, pick your team, set the icon from `public/icons/icon-512.png`, then choose Product > Archive.

## Store listing text (ready to paste)
Name:
```
Moonhaven: Cozy Moon Colony
```
Subtitle:
```
Grow, build and relax in space
```
Description:
```
Build a cozy little colony on the Moon. Grow space potatoes and strawberries under glass, cook pies in a retro diner, fill sweet orders from folks back on Earth, and fly supply rockets home.

Nothing dies, nothing breaks, and nothing is ever lost. Play for a few calm minutes, twice a day.

• Hand-drawn retro 1950s space art
• Gentle music and soft sounds
• No ads, no account, no tracking
• Works offline
```
