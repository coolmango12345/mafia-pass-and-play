# Mafia Pass-and-Play

A pass-and-play Mafia party game for one phone and 4 to 15 players. The app is the moderator. Players take turns with the phone at night, then everyone argues, votes and tries to find the Mafia before they take over the town.

**Play it:** https://coolmango12345.github.io/mafia-pass-and-play/

## How to play

1. Add the players' names in the order you are sitting. Set the role counts, or tap Auto-balance, then choose the house rules and tap Deal roles and start.
2. Pass the phone around. Each player taps to see their role privately, then hides it and passes on. Mafia members also see who their teammates are.
3. **Night.** The phone goes to every living player in turn, so no one can tell who has a power.
   - **Mafia:** While two or more Mafia are alive, each casts 2 votes, and both can go on one player. The player with the most votes is killed. If there is a tie, the phone goes around once more and each Mafia member gives 1 vote to one of the tied players. If it is still tied, no one dies. A lone surviving Mafia member simply picks one target.
   - **Doctor:** Protects one player, and may choose themselves. A house rule can stop the Doctor protecting the same person two nights in a row.
   - **Detective:** Investigates one player and sees MAFIA or NOT MAFIA.
   - **Villager, Hunter and Joker:** Leave an anonymous suspicion note.
4. **Morning.** Put the phone in the middle. The app reveals who died, or says that no one did. It also shows an anonymous night recap, such as "The Doctor saved a life tonight", and the town mood from the suspicion notes.
5. **Day.** Discuss against the timer, then vote someone out, either as a group on one screen or with a secret ballot passed around. Ties go back to the group.
6. Keep playing nights and days. The town wins when every Mafia member is out. The Mafia wins when they equal or outnumber everyone else. The game over screen shows every role and a night-by-night game log, and Play Again keeps the same players.

**Special roles**
- **Hunter (town):** When the Hunter dies, by night or by vote, they take one player down with them, chosen in front of everyone.
- **Joker (plays alone):** Wins at once if the town votes them out. Being killed at night does not count.

**House rules:** reveal roles on elimination, discussion length, vote mode, night recap, vibration at the end of each turn (Android only) and a narrator voice, which is off by default. Under Advanced you can set how long each night turn holds the phone before Done unlocks. The default is 5 seconds. Names and settings are remembered on the phone.

## Building it yourself (optional)

You only need this to work on the game's code on a computer. Requires [Node.js](https://nodejs.org) 18 or newer.

```sh
npm install        # once, to download the tools
npm run build      # builds dist/index.html, the whole game in one file
npm run preview    # builds, then serves it at a local address to try in a browser
```

`dist/index.html` is completely self-contained, so you can also open it directly or send it to someone.

## Project layout

| Path | What it is |
| --- | --- |
| `src/App.jsx` | The game itself (React): rules, roles and every screen. |
| `src/main.jsx` | Starts the app. |
| `src/input.css`, `tailwind.config.js` | Styles (Tailwind CSS) and the noir background. |
| `scripts/build.js` | Builds everything into `dist/index.html`. |
| `.github/workflows/deploy.yml` | Rebuilds and publishes the game to GitHub Pages on every change. |

If the live game does not update after a change, open the **Actions** tab. A red cross means the build failed, and you can click it to see the reason.

## Undoing a change

Every change is saved in the history, so nothing is ever lost. On the repository page, open **Commits**, pick the version you want, and copy the old file contents back, or run `git revert <commit>` on a computer. The game republishes automatically.
