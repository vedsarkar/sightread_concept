# Sightread branch verification

The reference is the web application loaded by the macOS Chrome shortcut. The captured deployment used manifest `f1e4be16`. This worktree contains an independent implementation in the fork. It does not change the installed shortcut or connect to the production account or room services.

## Run locally

Use Bun 1.3.5 and Node.js with the repository's normal soundfont setup. From the worktree root, run the following commands.

```sh
bun install --frozen-lockfile
bun run build
bun run jam
```

Open [the local app](http://127.0.0.1:4173). The Jam command serves the production build and WebSocket endpoint. Static hosting and Vite preview alone provide solo playback. To test multiplayer locally, start a jam and open its invitation in a second tab. Enter a name and select **Join jam**. Player controls show whether the connection uses a direct WebRTC channel or the room server. The first participant is host. If the host leaves, hosting transfers to a remaining participant. Rooms are temporary, limited to eight players and held in memory. Anyone with the link can join. Removing a participant disconnects that session and does not ban rejoining.

The default server listens only on loopback. A loopback invitation works on that machine only. For a separate deployment, configure the root URL, an HTTPS reverse proxy supporting WebSocket upgrades and the matching JAM_ORIGIN. JAM_HOST and PORT control binding. VITE_JAM_STUN optionally supplies a STUN URL at build time. Names, session signaling and any fallback MIDI events pass through the room server. The service does not stream microphone audio.

## Coverage

| Area | Implemented and checked | Remaining differences |
| --- | --- | --- |
| Home and navigation | Standalone manifest, light and dark browsing surfaces, device dialog, interactive score preview, level links and local updates pages | No production account, entitlement, email or unsubscribe service. Interface remains English. The updates are local summaries. Player and Free Play retain dark controls. |
| Library | Filters, local folder scanning, persistent browser imports, file removal, score previews and track settings | The captured catalog had 242 arrangements of 226 pieces. This fork includes 17 existing MIDI files. No new catalog music was downloaded. Style tags are based on matching reference IDs. |
| Score | Paged treble and bass notation, cursor, seeking, labels, transposition, hand colors and view switching | Engraving uses a sixteenth-note grid and inferred hand and chord grouping. Complex voices, ties across bars, pickups, enharmonic spellings, tuplets and ornaments may differ. |
| Imports | MIDI, partwise MusicXML, MXL, ABC and standalone LilyPond sources. LilyPond conversion and MusicXML download run in the browser. | Direct import uses the first ABC tune or LilyPond score. External LilyPond includes and full notation fidelity are unsupported. The converter exposes individual score outputs. |
| Practice | Per-bar accuracy, best scores retained by hand and transpose, bar navigation, result notices and progress in the library | Local browser storage only. Accuracy, tempo mastery and scoring edge cases have not been matched to production. |
| Jam | Solo play, create, join, share, participant volume, host removal, recording inputs, room-server fallback | A separate Bun service. Production rooms are incompatible. Direct WebRTC did not connect during the two-tab test. Cross-network performance and hardware MIDI remain unverified. |

## Repeatable checks

```sh
bun run check-types
bun run check-fmt
bun test
bun run test:browser
```

Build first for the browser suite. Set CHROMIUM_PATH to an installed Chromium executable or install a matching Chromium using Playwright Core. The suite starts its own local server on port 4716, restricts HTTP requests to that origin, exercises the built UI, and writes screenshots under `build/`. It covers all bundled previews, uploads, track setup, conversion, paging, a phone viewport, practice persistence, two-player note exchange and host removal. Headless Chromium can deny wake lock. The test checks note events, not audible playback.

For this worktree, the production build was made with `node_modules/.bin/react-router build` using already-present soundfonts. The browser suite used a local headless Chromium executable.
