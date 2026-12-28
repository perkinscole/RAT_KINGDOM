# Rat Kingdom

Couch co-op rat slaughter for one to four knights on one screen. It runs in a browser from your own computer. One arena so far, with endless waves.

## Play

You need [Node.js](https://nodejs.org) 18 or newer. There is nothing else to install.

- **Mac:** double-click `Play.command`.
- **Anything else:** run `npm start` in this folder.

| | Move | Attack | Spin | Dodge |
|---|---|---|---|---|
| Controller | Left stick | X or R2 | Y or R1 | A or B |
| Phone | Left thumb | Attack | Spin | Dodge |
| Keyboard + mouse | WASD | Left click or J | Right click or K | Space |
| Second keyboard player | Arrows | `,` | `.` | `/` |

`Enter` or Start begins. In the lobby, `B` adds a bot and `Backspace` removes the last player. `Esc` pauses, `M` mutes.

Stand next to a fallen knight to revive them. Dodge to shake off babies. Hit a red keg, then leave.

## Phones as controllers

Scan the code in the lobby, or on the pause screen to join mid-fight. There is no app to install.

- The phone must be on the same Wi-Fi as the computer. Guest and school networks often stop devices from seeing each other. A phone hotspot that the computer joins works instead.
- The first time, macOS may ask whether Node may accept incoming connections. Choose Allow.
- If the page doesn't load, the computer may be on two networks. Click the code to try the other one.
- If a phone locks or drops out, it gets its knight back when it reconnects within 25 seconds.

Other devices on the Wi-Fi can open only the controller page, not the game or your art, and joining needs the code, which changes each time the game starts.

## Art

The rat models, music and creature sounds are **not in this repository**, because their licences do not allow sharing them or came without one. The game reads them from the folder that contains `Characters`: either the folder this one sits in, `./art`, or wherever `ART_DIR` points. Without them it uses stand-in rats and made-up sounds.

Included here: `public/assets/knight.glb`, cut down from the [Quaternius](https://quaternius.com) Universal Animation Library (CC0), and [three.js](https://threejs.org) and [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (both MIT). Everything else you see, including the armour, town and gore, is made in code.

## Code

| File in `public/src` | What it does |
|---|---|
| `game.js` | Rules: knights, rats, waves, pickups. Tune the `RATS` table to change difficulty |
| `rats.js` | Draws the horde, and cuts rats in half |
| `gore.js` | Blood, body parts, stains, lens splatter |
| `knight.js` | Knight armour and animation |
| `world.js` | The town square |
| `input.js` | Controllers, keyboard, bots |
| `phones.js` | The QR code, and messages from phones. The other end is `public/phone.js`, and `relay.js` sits between them |
| `audio.js`, `hud.js`, `main.js` | Sound, on-screen display, startup and menus |
