# Decisions

Small choices made during the overnight build, so you can change them later.
All game numbers live in one file: `src/config/balance.ts`. Crew names and lines: `src/config/crew.ts`. Stamps: `src/config/stamps.ts`.

## Tech
- **PixiJS 8** draws the Moon base. It is a fast 2D drawing library that uses the phone's graphics chip, so it stays smooth on an iPhone.
- **Vite + TypeScript** builds the site. **Vitest** runs the logic tests (`npm test`).
- Buttons, panels and text are plain web page elements on top of the drawing. They are easier to read, tap and lay out on a phone.
- The game rules (`src/core`) have no drawing code in them. That keeps them testable and lets an iPhone app or a server reuse them later.
- The game makes no outside requests at all. (Titles now use the system font, bold, like the Astro app; the Righteous font is still bundled for postcards and in-world signs.)
- GitHub Pages is published by a GitHub Action on every push to `main`. The Action runs the tests first.

## Plugging in later
- **Astro Radar**: write a feed in `src/services/launches/` that follows the `LaunchFeed` shape, then change the one `feed` line in `src/services/launches/index.ts`. Each launch needs an id, a rocket name and a liftoff time. The same launch never counts twice.
- **Astro Social (Supabase)**: `src/services/social/index.ts` has the shape ready (`publish` your colony snapshot, list `friends`). It does nothing yet. No database was touched.
- **iPhone app**: browser-only bits sit in `src/platform` (storage and sharing). Swap those two files for native versions.

## Game design
- **One money**: Moon Credits. Plus **parts**, which only rockets bring, for upgrades. No real-money purchases.
- **Seeds are free.** Planting never costs anything, so a player can never get stuck.
- **First potatoes take 1 minute**, every later batch takes 30 minutes. The first rocket takes 45 seconds, later ones 20 minutes. So a brand-new player harvests and sees a rocket land in their first session.
- **Away earnings cap**: Solar Farms fill a battery that holds 12 hours of earnings. Twice-a-day visits fill it each time. Once full it just stops filling; nothing is taken away. Ripe crops, landed rockets and supply pods wait forever.
- **Crew mood is one number** (0 to 100). Each job uses a little: planting (Dot), building and upgrades (Gus), launches (Vera). It comes back on its own, faster with a better Habitat. Cheery (70+) = 15% faster. Sleepy (under 30) = 20% slower. Nothing worse ever happens.
- **Cheering up crew**: say hi once an hour (+6), share a snack from the pantry (+15), or serve a Galley meal (+30 to everyone).
- **Speed is set when a job starts.** A cheery botanist's crops stay fast even if she gets sleepy later. Simpler to understand.
- **Crops** go to the pantry. Sell them to Earth for credits, feed them to crew, or cook them in the Galley.
- **Rockets**: free to order, one at a time. Ordering launches right away and it always arrives. Liftoff is a bonus on top: time in the green band cuts up to 50% off the trip. If you close the game mid-Liftoff, the rocket still arrives on normal time.
- **Liftoff difficulty**: first 3 tries have a wide, slow-moving green band. After that it is narrower and drifts more. There is no fail state.
- **Real launch bonus**: double cargo applies if the rocket launched or lands while the 24-hour bonus is on. A free supply pod (100 credits, 5 parts) lands 25 seconds after the event.
- **Building**: tap Build, pick a module, tap a glowing tile. Buildings cannot be moved yet. Max: 1 Habitat, 3 Greenhouses, 4 Solar Farms, 1 Galley.
- **Upgrades** go to level 5 and take from 2 minutes to 2 hours (shorter with a cheery engineer). Greenhouse level 2 unlocks Starlight Pumpkins (12 hours).
- **Welcome back card** shows after 5+ minutes away. "Collect everything" collects solar, harvests ripe crops, unloads the rocket and pods.
- **Tapping things**: a ripe Greenhouse harvests, then opens its panel to replant. A Solar Farm with a coin bubble collects. The pad unloads rockets and pods. Crew open the crew panel.

## Look and sound
- Flat, slightly top-down travel poster style. Everything is drawn from shapes in code. Stamp icons in the Collection Book use the phone's own emoji.
- Sounds are short, soft tones made in code. On by default; the mute choice is remembered on that device. No background music (kept it calm and battery friendly).
- Reduced motion (from the phone or computer setting) turns off twinkling, walking, bobbing, bouncing arrows and the Earth rise.

## Test helpers
- Hidden test panel: tap Earth 5 times quickly, or add `?test` to the link. It can fire a real launch, skip time ahead, add credits, or start a new colony.
- Skipping time is saved in the browser so it survives a reload. "New colony" resets it.

