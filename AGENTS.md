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
