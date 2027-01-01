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
| Home and navigation | Standalone manifest, light and dark navigation, device dialog, three preview modes, hand selection, mute, level links, shortcuts and local updates pages | No production account, entitlement, email or unsubscribe service. Interface remains English. The updates are local summaries. Some secondary dialogs still use their own colors. |
| Library | Collapsible filters, key metadata, composer sorting, 40-row pages, browser imports, folder scanning, copy link and three preview modes | The captured catalog had 242 arrangements of 226 pieces. This fork includes 17 existing MIDI files. No new catalog music was downloaded. Keys are populated only where the parser reports one. Older imports may lack this metadata. Arrangement grouping remains open. |
| Player and editor | Theme-aware controls, countdown, hand selection, shared-link saving, track timelines, key signature, solo and mute | Synth output, timing under load and complex scores need additional comparison. |
| Sheet Hero | Scrolling single or double staff, fixed clefs, meter, beams, rests, ties, sustained notes, pitch colors and optional lower piano roll | Missing key signatures are estimated for playback. Complex voices, tuplets, ornaments, enharmonic spelling and spacing can differ from the live player. |
| Mobile | Library selection, Play and Edit song, return navigation, practice controls, Free Play keyboard range and instrument picker | Tested in a phone viewport. Physical MIDI devices and touch hardware remain unverified. |
| Score | Paged treble and bass notation, cursor, seeking, labels, transposition, hand colors and view switching | Engraving uses a sixteenth-note grid and inferred hand and chord grouping. Complex voices, ties across bars, pickups, enharmonic spellings, tuplets and ornaments may differ. |
| Imports | MIDI, partwise MusicXML, MXL, ABC and standalone LilyPond sources. LilyPond conversion and MusicXML download run in the browser. | Direct import uses the first ABC tune or LilyPond score. The converter accepts selected .ly and .ily files, including folders with relative paths. The separate library importer expects standalone files. The converter exposes individual score outputs. |
| Practice | Per-bar accuracy, best scores retained by hand and transpose, bar navigation, result notices and progress in the library | Local browser storage only. The Library counts a bar once it reaches at least 90% at full speed or faster, across hands and transpositions. This rule is inferred from the public example. Historical attempts lack speed data. |
| Jam | Solo play, create, join, share, participant volume, host removal, recording inputs, room-server fallback | A separate Bun service. Production rooms are incompatible. Two-tab checks observed both direct and room-server connections on separate runs. Cross-network performance and hardware MIDI remain unverified. |

## Repeatable checks

```sh
bun run check-types
bun run check-fmt
bun test
bun run test:browser
```

Build first for the browser suite. Set CHROMIUM_PATH to an installed Chromium executable or install a matching Chromium using Playwright Core. The suite starts its own local server on port 4716, restricts HTTP requests to that origin, exercises the built UI, and writes screenshots under `build/`. It covers theme persistence, all bundled previews, key filtering, uploads, shared links, track setup, multi-file and pasted conversions, paging, mobile navigation, instrument selection, Sheet Hero scrolling, pitch colors, split view persistence, practice persistence, two-player note exchange and host removal. Headless Chromium can deny wake lock. The test checks note events, not audible playback.

For this worktree, the production build was made with `node_modules/.bin/react-router build` using already-present soundfonts. The browser suite used a local headless Chromium executable.