## Polish pass (December 2026)
- **Colony levels**: everything earns a little XP. Each level gives 40+ credits and parts, and unlocks something new. Lettuce comes at level 2, Strawberries at 4, Pumpkins at 6, and the Galley at 3. Nothing is ever taken away.
- **Earth Orders**: there are 3 orders at a time, and they never expire. Swapping one is free; a new one arrives in 6 minutes. Orders pay about 1.6x the selling price, often with parts. The first order is always 2 potatoes.
- **Mail from Earth**: the first letter comes after 2 minutes, then one every 6 hours. Each has a kind note and a small gift.
- **Music** is on by default and can be switched off. It is a slow 4-chord loop with twinkles, made in code. It pauses when the app is hidden.
- **Buzz**: tiny vibrations on Android phones; it can be turned off. iPhones ignore web vibration.
- **No background blur** behind popups (it is slow on phones).
- **Privacy**: no accounts, no tracking. Everything stays on the device.

## Visual upgrade: what cozy builders taught us (December 2026)
1. **One low, warm sun and long soft shadows** (Islanders, Townscaper). A single light at a low angle gives every shape a bright side, a shadow side and a long shadow. That reads as "real" more than any amount of texture. Moonhaven uses one low golden sun with soft shadow maps and a cool purple fill from the sky.
2. **A small, readable palette with warm against cool** (Townscaper, Islanders). Few colors, high harmony. Warm light (gold, cream, window glow) against cool shadow (night blue, purple). Our brand colors stay the paint: purple, gold, teal, rose on cream and chrome.
3. **A fixed, friendly camera angle with a little freedom** (Fallout Shelter, Islanders). The camera looks down at a comfortable slant, can zoom and drift a little, but never gets lost. Moonhaven allows pinch zoom, drag pan and a small turn, then gently keeps the base in view.
4. **Constant tiny motion, never busy** (Townscaper, Planet Crafter). Things breathe: lights pulse, panels turn to the sun, steam puffs, people stroll, stars twinkle. Each motion is slow and small, so the whole scene feels alive but calm.
5. **Light tells the story at night** (Planet Crafter, Fallout Shelter). Glowing windows, beacons and grow lights make the base feel lived in and warm against a big dark sky. Moonhaven has a slow day and night cycle where night is the cozy time, not the scary time: windows glow, bloom softens the lights, Earth's cities sparkle.

## Visual upgrade: choices
- **Three.js 0.187.0** (pinned exactly) draws the 3D world. The screens (panels, buttons, text) are unchanged web elements on top.
- **Little-planet ground**: the Moon ground curves away beyond the base. This lets the camera look down at the base and still show the horizon, Earth and the sky on a phone.
- **Real Earth pictures from NASA** (public domain): Blue Marble for the day side and City Lights for the night side. Clouds are painted in code. Nothing else comes from outside. See CREDITS.md.
- **Classic 2D stays** as a backup for weak or old devices. It is chosen automatically when WebGL 2 is missing.
- **The sky is tipped toward the camera.** Looking down at the base hides most of a real sky, so the stars, Earth and planets are rotated about 24 degrees down to fill the space above the curved horizon. The sunlight on the base still comes from the true sun direction. Earth and planets are placed per screen shape (phone tall, laptop wide) so they are always in view.
- **Earth always shows its friendly side.** Its light is leaned toward the camera, so you mostly see blue oceans and clouds with a sliver of glowing city lights, never a dark disc.
- **Night is cozy, not dark.** A soft blue "earthshine" light keeps the base readable at night, while windows, lamps and beacons glow.
- **Bubbles stay calm.** Tap bubbles are drawn just under the glow threshold so they never blur into bright blobs.
- **Rocket launches are a show you can watch, not a chore.** The trip home plays by itself after unloading: countdown, venting, ignition, liftoff, booster drop, and the camera gently follows, then settles back.
- **The loading screen waits for the first real picture**, so the game never opens on a blank black screen.
- **Auto quality only steps down after two slow 5-second stretches**, ignoring the first 8 seconds and one-off hitches, so a phone does not drop to Low just because it was busy at start.

