# Rat Kingdom

Couch co-op rat slaughter for one to four knights on one screen. It runs in a browser from your own computer.

- **Story, chapter one:** The Outskirts. Save the turnip farmers, guard a nervous carpenter, get people out of a burning barn, and beat the rat that stole the chapel bell.
- **Story, chapter two:** The City. Fetch families from behind the red doors and walk them to your Order's hall, shut the drains, push a cart of cheese and gunpowder, and meet the Lord Mayor.
- **Story, chapter three:** The Castle. Cut the drawbridge down, break the castle staff out of their cages, carry fire through a dark hall, and stop the Queen Mother laying eggs.
- **Story, chapter four:** The Rat King. Tip boiling soup on rats climbing the wall, untie three big rats the hard way, and fight King Gnawbert the Last at the top of the tower.
- **Horde:** hold the town square against endless waves.

In the story, falling sends you back to the start of the current stretch, not the whole chapter.

## Play

You need [Node.js](https://nodejs.org) 18 or newer. There is nothing else to install.

- **Mac:** double-click `Play.command`.
- **Anything else:** run `npm start` in this folder.

| | Move | Attack | Block | Spin | Dodge |
|---|---|---|---|---|---|
| Controller | Left stick | X or R2 | L1 or L2 | Y or R1 | A or B |
| Phone | Left thumb | Attack | Block | Spin | Dodge |
| Keyboard + mouse | W A S D | Left click or J | Left Shift or L | Right click or K | Space |
| Second keyboard player | Arrows | `,` | Right Shift or ' | `.` | `/` |

Tap attack for quick hits. Hold it to charge a power attack, and let go to land it: it flattens small rats and staggers brutes. Hold block to face the nearest danger and stop bites. Each one wears the block down (it turns red), and when it is gone your knight is left open for a moment. A block raised at the last instant costs nothing and stuns the rat.

`Enter` or Start begins. In the lobby, left and right choose your knight, up and down change the mode (phones have buttons for both), `B` adds a bot and `Backspace` removes the last player. `Esc` pauses, and you can change knight there too. `M` mutes.

There are eight knights to choose from. Hayleigh fights with a poleaxe. When Samanthild or Kerrinwald picks up a crossbow, they shoot arrows or spells instead.

Stand next to a fallen knight to revive them. Dodge to shake off babies. Hit a red keg, then leave.

## Phones as controllers

Scan the code in the lobby, or on the pause screen to join mid-fight. There is no app to install.

- The phone must be on the same Wi-Fi as the computer. Guest and school networks often stop devices from seeing each other. A phone hotspot that the computer joins works instead.
- The first time, macOS may ask whether Node may accept incoming connections. Choose Allow.
- If the page doesn't load, the computer may be on two networks. Click the code to try the other one.
- If a phone locks or drops out, it gets its knight back when it reconnects within 25 seconds.

Other devices on the Wi-Fi can open only the controller page, not the game or your art, and joining needs the code, which changes each time the game starts.

## Art

The rat models, music and creature sounds are **not in this repository**, because their licences do not allow sharing them or came without one. The game reads them from the folder that contains `Characters`: either the folder this one sits in, `./art`, or wherever `ART_DIR` points. Newer versions of the knights in `Characters/Web Characters/models` are used in place of the ones in `public/assets/knights`. Without the folder it uses stand-in small rats and made-up sounds. The big rats are made in code, so they always look right.

The voices in `public/assets/voices` are placeholders made with [Kokoro](https://github.com/hexgrad/kokoro), an open speech model (Apache 2.0). After changing dialogue, run `tools/voices.py` to record the new lines. A line with no recording still shows as text.

Included here: Cole's eight knight models in `public/assets/knights`, on the Quaternius rig and motions (CC0), `public/assets/knight.glb`, cut down from the [Quaternius](https://quaternius.com) Universal Animation Library (CC0), and [three.js](https://threejs.org) and [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (both MIT). Everything else you see, including the armour, town and gore, is made in code.

## Code

| File in `public/src` | What it does |
|---|---|
| `game.js` | Rules: knights, rats, townspeople, waves, pickups. Tune the `RATS` table to change difficulty |
| `rats.js` | Draws the horde, and cuts rats in half |
| `sculpt.js` | The big rats, made entirely in code: the brute, the Dinner Bell and the Lord Mayor |
| `lobby.js` | Where the knights stand while people choose one |
| `ratking.js` | The Rat King, who stands like a man, so he uses the knights' skeleton. He turns up at the end of chapter three and is the last boss of chapter four |
| `gore.js` | Blood, body parts, stains, lens splatter |
| `story.js` | Runs story mode: checkpoints, speech, followers, and the words the chapter scripts are written in |
| `chapter1.js`, `chapter2.js`, `chapter3.js`, `chapter4.js` | The chapters. Each stretch is a script you can read top to bottom, dialogue included |
| `outskirts.js`, `city.js`, `keep.js`, `tower.js` | The scenery of each chapter |
| `body.js`, `knight.js` | The shared animated body, and the knights |
| `folk.js` | Townspeople, story characters and the Piper: sculpted, with faces that blink and talk. The models are `public/assets/people.*`, made by `tools/film/gamefolk.py` and `packfolk.py` (Blender's Python module) |
| `surface.js` | What things are made of: wood, stone, plaster, slate, iron, wet cobbles, water and carpets. The pictures are painted by `tools/film/textures.py` |
| `look.js` | Film look: shaded corners, glow, colour grading, sky, moon, flames, sparks and smoke. It drops the finer effects one at a time if the computer falls behind |
| `world.js` | Lights, building parts, and the town square |
| `input.js` | Controllers, keyboard, bots |
| `phones.js` | The QR code, and messages from phones. The other end is `public/phone.js`, and `relay.js` sits between them |
| `movie.js` | The opening movie: 17 shots built from the game's own knights, rats and houses, timed to the sound of the original teaser. Skipped if the teaser is not in the art folder. If a rendered `Opening_Movie.mp4` is next to the teaser, that is shown instead (`tools/film/shots.py` renders it, `tools/film/edit.py` cuts it together) |
| `audio.js`, `hud.js`, `main.js` | Sound, on-screen display, startup and menus |
