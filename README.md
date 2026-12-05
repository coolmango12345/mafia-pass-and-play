# Mafia Pass-and-Play

A Mafia (Werewolf) party game for 4 to 15 players sharing one phone. The app acts as the moderator. It runs entirely in the browser, with no server and no accounts.

`index.html` is the complete game in one self-contained file. To play, open it in any phone or desktop browser, or host it anywhere that serves static files.

## How a round works

1. **Setup.** Add player names, or use a quick-fill preset. Set role counts by hand or tap Auto-balance. The list order is the order the phone is passed around the circle.
2. **Role reveal.** Before each turn, a blank "Pass the phone to [name]" screen appears. Each player then sees their role privately. Mafia members also see who their teammates are.
3. **Night.** Every living player takes a turn with the phone, so no one can tell who has a power.
   - **Mafia:** While two or more Mafia are alive, each casts 2 votes, and can put both on one player. The player with the most votes is killed. If there is a tie, the phone goes around once more, and each Mafia member gives 1 vote to one of the tied players. If it is still tied, no one is killed. A lone surviving Mafia member simply picks one target.
   - **Doctor:** Protects one player. Self-protection is allowed. An optional rule stops the Doctor protecting the same person two nights in a row.
   - **Detective:** Investigates one player and immediately sees MAFIA or NOT MAFIA.
   - **Villager, Hunter, Joker:** Leave an anonymous suspicion note.
   - Every night turn has a minimum hold before Done unlocks. The default is 5 seconds and can be changed under House rules, Advanced.
4. **Morning.** The phone goes in the middle. The app reveals who died, or says that no one did. It also shows an anonymous night recap and the "town mood" from the suspicion notes.
5. **Day.** A discussion timer with Pause, +30s and Skip, plus a list of who is alive and who has been eliminated.
6. **Vote.** Either a group decision on one screen, or a secret ballot passed around the circle. Ties go back to the group.
7. **Win check.** The town wins when no Mafia remain. The Mafia wins when they equal or outnumber everyone else. The Joker wins alone if voted out by day. The game over screen shows every role and a night-by-night game log.

### Special roles

- **Hunter (town):** When the Hunter dies, by night or by vote, they publicly pick one player to take down with them.
- **Joker (solo):** Wins if the town votes them out. Being killed at night does not count.

### Options

- Reveal roles on elimination
- Discussion length
- Vote mode
- Night recap
- Vibration at the end of each turn (Android only)
- Narrator voice, off by default. It uses the device's own speech voices and prefers deep male voices with a slower rate.

Player names and settings are remembered in the browser.

## Building

The source is a single React component, `src/App.jsx`, styled with Tailwind CSS and using lucide-react icons. The build bundles React, the icons and the generated CSS into one `index.html`, so the page needs nothing from a CDN.

```sh
npm install
npm run build   # writes index.html
```

| File | Purpose |
| --- | --- |
| `src/App.jsx` | The whole game: state, rules and screens |
| `src/main.jsx` | Mounts the app |
| `src/in.css` | Tailwind entry |
| `template.html` | Page shell: fonts, noir background, meta tags |
| `build.mjs` | Runs esbuild and Tailwind, then inlines both into `index.html` |