## Long-play run (December 2026)
- **Costs follow one formula.** next cost = base x rate ^ owned. The brief said start at 1.07; the 7 day simulation showed buildings at 1.07 were nearly free, so Solar uses 2.3 and Greenhouse 2.4. Habitat and Galley keep 1.07 (only one of each).
- **Levels go to 9, in three tiers** (1-3, 4-6, 7-9). Upgrade cost = 80 x 1.75 ^ (level - 1) credits per tile of width, never longer than 4 hours.
- **Milestones count levels, not buildings.** The base has only 24 tiles, so "10, 25 and 50 of a kind" counts total levels of that kind (a 2-wide level 3 counts 6). Solar can reach 50, Greenhouse 25, so each leads at a different time.
- **Mood only helps.** 50 mood or less = normal speed, 100 mood = 10% faster. The old "sleepy is 20% slower" rule is gone, and its test now checks the new rule.
- **Idle cap is 10 hours** (was 12), as the research suggested.
- **Steady clock.** While the game is open, time comes from a monotonic timer, so changing the phone clock mid-game does nothing. Coming back from the background re-reads the wall clock like a fresh start. A clock set backwards never takes anything; a huge gap counts as at most 30 days. A trusted server time can be plugged in with setTrustedTime.
- **First potatoes grow in 20 seconds** (was 60), so the first harvest fits inside the first minute.
- **New Crater opens at colony level 15.** The simulation reaches level 11 on day 7, so New Crater lands in week two.
- **Analytics is a local stub** (src/services/analytics.ts): typed events, the last 200 kept on the device, logged to the console only while developing. Swap setSink for a real service later.
- **Rocket Window = a new `loading` rocket state.** Unloading no longer sends the rocket straight home; it waits on the pad with cargo slots for 45 minutes or until you tap Launch now. You cannot order the next rocket while one is loading, but Launch now is always one tap. Slots pay when the rocket leaves (1.5x selling price plus 1 part each), so a partial load always pays.
- **Grand Shipment weeks start Monday 00:00 UTC** and stay open 6 days. Each crate pays when shipped, so missing the end loses nothing already shipped. It starts at colony level 3 so new players are not overwhelmed.
- **Collector stamps every 5 orders** on any board (12 in the series), plus 8 rare Grand Shipment stamps with a gold edge.
- **Merging is free and instant** and needs the same kind and the same level, side by side in one row. Crops keep growing and crew move over. The wide module stretches in 3D rather than using new models, to keep the scene light.
- **Moving is free**, any time a module is not under construction. A wide module needs all its tiles free.
- **Crew arrive with colony levels** (3 founders, then one every 2 levels up to 10). Auto assign puts skill matches first, then helps where output matters most (solar, greenhouse, galley, habitat).
- **Needs only appear while the game is open**, never in the first 4 minutes of a new colony, at most 2 at a time, about every 8 minutes of play. Tapping the bubble or the crew member fixes it.
- **Mishaps follow the needs pattern.** They start only from the open game's one-second tick (never from advance()), only from the second session on (coming back after 30+ minutes away also counts as a new session), at least 3 minutes into a session, about every 14 minutes of play, one at a time.
- **Ignoring a mishap is fine.** Each sorts itself out after 6 to 12 minutes (even while the game is closed) and still gives cheer, just less (4 instead of 8). Only dusty panels touch output: that one Solar Farm runs at 85% until swept. Nothing else slows down.
- **Rover finds are fixed when the rover leaves** and shown on the send screen, so a trip is never a gamble. Each route has its own keepsakes; the first one you do not own yet is the find.
- **One hub for the long game.** A "Moon Life" sheet (target button in the top bar) holds Goals, Rover, Gifts, Event and Friends as tabs, so the bottom bar keeps its five everyday buttons.
- **Daily goals count from when they are handed out** (a stat snapshot), so progress before midnight never counts twice. Rewards are fixed by slot: credits, parts, then a keepsake (or credits once all keepsakes are owned).
- **The Moon Man peeks in about every 22 minutes of play** (first after 6 minutes), only while the game is open. His gift cycles credits, parts, keepsake and is printed on him before you tap.
- **Events run on the player's local dates** and count only what happens after the colony first sees the event. Missing an event loses nothing; it just ends.
- **New Crater keeps the whole crew** (they are the heart of the game), stamps, keepsakes, packages and goals. Buildings, money, level and pantry start fresh. It waits if the rover is out, so no finds are lost. The last 10 old colonies are kept as snapshots.
- **No free text between players.** Postcards are preset ids checked by the database; visits are read-only with a once-a-day wave. Nothing to moderate.
- **Points are set on the server.** The client only says what happened (`record_action(kind, time)`); the function picks the points, rejects odd times and too-fast actions, and caps 600 points an hour.
- **Friends are sample data for now**, clearly labelled in the tab. The two service exports at the bottom of `src/services/social.ts` are the only lines to change when Supabase is ready.
- **The colony is named on the loading screen**, so the wait for 3D becomes the first choice. Returning players skip it; older saves keep the name "Moonhaven".
- **Swipe to harvest is a strip under each ripe greenhouse** rather than a swipe on the 3D view, because dragging the view already moves the camera. A tap on the strip also harvests.
- **First order before first build.** The first minute is plant, harvest, deliver; building the Solar Farm is the fifth step and the "first unlock".

