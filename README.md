# Rat Kingdom

Co-op rat slaughter for one to four knights, on one screen or over the internet. It runs in a browser, from its own website or from your own computer.

- **Story, chapter one:** The Outskirts. Save the turnip farmers, guard a nervous carpenter, get people out of a burning barn, and beat the rat that stole the chapel bell.
- **Story, chapter two:** The City. Fetch families from behind the red doors and walk them to your Order's hall, shut the drains, push a cart of cheese and gunpowder, and meet the Lord Mayor.
- **Story, chapter three:** The Castle. Cut the drawbridge down, break the castle staff out of their cages, carry fire through a dark hall, and stop the Queen Mother laying eggs.
- **Story, chapter four:** The Rat King. Tip boiling soup on rats climbing the wall, untie three big rats the hard way, and fight King Gnawbert the Last at the top of the tower.
- **Horde:** hold the town square against endless waves.

In the story, falling sends you back to the start of the current stretch, not the whole chapter.

## Play on the website

Open the site ([Cole's](https://rat-kingdom.onrender.com)), and choose **Play or host a game**. Nothing to install, and nobody else's computer has to be on. The lobby shows a five-letter code. Friends open the same site and type the code, or use the link you copy from the lobby. Anyone can host, and several games can run at once.

The game runs in the host's browser, so the host needs a reasonable computer or a fairly new phone and has to keep the game's tab in front. When the host leaves, the game ends.

Any of these works:

- **Phones only.** One person opens the site on a phone, chooses **Play or host a game**, and plays on that phone. Friends join on theirs by code, link or QR code.
- **A TV or computer as the shared screen.** Open the game there. People in the room scan the code and choose **Controller only**, and friends elsewhere can still join.
- **A mix.** Everybody can pick for themselves.

Hosting on a phone uses simpler lighting, and uses a lot of battery. If that phone locks or switches to another app, the game waits for it.

The website has no licensed art. Its small rats and creature sounds are made in code. Everything else is the same.

## Play from your own computer

This way uses your own art folder: the original rat models, sounds, music and opening movie.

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

`Enter` or Start begins. In the lobby, left and right choose your knight, up and down change the mode (phones have buttons for both), `B` adds a bot and `Backspace` removes the last player. `Esc` pauses, and you can change knight there too. `M` mutes. The pause screen also has a button (`O`) for outlines: everyone, rats only, or off. The host's choice shows on every screen in the game.

### Combinations

| Move | How | What it does |
|---|---|---|
| Skewer | Dodge, then attack | Dash through a line of rats |
| Bonk | Block, then attack | Shoves them back, and knocks helmets off |
| Punt | Attack, attack, spin | Kicks rats into other rats |
| Meat Grinder | Attack three times, then spin | A long spin you can steer |
| Rat Smoothie | Two knights spin side by side | A whirlpool of rats |
| Thunderclap | Two full power attacks together | Flattens everything near you both |
| Rat Tennis | Hit a rat your friend has punted | It goes off like a bomb |

Punt and Meat Grinder need the hits before them to land. The list is on the pause screen too.

### Power-ups

Rats drop them, and long runs of kills earn them (the first at 15 in a row): ale (speed), the big sword, the crossbow, a gold breastplate (three free hits), a dragon pepper (swing to breathe fire), garlic (rats near you slow down and suffer), a cold wind (frozen rats shatter), and a gang of cats, who run in and eat the rats.

### Rats

Any rat can be a plain street rat, Scarred (red headband: faster and tougher), Ironclad (helmet: quick hits bounce off) or Plagued (bursts when it dies). Higher ranks turn up in later waves and chapters, along with powder rats, which explode, spitters, whose spit can be sent back with a well-timed block, and captains, who make the rats around them faster.

There are eight knights to choose from. Hayleigh fights with a poleaxe. When Samanthild or Kerrinwald picks up a crossbow, they shoot arrows or spells instead.

Stand next to a fallen knight to revive them. Dodge to shake off babies. Hit a red keg, then leave.

## Phones

Scan the code in the lobby, or on the pause screen to join mid-fight. There is no app to install.

- **Join** shows the game and the buttons on the phone, so nobody needs a TV. **Controller only** is for when you can see a big screen.
- When anyone is watching on a phone, the shared picture comes closer, outlines get thicker, and blood on the ground dries sooner.
- iPhones are reminded to hide Safari's toolbar, which makes the picture bigger.
- When you play from your own computer, the phone must be on the same Wi-Fi as the computer. Guest and school networks often stop devices from seeing each other. A phone hotspot that the computer joins works instead.
- The first time, macOS may ask whether Node may accept incoming connections. Choose Allow.
- If the page doesn't load, the computer may be on two networks. Click the code to try the other one.
- If a phone locks or drops out, it gets its knight back when it reconnects within 25 seconds.

Other devices on the Wi-Fi can open only the page for watching and playing along, not the game's files or your art, and joining needs the code, which changes each time the game starts.

## Friends on the internet

Click **Play with friends online** in the lobby or on the pause screen, wait for it to say it is ready, then click again to copy the link and send it. Friends open it in a browser with nothing to install. They see and hear your game live, and play with:

- **Their phone,** by scanning the code shown on their own screen and choosing **Controller only**. Several people in one room can do this.
- **Only a phone,** by opening the link on it. The game and the buttons are both on the phone.
- **A keyboard and mouse, or controllers.** They press Space or a controller button to join.

Four knights is still the limit, counting everyone, and up to four screens can watch. People at your place can play in all the usual ways at the same time.

- Your computer runs the game and sends the picture, so keep the game window in front. Allow about 5 Mbit/s of upload for one friend, and 3.5 for each if there are more. A cable or strong Wi-Fi helps.
- Anyone who has the link can join, so send it only to friends.
- The picture goes straight from your computer to your friend's.
- Some work, school and mobile networks block that direct picture. Trying another network usually fixes it. If you have a TURN server, put it in `ICE_SERVERS` as JSON, in the form `RTCPeerConnection` takes.

Friends can reach the viewing page and the phone controller, nothing else. The game files and the art folder stay on your computer.

### Your own website

`render.yaml` puts the game on [Render](https://render.com), on the free plan.

1. Open [this setup page](https://render.com/deploy?repo=https://github.com/perkinscole/RAT_KINGDOM), sign in, and create the service.
2. The address it gives you, like `https://rat-kingdom.onrender.com`, is the game. New versions go live when they reach `main`.

A free service sleeps after 15 quiet minutes and takes about a minute to wake. Render's free plan includes 5 GB of traffic a month, and a first visit to the game uses roughly 17 MB, so about 300 new players a month. Watching a friend's game uses almost none, because the video doesn't go through the site.

A game on your own computer can use the site for its link too: put the address in a file called `door.txt` in this folder. **Play with friends online** then gives the same link every time. To get a new link, delete `.helper/door-secret`.

### Without a website

With no `door.txt`, or if the site doesn't answer, the game makes a temporary link that works until you close it. The first time, it downloads Cloudflare's `cloudflared` program (about 20 MB) into `.helper` and checks it. It uses a free Cloudflare quick tunnel, which has no uptime guarantee and is slow to switch on at the moment, often 5 to 20 minutes, so ask for it early.

## Art

The rat models, music and creature sounds are **not in this repository**, because their licences do not allow sharing them or came without one. The game reads them from the folder that contains `Characters`: either the folder this one sits in, `./art`, or wherever `ART_DIR` points. Newer versions of the knights in `Characters/Web Characters/models` are used in place of the ones in `public/assets/knights`. Without the folder, and on the website, it uses small rats, sounds and music made in code. The big rats are always made in code.

The voices in `public/assets/voices` were made with [ElevenLabs](https://elevenlabs.io). `tools/voices.txt` holds the acting directions for each line. After changing dialogue, run `tools/voices.py` with your key in `ELEVENLABS_API_KEY` to record the new lines, and never put the key in a file here. A line with no recording still shows as text.

Included here: Cole's eight knight models in `public/assets/knights`, on the Quaternius rig and motions (CC0), `public/assets/knight.glb`, cut down from the [Quaternius](https://quaternius.com) Universal Animation Library (CC0), and [three.js](https://threejs.org) and [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (both MIT). Everything else you see, including the armour, town and gore, is made in code.

## Code

| File in `public/src` | What it does |
|---|---|
| `game.js` | Rules: knights, rats, townspeople, waves, pickups. Tune the `RATS` table to change difficulty |
| `moves.js` | Combinations, alone and together |
| `powers.js` | Power-ups, and how often each one turns up (`LOOT`) |
| `cats.js` | The cats: how they look, hunt and eat |
| `ranks.js` | Levels of rat (`RANKS`), the rats with jobs, when each starts to appear (`muster`), and what they wear |
| `rats.js` | Draws the horde, and cuts rats in half |
| `sculpt.js` | The big rats, made entirely in code: the brute, the Dinner Bell and the Lord Mayor. Also the small rats used when there is no art folder |
| `lobby.js` | Where the knights stand while people choose one |
| `ratking.js` | The Rat King, who stands like a man, so he uses the knights' skeleton. He turns up at the end of chapter three and is the last boss of chapter four |
| `gore.js` | Blood, body parts, stains, lens splatter |
| `story.js` | Runs story mode: checkpoints, speech, followers, and the words the chapter scripts are written in |
| `chapter1.js`, `chapter2.js`, `chapter3.js`, `chapter4.js` | The chapters. Each stretch is a script you can read top to bottom, dialogue included |
| `outskirts.js`, `city.js`, `keep.js`, `tower.js` | The scenery of each chapter |
| `layouts.js` | The clutter in every place: what stands where, what can be smashed, where the crows sit. Add a line to a list to add a thing |
| `scenery.js` | The parts `layouts.js` uses: carts, graves, grass, mist and birds, and the things you can hit (crates, beehives, oil lamps, chandeliers, wall crossbows) |
| `body.js`, `knight.js` | The shared animated body, and the knights |
| `folk.js` | Townspeople, story characters and the Piper: sculpted, with faces that blink and talk. The models are `public/assets/people.*`, made by `tools/film/gamefolk.py` and `packfolk.py` (Blender's Python module) |
| `surface.js` | What things are made of: wood, stone, plaster, slate, iron, wet cobbles, water and carpets. The pictures are painted by `tools/film/textures.py` |
| `look.js` | Film look: shaded corners, glow, colour grading, sky, moon, flames, sparks and smoke. It drops the finer effects one at a time if the computer falls behind |
| `world.js` | Lights, building parts, and the town square |
| `input.js` | Controllers, keyboard, bots |
| `handy.js` | Hosting on a phone: thumb controls and menus, and a lighter load |
| `phones.js` | The QR code, and messages from phones. The other end is `public/phone.js`, and `relay.js` sits between them |
| `online.js`, `mirror.js` | Friends elsewhere: live video and sound, a sharp copy of the on-screen words, and their button presses. The other end is `public/friend.js`. In the main folder, `online.js` gets the link, `door.js` and `site.js` are the website, `tunnel.js` makes the temporary link, and `room.js` passes messages for all of them |
| `public/assets/film/` | The Lil Bro Games logo film, shown first everywhere, and the opening movie for the website. |
| `movie.js` | The opening movie: 17 shots built from the game's own knights, rats and houses, timed to the sound of the original teaser. Skipped if the teaser is not in the art folder. If a rendered `Opening_Movie.mp4` is next to the teaser, that is shown instead (`tools/film/shots.py` renders it, `tools/film/edit.py` cuts it together) |
| `public/assets/sound/` | Cole's own music and sounds, for the website |
| `band.js` | Music made in code, for when no recording can be loaded |
| `audio.js`, `hud.js`, `main.js` | Sound, on-screen display, startup and menus |
