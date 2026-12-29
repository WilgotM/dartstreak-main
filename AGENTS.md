# Dartstreak

Players throw nine real darts each day, log their scores and compare standings with friends. Leagues are asynchronous. There are no head-to-head league matches or finals. Party games are played locally with friends or Dartbot.

## Design · Titan 02

Before changing UI, open the closest existing screen and its CSS. Use `src/pages/League.tsx` for hierarchy and spacing, `src/pages/TrainingHub.tsx` for game artwork and `src/components/AppLayout.tsx` for navigation.

- Reuse the tokens and classes in `src/index.css`. Keep the graphite canvas, white type, muted secondary text and subtle dividers. Reserve mint for selection, the current player and key results.
- Lead with the score or the next action. Use large, tightly spaced headings, tabular numbers and generous whitespace. Prefer simple rows over stacks of cards.
- Use `.page-width`, `.page-title`, `.pill` and `.ghost-pill`. Give the main action one clear white button. Keep labels short.
- Preserve the SVG wordmark and custom navigation icons. Match existing SVG proportions and stroke weights. Avoid decorative badges, neon glows and stock illustrations.
- Keep the desktop header and mobile bottom bar consistent. Leave room for safe areas and 44px touch targets. During play, keep scores visible and controls within thumb reach.
- Keep transitions brief using `--ease`, opacity and transforms. Respect reduced motion. Keep navigation usable while data loads and show placeholders only where content is missing.

## Implementation

- React, TypeScript and Vite. Routes live in `src/App.tsx`, game logic in `src/features/`. Reuse TanStack Query for server data.
- Preserve existing Supabase accounts, Google sign-in, invite links and score history.
- Use `t("key")` for UI text and accessible labels. Update both languages with `npm run i18n:set -- key "English" "Svenska"` or edit both files in `src/i18n/locales/`.

## Verification

Run `npm run lint` (includes translation checks), `npm test` and `npm run build`. For UI changes, compare the result with the reference screen at phone and desktop widths. Check both languages, keyboard focus and the main action.

## Android TV

- Maintain TV alongside phone and desktop for every UI change. Use `isTV` from `src/tv.ts` (`DartTV/1` user agent or `?tv=1` for local checks). Scope TV styling under `html.tv`. Render at native 1920 × 1080 on Allente 1 using a 1280 × 720 CSS viewport (1.5 physical pixels per CSS pixel), with readable type, safe margins and no clipped scores.
- Test both languages with only the four arrows, OK (Enter) and Back (Escape for dialogs). Cover entry, player selection, setup, play, results, replay and returning to the hub. Keep focus visible after route changes, loading and dialog dismissal. Use native buttons and links, and `data-tv-autofocus` for a preferred initial action. Keep dialogs scoped in `src/tvNavigation.ts`. The TV version should really feel like a native Android TV app. Take design inspiration from Apple Tv like we have now.
- TV uses Autodarts scoring only. Preserve board status, reconnect, saved players and per-profile settings. Avoid pointer-only actions, manual scoring fallbacks on TV and auto-reloads during a match. Check updates when returning to the idle hub on dartstreak.pages.dev.
- Include TV in the design, implementation and tests of every user-facing feature, even when the request only names the feature. Trace changes to shared data, routes and scoring through affected TV screens. Keep gameplay, physics, cameras, artwork and rules consistent across devices.
- Follow `src/pages/TVShelf.tsx` and `src/styles/tv.css` for the TV design. Add new party games to the shelf through TrainingHub with localized text, optimized art, player limits and a working route. Verify focus returns to the same tile.
- Design for viewing across the room. Use large, clearly selected actions and TV-sized panels for choices, confirmations, errors and recovery. Reuse `src/components/TVChoice.tsx` and `src/features/party/useTVBack.ts` where applicable. Avoid browser prompts and small web popovers. Back closes one layer and restores focus. Leave Menu and Home to Android.
- Show focus immediately, even during held arrows, loading or transitions. Keep OK and Back responsive throughout. Prefer short transform and opacity animations, defer large artwork changes during fast navigation and avoid repeated layout reads or remounting the whole list.

### 3D games on TV

- Prototype a representative scene on the box early. Use `gameRenderer()` from `src/features/party/renderer.ts` and `createTVPacing()` from `src/features/party/renderPacing.ts`. Check the bowling and miniGolf3d render loops. The Allente WebView uses hardware-accelerated WebGL2. Provide compatible materials and effects for every scene, including previews. Do not require WebGPU or WebGPU-only node materials.
- Target a 1920 × 1080 drawing buffer during full-screen active play at the measured display cadence, 60 fps at 60 Hz (16.7 ms/frame) or 50 fps at 50 Hz (20 ms/frame). The tested Allente output was 1080p50. Recheck the device mode. Use the shared pixel ratio cap and call beginShot() at each new throw. Pace previews at 25/30 fps. Under sustained overload reduce only the 3D buffer before lowering cadence. Keep the HUD at native resolution. Report reduced resolution or cadence separately.
- Keep simulation and scoring independent of frame rate. Profile expensive work before tuning. Reuse geometry and materials, batch repeated objects, precompute static shadows and warm shaders before play where useful. Avoid per-frame React updates and allocations. For worker computations, preserve throw and takeout order, reject stale replies after restart and test fallback. Release renderers, GPU resources, workers and animation callbacks on exit.

### TV verification

- Add regression tests for changed behavior. Exercise the production build locally from `/training?tv=1` and affected routes at 1280 × 720 CSS pixels with 1.5× device scale (1920 × 1080 output). Check rapid navigation, focus restoration, text fit, reduced motion, empty/loading/error states and board disconnect/reconnect where relevant. Check phone and desktop separately.
- For new games, TV interactions and rendering changes, verify on the physical box when available. Follow `~/.t3/projects/autodarts-allente/AGENTS.md` for device access and safety. Use an isolated test profile and simulated throws, keep real matches and accounts untouched and run rendering on the box. Publishing is separate and requires user approval.
- For animated games, measure actual rendered frames during several throws, the busiest scene, player changes and replay. Separate cold start, preview and sustained play. Record display Hz, actual render dimensions, fps, p95 and worst frame interval. Investigate spikes and retest. For menus compare focus response under single and repeated presses. Keep diagnostics out of Git.
- State what passed, what was simulated and what remains unverified. If hardware is unavailable, run local checks and explicitly flag the missing device test. Only claim smooth performance when supported by measurements on the target hardware.
