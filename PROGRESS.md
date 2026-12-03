# Progress

## FINISH REPORT: ASTRO COLONY (December 3, 2026)

**1. Live demo:** https://sergiuscommodus.github.io/moonhaven/ (look test still at /moonhaven/preview.html)

**2. Done**
- Research and the 5 reasons: [b1f4ac6](https://github.com/SergiusCommodus/moonhaven/commit/b1f4ac6). Look test A, B, C: [6bc9d88](https://github.com/SergiusCommodus/moonhaven/commit/6bc9d88). `archive/3d` branch pushed.
- Zones and sky sights in the game rules, schema 5: [42a4376](https://github.com/SergiusCommodus/moonhaven/commit/42a4376)
- 2D Star System world, pan and zoom, home button, misty zones with the ribbon moment, alive base; 3D, Pixi and Three.js removed: [8674ce8](https://github.com/SergiusCommodus/moonhaven/commit/8674ce8)
- Astro Colony name everywhere the player sees it: [c07f655](https://github.com/SergiusCommodus/moonhaven/commit/c07f655)
- Sky page in the Collection Book, sky toasts, level rewards name zones and sights: [456c376](https://github.com/SergiusCommodus/moonhaven/commit/456c376)
- 7 day simulation with zones, zone-added buildings priced to stay in reach, 17 new tests: [e053d33](https://github.com/SergiusCommodus/moonhaven/commit/e053d33)
- Focus glide fix, fresh offline cache, notes: [d2bd683](https://github.com/SergiusCommodus/moonhaven/commit/d2bd683)

**Not done or worth knowing**
- Checked at phone and laptop size in headless Edge and live, not on a real phone.
- Crew walk straight L-shaped lines, so they can cross in front of a building instead of around it.
- Ice Fields, Landing Field and Lava Tube are not opened in the 7 day simulation: they are week 2 goals.
- Dusk lights follow the device's local clock.
- The brief was cut off at FINISH REPORT item 5, so there is no item 5.

**3. Tests:** 88 before, 105 after, all passing. Build passes.

**4. 3-minute phone test**
1. Open the live link on your phone. The title says Astro Colony; the boot screen says Astro Colony.
2. Look up: a violet sky, Earth in the middle of tilted orbit rings, planets riding them, a shooting star now and then.
3. Drag the ground left, right, up and down: the camera pans. Pinch to zoom in and out.
4. A purple house button shows at the bottom right. Tap it: the camera glides back to the whole base.
5. Tap a misty zone (Crater Rim, above the base). A sheet shows what it gives and what it needs, with ticks and locks. Close it.
6. Tap the greenhouse: the camera glides it to the top and the panel opens. Plant potatoes, close, and watch them grow.
7. Tap the Rocket button and Auto Launch. Watch the rocket leave Earth in a wide arc and land on the pad with dust and a glow; tap the pad to unload and watch it lift off.
8. Tap a crew member: they hop and wave with a heart.
9. Open the level badge, then Collection Book, then Sky: the sky sights list, then the four looks.
10. If you have an old save from the 3D game, everything is still there: buildings, crew, credits, stamps.

## ASTRO COLONY RUN (December 3, 2026)
Goal: the game becomes **Astro Colony** (name in the game only; repo and link stay moonhaven), 2D only, and looks like the Astro app. Two stages. The pick was **A: Star System**.

### Stage 1: look test (done)
- **Research.** Read the brand kit and, read only, astro-app's Star System (`OrbitView.tsx`), planets (`ui.tsx`, `PlanetStyle.tsx`), stars (`Starfield.tsx`), `BrandTile.tsx`, `Logo.tsx` and `theme.ts`. Screenshots of astrosocial.io and the live game at phone size. 5 reasons the game does not look like Astro yet: DECISIONS.md, "ASTRO COLONY" section.
- **archive/3d.** Branch made from main (d255a5d) and pushed. Never delete it.
- **Look test.** `/moonhaven/preview.html`: the same small base in A Star System, B Lit Tiles, C Retro Astro, side by side on a laptop and stacked on a phone. Each has crew walking a loop, a rocket that lifts off and lands with dust every 26 seconds, twinkling stars and one planet turning. Drawn in plain 2D canvas from kit colors and the Astro icon set (`src/preview/`). The game itself is unchanged.
- Tests 88, all passing. Build passes.

### Stage 2: 2D only in look A (done)
- **2D world.** One Canvas 2D renderer (`src/render2d/`): violet sky, Earth in the middle of Astro orbit rings with planets riding them, the Moon's curved lit horizon, buildings lit like Astro tiles (tiers add an antenna, then an orbit ring), crew with planet heads, rovers, pads, pods and the rocket. The 3D world, Classic Pixi view, Earth photos and the `three`, `@types/three` and `pixi.js` packages are gone from main (kept on `archive/3d`). Settings "Graphics" is now "Motion": Smooth or Battery saver.
- **Saves.** Schema 5 adds `zones` and `skySeen`. Version 4 saves from the 3D game load with nothing lost (tested).
- **Name.** Astro Colony on the title, boot screen, home screen, privacy page, About, music station, postcard and keepsake. Repo and link stay moonhaven.
- **Zones.** Crater Rim (level 4, 400 credits, room for 2 more Solar Farms), Farm Terraces (5, 700, 1 more Greenhouse), Ice Fields (7, 1,500, crops grow 10% faster), Landing Field (9, 2,500, rocket trips 15% shorter), Lava Tube Entrance (12, 4,000, crew rest 20% faster). Misty until opened, with a chip showing what they need; tap for a sheet with needs and gives; "Cut the ribbon" lifts the mist with ribbon, dust and confetti and glides the camera there. Buildings a zone adds cost the same as the last regular one.
- **Camera.** Drag to pan, pinch or mouse wheel to zoom (0.55x to 2.2x), a home button when you are away from the base, and a glide to a building when its panel opens.
- **Sky sights (looks only).** Shooting stars from the start, satellite train at 3, a space station at 6 that gains a piece every level to 11, comet at 8, Earth phases at 10 (real Moon calendar), distant Mars at 12, observatory and nebula at 15. A toast the first time each shows up; the Collection Book's Sky page lists them above the four looks; "Level N brings" names them.
- **Alive base.** Crew walk L-shaped paths between the habitat, their workplace and free spots, with dashed paths drawn; one rover per open zone drives out and back; an expedition rover crosses near the horizon; rockets fly from Earth in a wide arc and land with dust and a cyan glow, and lift off after unloading; path lamps glow amber from 5 pm and fully at night (local time).
- **7 day simulation.** 3rd and 4th greenhouse both on day 3; Crater Rim day 2, Farm Terraces day 3; the bigger zones stay goals for week 2. No wait over 20 minutes of play in days 1 to 3.
- **Tests.** 88 before, 105 after, all passing. Build passes.

## FINISH REPORT: LONG-PLAY RUN (December 2, 2026)

**1. Live demo:** https://sergiuscommodus.github.io/moonhaven/

**2. Milestones (all 10 done, plus the stretch as a written plan)**
- M1 Economy config, 7 day simulation, steady clock, analytics stub: [8c0baac](https://github.com/SergiusCommodus/moonhaven/commit/8c0baac)
- M2 Three order boards and collector stamps: [0116add](https://github.com/SergiusCommodus/moonhaven/commit/0116add)
- M3 Merge, three tiers, free move, schema 3 and M4 Crew skills, mood bonus, needs, auto assign: [3e3344f](https://github.com/SergiusCommodus/moonhaven/commit/3e3344f)
- M5 Gentle mishaps and colony log, schema 4: [0940930](https://github.com/SergiusCommodus/moonhaven/commit/0940930)
- M6 Rover expeditions: [afb45b9](https://github.com/SergiusCommodus/moonhaven/commit/afb45b9)
- M7 Daily goals, Care Packages, Moon Man: [756c678](https://github.com/SergiusCommodus/moonhaven/commit/756c678)
- M8 Holiday events and New Crater: [f685c21](https://github.com/SergiusCommodus/moonhaven/commit/f685c21)
- M9 Photo mode, friends layer, Supabase SQL (not applied): [66855d3](https://github.com/SergiusCommodus/moonhaven/commit/66855d3)
- M10 First 60 seconds: [d04fe14](https://github.com/SergiusCommodus/moonhaven/commit/d04fe14)
- M10 brand add-on (Astro family look, icons, tiles, sounds, app icon): [9b5a9d1](https://github.com/SergiusCommodus/moonhaven/commit/9b5a9d1)
- Stretch (Colony cross-section camera): not built, plan written in DECISIONS.md. Time went to the 10 milestones.

**3. Tests:** 18 before, 88 after (80 at M10, 8 more with the brand add-on), all passing: yes. They cover economy math, offline earnings, save migration (to schema 4), merging, all three boards, mishaps never in the first session and never while closed, Care Package contents always shown and given exactly, prestige carry-over, rovers, daily goals, the Moon Man, events, the friends layer and the first minute. The brand tests check every icon name exists, there is no emoji anywhere in the source, the four looks match the kit, looks unlock and fall back safely, and the music station hook. Production build passes.

**4. 7 day simulation (`npm run simulate`, 4 visits and 39 minutes of play a day)**

| Day | Level | Coins/h | Buys | Longest wait |
| --- | --- | --- | --- | --- |
| 1 | 5 | 121 | 16 | 15 min |
| 2 | 7 | 302 | 9 | 15 min |
| 3 | 8 | 444 | 8 | 15 min |
| 4 | 9 | 514 | 6 | 15 min |
| 5 | 10 | 603 | 7 | 15 min |
| 6 | 11 | 813 | 5 | 16 min |
| 7 | 12 | 967 | 4 | 18 min |

No wait over 20 minutes in days 1 to 3. Day 7 still has 11 things to buy, New Crater 3 levels away, 28 stamps.

**5. Decisions (full list in DECISIONS.md)**
- Cost formula base × rate^owned; 1.07 was too cheap for Solar and Greenhouse, so they use 2.3 and 2.4.
- Levels go to 9 in three tiers; milestones count total levels of a kind (10, 25, 50).
- Mood only helps: 0 to 10% bonus, never slower.
- Idle cap 10 hours; steady clock; a huge gap counts as at most 30 days.
- Rocket Window is a new "loading" rocket state; slots pay when it leaves, partial loads pay.
- Grand Shipment weeks start Monday UTC, from colony level 3.
- Merging and moving are free.
- Mishaps and needs only start from the open game's tick, never in the first session; ignoring one is fine.
- Rover finds and every reward are fixed before you commit and shown on screen. Nothing is random at opening.
- One "Moon Life" hub (target button) for Goals, Rover, Gifts, Event and Friends.
- Events are data rows in local dates; New Crater keeps the whole crew.
- No free text between players; points are set on the server and capped at 600 an hour.
- The colony is named on the loading screen; swipe to harvest is a strip, not a 3D swipe; first order before first build.
- Brand: Moonhaven now looks and sounds like an Astro game. One theme file with the kit's Nebula tokens; Aurora, Solar and Deep Space unlock on the Sky page of the Collection Book; the Astro mark with "An Astro game" on the loading screen and in Settings; no emoji (Astro two-tone icons); main buttons are Astro action tiles; chimes and pulses in the Nebula style; a hook for Astro FM; a new Astro-style app icon. Full list in the BRAND section of DECISIONS.md.

**6. 3D run coordination:** the 3D visual run was already merged and finished, so nothing was waiting on it. This run touched `src/render3d/World3D.ts` only in M1 to M4 (upgrade timer formula, loading rocket on the pad, wide modules, tier trim, hiding crew who are away). M5 to M10 add DOM layers on top and do not change the 3D files.

**7. 3-minute phone test**
1. Open the live link in a private tab (a new player). Check the Astro mark and "An Astro game" at the bottom of the loading screen. Tap the rocket: it hops.
2. Keep or change the colony name (try the dice), tap Start.
3. Follow "First steps": tap the greenhouse, Plant. Wait 20 seconds.
4. Swipe the green "Swipe to harvest" strip under the greenhouse.
5. Tap Orders, fill the first order. Tap Build, pick Solar Farm, tap a glowing spot. Watch "First unlock: Solar power!".
6. Tap the target button (top right): check Goals (3 goals, one free swap), Rover (send someone on the 24 minute trip and read the log), Gifts, Event (Starlight Holiday, with snow on screen) and Friends (crew board, visit June).
7. Tap the camera button: pick Night Drive, Snap, save the postcard.
8. Tap the level badge: see New Crater (locked until level 15) and the Collection Book. Open its Sky page: Nebula is in use, the other three looks show how they unlock.
9. Close the tab, reopen after 30+ minutes: you may see a mishap card or the Moon Man; tap them.

**8. Risks and bugs found**
- Friends, the crew board and postcards run on local sample data and say so. Nothing is sent anywhere.
- The Supabase SQL has never been run, so it may still have typos; review and test it on a local database first.
- Analytics only keeps the last 200 events on the device.
- The Starlight Holiday is live now, so everyone sees snow in December; it ends January 4, 2027.
- Classic 2D draws a wide module on its left tile only.
- The 3D bundle is 730 kB (192 kB zipped); the first load on slow phones still takes a few seconds (the name box covers that wait for new players).
- Day 7 waits reach 18 minutes of play; fine for an idle game, but worth watching in real data.
- Brand: the old home screen icon may stay on a phone until the app is removed and added again (the service worker cache is bumped to v4). Sounds were remade but not yet listened to on a real phone.
- Fixed this run: wrong colony name on the level-up card; mishap card not catching taps; typewriter lines being cut off.

**What to do next:** play the 3-minute phone test today, and review the Supabase SQL (supabase/README.md checklist) before you create any Supabase project.

## LONG-PLAY RUN (December 2, 2026)

### What I found at the start
- Tests: 18 of 18 pass. The build works. The live page loads the 3D world.
- The 3D visual run is **merged and finished** (commits 6cf47ee to 333612c on main, no open branches). So this run may hook new features into the 3D scene.
- One config file already exists (`src/config/balance.ts`), but costs are hand-made tables, buildings stop at 4 per kind and level 5, and a sleepy crew member makes work *slower* than normal (against the new rule that mood only ever helps).
- Earth Orders: 3 at a time, never expire, free swap. One rocket at a time with a Liftoff mini game. Mail every 6 hours. 20 stamps. 3 crew with jobs. No colony name, no analytics, no tests for offline time beyond "clock going backwards".

### Today's milestones
1. M1 Economy in one config file, cost formula, 7 day simulation, analytics stub.
2. M2 Three order boards: Supply Desk, Rocket Window, Grand Shipment. Stamps every N orders.
3. M3 Merge side-by-side modules (1 to 3 wide), three tiers, free move mode, save schema version 3.
4. M4 Crew skills, mood as a bonus only, needs with a one tap fix, auto assign, fill module.
5. M5 Gentle incidents (open game only, never in the first session, one at a time).
6. M6 Rover expeditions with a typewriter log, a letter home and stamps.
7. M7 Daily objectives, Care Packages (contents shown first), Moon Man visitor.
8. M8 Holiday event framework and New Crater prestige.
9. M9 Photo mode, FriendService, LeaderboardService, Supabase SQL files (not applied).
10. M10 First 60 seconds.

### Coordination
- The 3D run is finished, so there is nothing to wait for. Shared 3D files I touch are listed here as I go.
- `src/render3d/World3D.ts` and `src/render/World.ts`: the scaffold timer now reads the upgrade time from the new formula (one line each), and a rocket in the new `loading` state waits on the pad (no crate bubble) and launches home when it departs. `World3D.ts` also stretches wide modules, adds tier trim, hides crew who are away or not arrived yet, and skips hidden crew on taps. `World.ts` (Classic) hides absent crew.

### Milestone log (long-play run)
- **M1 done.** All tunable numbers in `src/config/balance.ts`; formulas in `src/core/economy.ts`; `npm run simulate` plays 7 days; steady clock and safe offline time; analytics stub. Tests 18 to 28, all pass.
- **M2 done.** Orders sheet has three tabs. Supply Desk unchanged. Rocket Window: unloading a rocket opens 4 to 6 slots and a 45 minute departure clock; Launch now any time; partial loads pay; a full load pays 25% more and a stamp. Grand Shipment: 8 to 12 crates a week from colony level 3, each pays, the last sends a Care Package and a rare stamp. A collector stamp every 5 orders on any board. Tests 36.
- **M3 done.** Two or three side-by-side modules of the same kind and level merge (free) into one wide module: more plots and crew slots, +10% (2 wide) or +25% (3 wide). Levels go to 9 in three tiers with a gold band (tier 2) and a crest and pennant (tier 3) in 3D. Free move mode from any module panel. Save schema 3 migrates old saves. Classic 2D still draws a wide module on its left tile only.
- **M4 done.** 10 crew (3 at the start, more arrive with levels) with skill tags Green Thumb, Tinkerer, Charm and Navigator. Each worker adds 3% (8% with a matching skill) plus 0 to 10% from mood. Needs show as speech bubbles over heads while the game is open; one tap fixes them with a heart. Auto assign in the Crew panel, Fill in every module panel. Tests 48.
- **M5 done.** Seven gentle mishaps (dusty panels, stuck airlock, sprinkler leak, runaway rover, moon kitten in the vents, power hiccup at the dance, meteor shower). Only while the game is open and visible, never in the first session, one at a time, about every 14 minutes of play. A card shows a fix button (1 to 4 taps). Ignoring one only means it sorts itself out later. Each ends with cheer for the whole crew and a funny line in the new colony log (in the Crew panel). Dusty panels slow that one Solar Farm by 15% until swept. Save schema 4. Tests 55.
- **M6 done.** Rover expeditions in the new Moon Life sheet (target button, top right). Pick who drives and one of five routes (24 minutes to 8 hours, opening by colony level). The trip log types in line by line with timestamps and small jokes. They come home with credits, parts, a keepsake for the shelf, a letter home and sometimes a stamp. What they bring is shown before they leave. Navigators drive 20% faster and find 25% more. A second rover at level 8. The driver leaves the base in 3D while away. Tests 60.
- **M7 done.** Daily goals: 3 a day (new at local midnight), from a pool of 11 that grows with the colony, one free swap a day. Rewards are fixed and shown on each goal (credits, parts or a keepsake). All three done gives a Care Package. New Gifts tab: every Care Package lists exactly what is inside before you open it, and the keepsake shelf shows all 24. The Moon Man (moon face, top hat) peeks in from the left edge now and then while you play, shows his gift, gives it on a tap and leaves after 90 seconds if you are busy. Tests 67.
- **M8 done.** Holiday events are data rows in `src/config/events.ts` (dates, theme, decor, goal track). Sample: Starlight Holiday, December 1 2026 to January 4 2027, with falling moondust snow, 4 goals that each hang new decor, and a festival Care Package with a rare stamp at the end. New Crater opens at colony level 15 in the Colony sheet: the confirm screen lists exactly what comes with you (crew, stamps, keepsakes, packages, Pioneer Bonus +10% per crater, a snapshot of the old colony) and what starts fresh. Old colonies show as little maps. Tests 73.
- **M9 done.** Photo mode (camera button): hides the whole interface, four retro postcard frames (Greetings, Atomic Age, Night Drive, Holiday), Snap makes a postcard with your colony name to save or share. FriendService and LeaderboardService interfaces in `src/services/social.ts` with local sample data (4 friends, a crew of 5). Friends tab: weekly crew board with a crew contract bar, read-only visits (little map, shelf, a once-a-day wave, preset postcards only). Supabase SQL in `supabase/migrations/` (2 files) plus `supabase/README.md`: written only, never applied, no keys. Tests 77.
- **M10 brand add-on done.** Read `brand/Astro_Brand_Kit.pdf` and, read only, astro-app's mark, theme and icons. All UI colors are Astro tokens in `src/ui/theme.ts` (Nebula default); Aurora, Solar and Deep Space are unlockable looks on the new Sky page of the Collection Book (panels plus a soft sky tint; the warm light in the world is unchanged). The Astro mark with "An Astro game" sits on the loading screen and in Settings and About. Every emoji is gone: `src/ui/icons.ts` is one Astro two-tone icon set (kit shapes plus new Moon ones). The bottom bar and top buttons are Astro action tiles in the kit's tone pairs. Sounds are code-made chimes and pulses in the Nebula style; the code-made music is now a station, with `registerStation()` ready for Astro FM (no Suno tracks, no Hail Mary clip). New app icon in the Astro family (`brand/moonhaven-icon.svg`, PNGs rendered with headless Edge). Checked on a phone-size screen in all four looks. Tests 88.
- **M10 done.** The loading screen has something to tap at once (the rocket hops) and, for a new player, a "Name your colony" box with a dice for ideas; the world keeps loading behind it. No login. Ripe greenhouses show a "Swipe to harvest" strip (a tap works too). A "First steps" card walks 5 goals (name, plant, swipe to harvest, fill the first order, build a Solar Farm) and ends with "First unlock: Solar power!". Hints follow the same order. Every step is logged as tutorial_step, including loading, then tutorial_complete and first_unlock. Browser run-through: 68 seconds, 20 of them waiting for potatoes. Service worker cache bumped to v3. Tests 80.

## FINISH REPORT: VISUAL UPGRADE RUN (December 2, 2026)

**1. Live link:** https://sergiuscommodus.github.io/moonhaven/

**2. Done**
- V1 World: 3D Moon ground with hills, craters and a dust texture. It curves away like a small planet. Low sun with long soft shadows. Pinch or wheel zoom, drag pan, two-finger twist or right-drag to turn a little. Tap to select still works.
- V2 Sky: thousands of twinkling, slowly drifting stars and a Milky Way band. NASA Earth turning slowly, with clouds, city lights and a blue edge glow. A ringed planet and two far planets. Shooting stars, satellites, and a 12-minute day/night cycle.
- V3 Buildings: 3D models with glass domes, chrome, panels and bolts. Lit windows at night and beacons. Solar panels follow the sun, the drill spins, grow lights pulse, steam puffs. Building shows scaffolding, sparks and a rising progress bar, then settles with a bounce and a dust puff.
- V4 Crops: growth stages from seed to ripe, gentle sway, glow, a sparkle when ripe, and leaves and sparkles on harvest.
- V5 Crew: walk the plaza paths, idle, stretch, look at Earth, carry crates, and wave with a heart when tapped. Each has a visor light and looks a little different.
- V6 Rockets: detailed finned rocket. The landing has a retro burn, dust and a squash on touchdown, and the rover drives over. After unloading: countdown, venting, ignition, smoke, ground light, camera shake and follow, and booster drop. Liftoff mini game restyled with a shaded rocket, gantry, smoke, flame and a chrome gauge.
- V7 Effects: bloom, soft shadows, dust in the air, small lens flare, and a smooth camera glide to a building when its panel opens. All turned down on Low.
- V8 Sound: layered ambience (hum and air-system wind), a rocket rumble that grows with the launch, countdown beeps, and soft button clicks. The mute switch still works.
- V9 Speed: Auto/High/Medium/Low/Classic 2D in Settings. Auto picks by device and steps down if frames drop. The 3D code (190 KB zipped) loads only when needed, the first file is small, Earth pictures load after start, and there is a new loading screen with a rocket that waits for the first real frame.
- V10 Check: played at phone (375x812) and laptop size. Fixed crew taps, place markers hidden under the plaza, bubble glare, the blank first frame, and buzz before the first tap. 18 of 18 tests pass. No console errors.

**Not done**
- Not measured on a real iPhone. "60fps at 4K" is unproven: sharpness is capped at 2x pixels to keep phones cool.
- Crops do not fly in 3D to the counter. The existing 2D reward flight to the top bar still plays.
- Rover unloading is simple (crates hop onto the rover); there are no ramp or arm animations.

**3. Three-minute phone test**
1. Open the live link on your phone. Wait for the rocket loading screen.
2. Pinch to zoom in and out, drag to move around, then twist two fingers to turn a little.
3. Tap the Greenhouse. The camera glides to it and the panel opens. Plant potatoes, then close the panel.
4. Tap a crew member. They wave and a heart pops up.
5. Tap Build, pick a Solar Farm and tap a glowing spot. Watch the scaffolding go up.
6. Tap Rocket, then Liftoff!, and hold the button for a few seconds.
7. Look up: Earth, the ringed planet and stars. Wait for a shooting star.
8. Open Settings and look at Graphics. Try Low, then go back to Auto.

**4. Slow on phones, and what was turned down**
- Heaviest: bloom (glow) and sun shadows at full sharpness, then the particle smoke during launches.
- Phones start on Medium: smaller shadow map (1024), no extra smoothing (MSAA off), fewer stars and particles.
- Low: no shadows, no bloom, no lens flare, no dust in the air, 1.25x sharpness, fewer rocks and stars.
- Auto steps down from High to Medium to Low after two slow 5-second stretches and remembers it on that device.

**5. Top 5 next**
1. Test on a real iPhone and Android and tune Medium for a steady 60fps.
2. Crops fly in 3D from the greenhouse into the pantry.
3. A rover ramp and arm that unload crates one by one.
4. A short camera tour when a new colony level is reached.
5. Seasonal touches: an Earthrise event and holiday lights on the domes.

What to do next: Open the live link on your phone and run the 3-minute test.

## VISUAL UPGRADE RUN (December 2, 2026)

### BEFORE (the look at the start of this run)
- **Flat 2D picture** drawn with PixiJS. The base is a 5 by 5 grid seen from a fixed front-on angle. There is no camera, zoom or pan.
- **Sky:** a painted gradient, about 130 small glowing dots for stars, a soft nebula, one shooting star every few seconds, and a small flat ringed planet. Earth is a flat disc with a painted night side that bobs slowly. It does not turn.
- **Ground:** a purple gradient with three flat bands of hills, dots, flat crater ellipses and a few rocks. The base sits on a rounded "plaza" rectangle.
- **Buildings:** flat vector drawings (habitat, greenhouse, solar farm, galley) with glowing dot lights, steam puffs and sparks. There is no real lighting, metal, glass or shadow. Shapes grow a little with level.
- **Crew:** small flat astronauts that slide between free tiles, hop and wave.
- **Rocket:** a flat drawing that arcs across the sky and drops onto the pad. It never launches from the base. Liftoff is a simple 2D canvas gauge.
- **Effects:** sprite particles (sparkles, dust, confetti, smoke). No bloom, no shadows, no day and night.
- **Sound:** soft code-made blips and a gentle music loop. No ambience and no rocket rumble.

### PLAN: move the world view to real 3D
- **Three.js 0.187.0**, pinned exactly (released October 30, 2026, over a month old). Loaded as its own file only when needed.
- New folder `src/render3d/`. `World3D` gives the screens the same functions the old `World` had (positions, taps, effects, thumbnails, postcard picture), so menus, saves and rules do not change.
- The old 2D view stays as **Classic 2D**. It is picked automatically when WebGL 2 is missing, and anyone can choose it in Settings.
- The Moon ground curves away like a small planet, so the camera can look down on the base and still see Earth and the sky.
- Everything is built in code: models from simple shapes, textures painted on canvases. The only outside images are NASA Earth pictures (see CREDITS.md).
- **Quality levels** (High, Medium, Low) set shadows, glow (bloom), star count, particles and sharpness. Auto mode starts from the device and steps down if frames drop.

### Milestone log
- **V1 World, V2 Sky, V3 Buildings (done):** 3D Moon with hills, craters and dust texture; low sun with long shadows and a 12-minute day/night cycle; pinch zoom, drag pan, twist to turn, tap to select. Sky with twinkling stars, Milky Way, NASA Earth with clouds, city lights and blue glow, a ringed planet and two far planets, shooting stars and satellites. Buildings in 3D with glass domes, chrome, bolts, lit windows, beacons, sun-tracking solar panels, spinning drill, pulsing grow lights, steam. Build animation with scaffolding, sparks, then a bouncy settle and a dust puff. Rocket landing with retro burn and dust, rover drive-over, and the launch home (countdown, venting, ignition, smoke column, camera shake and follow, booster drop). Tests pass (18), no console errors.

## 24-HOUR POLISH REPORT (December 2, 2026)

**Live:** https://sergiuscommodus.github.io/moonhaven/

**What is new**
- **Detailed art:** bigger buildings with windows, lights, steam and sparks. Crops look different as they grow. A plaza instead of a grid. Shooting stars, a ringed planet, a rover, a flag and lamps.
- **Crisp animations:** springy panels you can swipe down to close. Pressable retro buttons. Cards that rise in one after another. Coins and crops fly up to the counters. Numbers count up. Confetti, dust, leaves and sparkles on the base. Crew hop and wave when tapped.
- **More fun:** colony levels with XP, gifts and unlocks. Earth Orders (3 at a time, never expire, free swap). Letters from Earth with small gifts. 5 new stamps (20 in total).
- **Simple UI:** top bar shows credits, parts, your level ring, a camera and settings. Bottom bar: Build, Rocket, Orders, Pantry, Crew. Tap the level ring for the Colony page and the Collection Book.
- **App ready:** a home-screen icon drawn in code, an app manifest, offline play, a Settings card (sound, music, buzz, help, privacy, new colony), a privacy page, and soft background music made in code. See APP_STORE.md for the last App Store steps.

**Checked**
- 18 automated tests pass. The build is clean.
- Played on phone size (375 and 390 wide) and laptop size (1280x800): plant, harvest, fill an order, level up, read mail, build, settings. No new console errors.

**Not checked**
- Not tested on a real iPhone. I could not hear the music. While you were away the preview pane was hidden, so I checked screens by reading the page instead of looking at screenshots.
- The App Store wrapper needs your Apple account ($99 a year) and a Mac. It is not approved, so it was not started.
## MORNING REPORT

**1. Live demo:** https://sergiuscommodus.github.io/moonhaven/
Code: https://github.com/SergiusCommodus/moonhaven

**2. What is done**
- All 8 milestones, plus all three extras (Galley, a 4th crop, Collection Book).
- A new player sees the base in under 1 second, plants in 2 taps, harvests after 1 minute, and lands a first rocket in 45 seconds.
- Logic is covered by 12 automated tests. The site rebuilds and republishes on every push.
- Played a whole new colony through, start to finish. No console errors.

**What is not done**
- Not tested on a real iPhone, only phone-sized windows in a desktop browser. Please do the 2-minute test below.
- I could not listen to the sounds; I only checked they play without errors.
- Reduced motion was checked in code, not with the system setting switched on.
- Astro Radar and Supabase are empty plug-in points by design (no database or secrets were touched).
- Buildings cannot be moved after placing. No background music.

**3. Two-minute phone test**
1. Open the live link in Safari on your iPhone.
2. Tap the glass greenhouse, then tap **Plant Potatoes**.
3. Tap **Build**, tap the **20Â¢** button by Solar Farm, then tap a glowing tile.
4. After about 1 minute a potato bubble appears. Tap the greenhouse to harvest.
5. Tap **Rocket**, then **Liftoff!**. Hold **HOLD** to keep the needle in the green.
6. About 45 seconds later the rocket lands. Tap it to unload.
7. Tap Earth 5 times quickly, then **Fire real launch**. Check the banner and the pod by the pad.
8. Tap **Postcard**, then **Save or share**.
9. Tap **Sound** to mute, reload the page, and check it stays muted.

**4. Top 3 things to build next**
1. Hook up Astro Radar so real launches fire the bonus by themselves (one file to write).
2. Friend visits with Astro Social: publish a small read-only colony snapshot and visit friends' bases.
3. Gentle daily goals ("Earth asks for 6 potatoes") plus Add to Home Screen, for a clear reason to come back twice a day.

---

## M1 Setup
- Project created (Vite, TypeScript, PixiJS).
- Repo: https://github.com/SergiusCommodus/moonhaven
- Live: https://sergiuscommodus.github.io/moonhaven/

## M2 The base (done)
- Night sky with twinkling stars, a sunrise glow, Earth rising over the hills, Moon ground with craters.
- 5 x 5 grid with a rocket landing pad. Habitat and Greenhouse are there from the start.
- Build panel: place a Solar Farm, extra Greenhouses, or a Galley on a glowing tile.
- Every module can be upgraded to level 5. Upgrades take time and show a progress bar.

## M3 Crew and crops (done)
- Dot (botanist), Gus (engineer), Vera (pilot), each with a quirk, lines and a mood.
- Cheery crew work 15% faster, sleepy crew 20% slower. Mood comes back on its own in the Habitat.
- Crops: Space Potatoes 30 min (the very first ones take 1 minute), Lettuce 2 h, Strawberries 8 h.
- Solar Farms earn credits while you are away, up to 12 hours' worth. Ripe crops never spoil.
- Saves to the browser after every action (with a backup copy). Welcome back card after 5+ minutes away.
- 12 logic tests pass (`npm test`).

## M4 Rockets (done)
- Order a free rocket. It always arrives on its own (first one in 45 seconds, then 20 minutes).
- Liftoff mini game: hold to throttle, keep the needle in the green. Up to 50% faster trip. Wide easy band for the first 3 tries.
- Auto Launch button in the rocket panel and inside the mini game.
- Rocket flies across the sky, lands on the pad, tap it to unload credits and parts.

## M5 Real launch event (done)
- All launch news goes through one module: `src/services/launches/index.ts`. Today it uses a test feed; an Astro Radar feed plugs in by changing one line.
- When a launch fires: banner "Falcon 9 just lifted off. Supply drop on the way.", double cargo for 24 hours (badge in the top bar shows hours left), and a free supply pod parachutes down by the pad.
- Hidden test button: tap Earth 5 times quickly, or open the link with `?test` at the end. The test panel can also skip time ahead.

## M6 Feel (done)
- First time hints: one bouncing gold arrow with 2 to 4 words. Plant, build a Solar Farm, harvest, order a rocket, unload. Then they stop.
- Soft sounds made in code (plant, harvest, coins, build, launch, landing, chime, stamp, engine hum). Mute switch is remembered.
- Postcard button: makes a vintage postcard of the colony (frames Earth and the base; tall card on phones, wide card on laptops) (cream card, stamp, crew names, date). Save or share it; on a phone you can also press and hold the picture.

## M7 Polish (done)
- Buildings drawn a bit larger; a soft squash-and-stretch when you tap one.
- Phone layout first: rows space out on tall screens, safe areas for the iPhone notch and home bar, no double-tap zoom, no long-press menus on the game.
- Checked at 375x667 (small iPhone), 390x844 (iPhone 14) and 1280x800 (laptop). On laptops panels float above the bottom bar.
- Frame rate capped at 60 (30 with reduced motion). Buildings only redraw when something changes. Drawing resolution capped at 2x.
- Reduced motion: no twinkling, no walking, no bobbing, no bouncing arrows, Earth does not rise, floating text just fades.

## M8 Check (done)
Played a brand-new colony start to finish on the production build at phone size:
plant â†’ build Solar Farm â†’ harvest â†’ Liftoff / Auto Launch â†’ unload â†’ upgrade â†’ crew chat and snack â†’ pantry â†’ 12 hours away â†’ welcome back â†’ Galley â†’ Collection Book. No console errors.

Bugs found and fixed:
- Taps did not reach the base (an invisible layer was catching them).
- A closed panel peeked out at the bottom on laptops.
- Tapping the crate bubble above a landed rocket did nothing.
- The engine sound could throw an error when Liftoff ended.
- The Postcard could miss buildings if taken right after opening the game; it also cropped badly on phones.
- Tapping a Solar Farm collected 1 credit instead of opening its panel.
- Hint labels ran off the screen edge; hint arrows covered the harvest bubble.
- Added a fallback so Liftoff and Postcards draw on older iPhones (before iOS 16).

## Extras (done)
- Galley: cook Moon Fries, Crater Salad, Strawberry Shortcake, Starlight Pie. Serve to cheer up the whole crew, or sell.
- 4th crop: Starlight Pumpkins (12 hours), unlocked at Greenhouse level 2.
- Collection Book: 15 stamps to earn.

