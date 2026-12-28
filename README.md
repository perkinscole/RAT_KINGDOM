# Rat Kingdom

Couch co-op rat slaughter for one to four knights on one screen. It runs in a browser from your own computer. This is step 1: one arena with endless waves.

## Play

You need [Node.js](https://nodejs.org) 18 or newer. There is nothing else to install.

- **Mac:** double-click `Play.command`.
- **Anything else:** run `npm start` in this folder.

| | Move | Attack | Spin | Dodge |
|---|---|---|---|---|
| Controller | Left stick | X or R2 | Y or R1 | A or B |
| Keyboard + mouse | WASD | Left click or J | Right click or K | Space |
| Second keyboard player | Arrows | `,` | `.` | `/` |

`Enter` or Start begins. In the lobby, `B` adds a bot and `Backspace` removes the last player. `Esc` pauses, `M` mutes.

Stand next to a fallen knight to revive them. Dodge to shake off babies. Hit a red keg, then leave.

## Art

The rat models, music and creature sounds are **not in this repository**, because their licences do not allow sharing them or came without one. The game reads them from the folder that contains `Characters`: either the folder this one sits in, `./art`, or wherever `ART_DIR` points. Without them it uses stand-in rats and made-up sounds.

Included here: `public/assets/knight.glb`, cut down from the [Quaternius](https://quaternius.com) Universal Animation Library (CC0), and [three.js](https://threejs.org) (MIT). Everything else you see, including the armour, town and gore, is made in code.

## Code

| File in `public/src` | What it does |
|---|---|
| `game.js` | Rules: knights, rats, waves, pickups. Tune the `RATS` table to change difficulty |
| `rats.js` | Draws the horde, and cuts rats in half |
| `gore.js` | Blood, body parts, stains, lens splatter |
| `knight.js` | Knight armour and animation |
| `world.js` | The town square |
| `input.js` | Controllers, keyboard, bots |
| `audio.js`, `hud.js`, `main.js` | Sound, on-screen display, startup and menus |
