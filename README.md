# HEKKEN: King of Iron Paw

A parody 3D arena fighter prototype. Ten dogs, one cat, and one software engineer who has been replaced by AI and is doing their best to pass as a dog. Everybody fights on all fours.

It runs in a browser, installs to a tablet's home screen, and plays with no internet once installed.

| Fighter | Breed | Style | Ultimate EX |
| --- | --- | --- | --- |
| Kazoomi Mishiba | Shiba Inu | Mishiba-style Karate | Mishiba Family Tradition |
| Pawl Phoenix | Standard Poodle | Integrated Grooming Arts | A Sidecar Named Desire |
| Sub-Woofer | Siberian Husky | Lin Kuei-nine | Absolute Zero Bass |
| Scorgion | Pembroke Welsh Corgi | Low-Clearance Ninjutsu | Nature Abhors a Vacuum |
| Woof Hawkfield | English Bulldog | Pro Wrestling (Heavy Breathing) | The Big Nap |
| Software Engineer replaced by AI | Dog (self-reported) | Agile (allegedly) | Stack Overflow |

These six are locked in the kennels at the vet. You can hear them from the ring.

| Fighter | Breed | Style | Ultimate EX | Let them out |
| --- | --- | --- | --- | --- |
| Johnny Caged | Beagle | Stage Combat (Method) | That's a Wrap | Win a match at the vet |
| Marshall Paw | Dalmatian | Jeet Kune Dog | 101 Hits | Score 21 or more at the dog show |
| Liu Fang | Golden Retriever | Shaolin Fetch | Meteor Fetch | Win a match in the dog park |
| Lei Wulooong | Dachshund | Drunken Sausage Fist | The Looong Goodbye | Win a match in the pet food aisle |
| Yappimitsu | Chihuahua | Manji Purse Ninjutsu | Ten Thousand Toothpicks | Win a round with an Ultimate EX |
| Kittana | Cat (uninvited) | Ten Thousand Years of Spite | Gravity Check | Let the other five out |

Finishing Arcade mode also frees one. In a hurry? **Options → Locked fighters** opens every cage.

| Stage | Rule |
| --- | --- |
| Mishiba Garden | Endless arena, no walls |
| The Tub | Ring out: knock them into the bath |
| Open-Plan Office (Vacated) | Walls: splat them on the cubicles |
| Overnight at the Vet | Walls: a boarding room full of barking kennels |
| Best in Show | Ring out: knock them into the flower beds. Three judges score every match out of 10 |
| Dog Park in Fall | Endless arena, no walls |
| Aisle 9: Pet Food | Walls: splat them on the shelves |

At the dog show, Lady Barkworth rewards effort and flair, Sir Reginald accuracy and guarding, and Countess Purr variety, Ultimates and being a cat. Staying healthy pleases all three. Even the loser gets scored.

## Put it on a tablet

Installing needs a web address that starts with `https://`. GitHub Pages is the simplest:

1. In this repository open **Settings → Pages**.
2. Under **Build and deployment** choose **Deploy from a branch**, pick the branch that holds the game and the folder **/ (root)**, then **Save**.
3. After a minute or two the page shows the address, `https://<owner>.github.io/<repository>/`. Open it on the tablet.
   - **iPad (Safari):** Share → *Add to Home Screen*.
   - **Android (Chrome or Edge):** menu → *Install app*, or use *Install* in the game's main menu.
4. Wait for **Saved for offline play** on the title screen (about 23 MB). From then on it works in airplane mode.

To try it on a computer, serve the folder and open the address it prints:

```bash
python3 -m http.server 8000
```

## Controls

Any gamepad the browser recognises works, by USB or Bluetooth. Press a button to wake it. Every button can be changed in **Options → Gamepad setup**.

| | Gamepad (Xbox / PlayStation) | Keyboard, player 1 | Keyboard, player 2 |
| --- | --- | --- | --- |
| Move | d-pad or left stick | WASD | arrows |
| Left paw / right paw | X / Y (□ / △) | U / I | Num 4 / 5 |
| Left kick / right kick | A / B (✕ / ○) | J / K | Num 1 / 2 |
| HECK! special | RB (R1) | L | Num 6 |
| EX special | RB + RT (R1 + R2), or L3 | H | Num 9 |
| Ultimate EX | RB + LB (R1 + L1), or R3 | Y | Num + |
| Grab | LB (L1) | O | Num 3 |
| Guard | RT (R2), or hold back | Space | Num 0 |
| Sidestep | LT (L2), or tap up / down | E | Num . |
| Pause | Start | P or Esc | |

Every fighter has three grades of special move:

- **HECK! special:** free. It changes with forward or down held.
- **EX special:** a stronger version of the same three. Costs one bar of the EX meter under your health.
- **Ultimate EX:** needs all three bars and empties them. If it lands, enjoy the show.

The meter fills as you hit, block and get hit, and carries over between rounds. On a tablet the EX button lights up when you have a bar, and the ULTIMATE button appears when the meter is full.

When the announcer says *Finish them*, get close and press HECK!, or finish with an Ultimate EX if the meter is full. The full list is under **Move list**.

Two players: two gamepads, or one gamepad and the touchscreen or arrow keys.

**Options → Graphics** goes from *Next-gen 2001* and *Remastered* down to *Home console 1996*. If a device cannot keep up, the game drops floor reflections first, then resolution.

The keyboard list is also in the game, under **Options → Keyboard controls**.

## For developers

There is no build step: plain ES modules, three.js in `vendor/`, every stage and texture generated in code.

- `js/sim.js` fight engine, 60 steps a second, no graphics, same inputs give the same fight. `js/ai.js`, `js/data.js` CPU and moves. `js/judge.js`, `js/unlock.js` dog show scores and who gets freed.
- `js/rig.js`, `js/pose.js`, `js/models.js` four-legged skeleton, animation, model loading.
- `js/render.js`, `js/kit.js`, `js/fx.js`, `js/view.js` renderer, scenery tools, effects, camera. `js/arenas.js` lists the stages: the first three are in `js/stages.js`, the others in `js/stage-*.js`.
- `js/ults.js`, `js/ultfx.js` the twelve Ultimate EX scenes. `js/sitter.js` the seated judges.
- `js/main.js`, `js/input.js`, `js/audio.js`, `js/lobby.js` menus, controllers, synthesised sound, character select.

| After changing | Run |
| --- | --- |
| `tools/sculpt/` (fighters, judges) | `node tools/build-models.mjs [id …]`, then `node tools/make-art.mjs` |
| the dog show audience | `node tools/make-crowd.mjs` |
| stages or lighting | `node tools/make-art.mjs` (menu pictures and icons) |
| announcer lines | `tools/make-voice.sh` (needs flite, sox, ffmpeg) |
| **any** game file | `node tools/build-sw.mjs`, or installed copies will not update |

```bash
node --test tests/*.test.mjs
```

```bash
NODE_PATH=$(npm root -g) node tests/browser.mjs
```

The second command plays the game in Chromium through Playwright: gamepads, touch, arcade mode and offline. `node tests/balance.mjs` runs CPU against CPU for win rates. `tools/fight.html`, `tools/ult.html`, `tools/gallery.html` and `tools/turn.html` are viewers for fights, Ultimates, poses and models.

## Credits

three.js (MIT, `vendor/`). Kanit and Teko fonts (SIL Open Font License, `fonts/`). Announcer synthesised with flite. A parody: not connected with Bandai Namco, Warner Bros., NetherRealm, Sega or Koei Tecmo.