## Stretch: "Colony" cross-section camera (plan only, not built)
Not built this run; time went to M1 to M10. Plan:
1. A "Peek inside" button in each module panel (and a Colony view toggle in photo mode).
2. The camera eases to a low side view of that module (orbit rig target = module center, pitch about 8 degrees, distance about 2.2 tiles) over 0.6 seconds.
3. The module's outer shell gets a clipping plane (`material.clippingPlanes`, renderer.localClippingEnabled = true) that cuts it in half facing the camera, so the inside shows. Only that one module's materials get the plane, so the rest of the base is untouched and cheap.
4. Simple interiors per kind, built from the existing low-poly kit: Habitat bunks and a radio; Greenhouse planter rows with the real crops; Solar battery racks; Galley stove and a counter. Crew assigned there walk inside (reuse the walker code with a small local nav box).
5. Tap anywhere or the back button eases the camera back and removes the clip plane.
6. Phones: interiors only load on first peek (lazy import), and it falls back to the panel picture on Classic 2D.

## BRAND: Moonhaven as part of the Astro family (December 2, 2026)
Source: `brand/Astro_Brand_Kit.pdf` (copy of the kit, astro-app commit f5bf3ba). The kit is marked private and this repo is public, so the PDF stays on this computer only (`brand/*.pdf` is in .gitignore). Read only from GitHub `SergiusCommodus/astro-app`: `assets/astro-mark.svg`, `src/theme.ts`, `src/components/Icon.tsx`, `Logo.tsx`, `BrandTile.tsx`. Nothing in that repo was changed.

**What I used from the kit**
- **Colors (kit section 5, page 7 and 8).** All UI colors are now named tokens in one file, `src/ui/theme.ts`, put on the page as CSS variables (`--bg`, `--app`, `--panel`, `--surface`, `--surface2`, `--ink`, `--muted`, `--dim`, `--line`, `--line2`, `--accent`, `--violet`, `--violet-deep`, `--cyan`, `--free`, `--amber`, `--danger`, `--bubble`, each also as `-rgb` for see-through use). Nebula is the default. Every hard-coded color in the two CSS files was moved to the nearest token by role (a script did it, then I hand-fixed four). Old names like `--gold` and `--cream` stay only as aliases of tokens.
- **Themes (page 8, full role tables).** Aurora, Solar and Deep Space are unlockable looks for the panels and a soft sky tint over the 3D view. Looks only. They live on the new **Sky** page of the Collection Book (tap the level badge). Unlocks: Aurora at colony level 5, Solar at level 10, Deep Space at 25 stamps; founding a New Crater opens all of them. The pick is saved as `look` (old saves get Nebula) and carries over to a New Crater.
- **Logo (section 1).** The Astro mark is drawn from the same paths as `assets/astro-mark.svg` (clean copy in `brand/astro-mark.svg`, provenance metadata removed). It shows on the loading screen with "An Astro game" and at the bottom of Settings and About, always on a dark plate. Titles use the system font, bold, like the Astro app (the Righteous font is no longer used for UI titles; the retro postcards and the in-world signs keep it).
- **Icons (section 3).** No emoji anywhere: more than 100 were replaced (stamps, keepsakes, mishaps, skills, log lines, events, buttons, check marks and stars). `src/ui/icons.ts` holds one two-tone set on a 24 by 24 grid: a soft fill (20%) plus a 1.8 rounded outline in one color, like the kit. Kit shapes reused by name: rocket, crew, telescope, camera, star, flag, home, book, heart, music, radio, spark, pin, image, signal, shield, receipt, orbit, user, users (friends), bolt, dinner, coffee, cake, drop, link, lock, plus, x (close), back, check, sound, muted, play, download, tag. Drawn new in the same style: greenhouse, crop, ice, solar, rover, crater, moon, earth, credits, parts, gear, pantry, orders, postcard, mail, gift, potato, lettuce, strawberry, pumpkin and about 40 more. Each icon has a tint by meaning (credits and stars amber, crops green, parts and moons cyan, hearts pink, the rest the highlight violet). Old saves with emoji in the colony log show a star instead.
- **Action tiles (section 4).** The five main menu buttons and the four top buttons are Astro action tiles: a rounded square, two color gradient from the top left, a soft rim, a night side, one small star and a white icon. Tones: Build = plan (9B7CFF to 5636D6), Rocket = people (5CC2F2 to 2366B8), Orders = invite (F4C468 to C27A1E), Pantry = comms (3FD99A to 11865E), Crew = profile (F07FB0 to A8336A), Moon Life = bill, Photo = reply, Settings = copy, Mail = report.
- **Sound (section 6).** Still all made in code. The effects were remade in the style of the Nebula pack: a soft chime voice (a sine with two quiet overtones ringing into a short echo) and a gentle synth pulse (a filtered triangle). Effects are named after the Astro sound they stand in for (send, receive, notify, lockin, beacon, status, rsvp, like, birth). The Hail Mary clip is not used. Rocket rumbles and the ambience hum stay as they were (they are world sounds).
- **Music (section 7).** The code-made music stays and is now the default "station". `registerStation()` and `setStation()` in `src/audio/sound.ts` are the hook for Astro FM later. No Suno tracks were added and nothing outside the game is loaded.
- **App icon (section 2).** `brand/moonhaven-icon.svg`: the dark Nebula background, the Astro orbit ring with its cyan moon and four point star, and a small Moon base in a crescent Moon under the ring. `brand/render-icons.ps1` renders the PNGs (512, 192, 180, 64 and a maskable 512) with headless Edge. Manifest, theme color and the privacy page use Nebula colors. Service worker cache bumped to v4 so phones pick up the new icons.

**Choices I made**
- Gold stays for rewards, XP, stamps and the level badge (the kit's amber is "warnings and Plus", which fits rewards). UI chrome (selected chips, focus rings, section labels, the modal frame) uses the highlight and brand colors instead.
- The warm sunrise, lamp light and planet colors inside the 3D world are untouched; only a soft tint over the sky follows the look.
- Earth people's avatar colors use five of the kit's group colors.
- Action tile colors are the same in every look (like the kit's tiles).

## ASTRO COLONY: Stage 2 choices (December 3, 2026)
- **Plain Canvas 2D, no library.** Every frame is redrawn from the game state. It is small (the main bundle went from Three.js size to about 80 kB gzipped), works on every browser, and draws the exact shapes from the look test.
- **Tilted grid, not isometric.** Rows are 0.62 as tall as columns, like the look test. Taps map straight back to tiles, and zones sit around the 5 x 5 as plain rectangles.
- **Zone extras cost like the last regular one.** The 4th greenhouse would have cost about 1,270 credits and 23 parts at the normal growth rate; the simple player in the simulation never bought it. Pricing it like the 3rd puts it on day 3.
- **Old colony names stay.** A save without a name still becomes "Moonhaven" (that is what those players saw); new unnamed colonies are called "Astro Colony".
- **Holiday snow stays.** The December event's falling snow (from M8) drifts over the 2D world too.
- **Motion setting.** With one renderer, quality levels made no sense. Smooth (60 fps) or Battery saver (30 fps); old Low or Classic picks become Battery saver.

## ASTRO COLONY: why the game does not look like Astro yet (December 3, 2026)
I put the live game next to astrosocial.io and the real app screens in the kit (section 8), both at phone size, and read how astro-app draws its Star System (`OrbitView.tsx`), planets (`ui.tsx`, `PlanetStyle.tsx`), stars (`Starfield.tsx`) and tiles (`BrandTile.tsx`). Read only; nothing there was changed. The brand pass last time changed the buttons and panels, but the picture in the middle is still a different game:

1. **The sky is the wrong color.** The game has a warm pink and lavender sunrise. Astro is almost black (04050C) with soft violet glows behind things and tiny white, violet and cyan stars that twinkle and drift.
2. **The planets are drawn the wrong way.** The game has a photo style 3D Earth with clouds and bumpy 3D spheres. An Astro planet is a flat circle in one color, lit from the top left (a white shine fading into the color, a dark edge), with one simple mark (bands, craters or a swirl) that slides across as it turns, and maybe a tilted ring, small moons and a glow.
3. **Everything is 3D and shaded.** Glassy domes, lattice towers, rocks and long shadows on a lumpy purple ground. Astro is flat and clean: rounded shapes, gradients, thin light rims and glow, never real lighting or perspective.
4. **There is no orbit.** Astro's home screen is a Star System: things circle a glowing center on tilted, dashed rings, bigger at the front and smaller at the back. The game is a square grid on the ground, which no Astro screen has.
5. **The middle of the screen uses non-Astro colors and shapes.** The grid is drawn in gold, the tip bubble is a yellow pill, the coin badges have gold rims, and the ground is a pale purple. Astro is dark navy cards (121633) with thin line borders (262D5E), violet buttons, cyan for moons and links, and green only for "free".

The look test at `/preview.html` tries three ways to fix all five in 2D.