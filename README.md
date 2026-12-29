# HEKKEN: King of Iron Paw

A parody 3D arena fighter prototype. Five dogs, one software engineer who has been replaced by AI and is doing their best to pass as a dog. Everybody fights on all fours.

It runs in a browser, installs to a tablet's home screen, and plays with no internet once installed.

| Fighter | Breed | Style |
| --- | --- | --- |
| Kazoomi Mishiba | Shiba Inu | Mishiba-style Karate |
| Pawl Phoenix | Standard Poodle | Integrated Grooming Arts |
| Sub-Woofer | Siberian Husky | Lin Kuei-nine |
| Scorgion | Pembroke Welsh Corgi | Low-Clearance Ninjutsu |
| Woof Hawkfield | English Bulldog | Pro Wrestling (Heavy Breathing) |
| Software Engineer replaced by AI | Dog (self-reported) | Agile (allegedly) |

| Stage | Rule |
| --- | --- |
| Mishiba Garden | Endless arena, no walls |
| The Tub | Ring out: knock them into the bath |
| Open-Plan Office (Vacated) | Walls: splat them on the cubicles |

## Put it on a tablet

Installing needs a web address that starts with `https://`. GitHub Pages is the simplest:

1. In this repository open **Settings → Pages**.
2. Under **Build and deployment** choose **Deploy from a branch**, pick the branch that holds the game and the folder **/ (root)**, then **Save**.
3. After a minute or two the page shows the address, `https://<owner>.github.io/<repository>/`. Open it on the tablet.
   - **iPad (Safari):** Share → *Add to Home Screen*.
   - **Android (Chrome or Edge):** menu → *Install app*, or use *Install* in the game's main menu.
4. Wait for **Saved for offline play** on the title screen (about 9 MB). From then on it works in airplane mode.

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
| Grab | LB (L1) | O | Num 3 |
| Guard | RT (R2), or hold back | Space | Num 0 |
| Sidestep | LT (L2), or tap up / down | E | Num . |
| Pause | Start | P or Esc | |

HECK! does a different special with forward or down held. When the announcer says *Finish them*, get close and press HECK!. The full list is under **Move list**.

Two players: two gamepads, or one gamepad and the touchscreen or arrow keys.

**Options → Graphics** goes from *Next-gen 2001* and *Remastered* down to *Home console 1996*. If a device cannot keep up, the game drops floor reflections first, then resolution.

The keyboard list is also in the game, under **Options → Keyboard controls**.

## For developers

There is no build step: plain ES modules, three.js in `vendor/`, every stage and texture generated in code.

- `js/sim.js` fight engine, 60 steps a second, no graphics, same inputs give the same fight. `js/ai.js`, `js/data.js` CPU and moves.
- `js/rig.js`, `js/pose.js`, `js/models.js` four-legged skeleton, animation, model loading.
- `js/render.js`, `js/stages.js`, `js/kit.js`, `js/fx.js`, `js/view.js` renderer, scenery, effects, camera.
- `js/main.js`, `js/input.js`, `js/audio.js`, `js/lobby.js` menus, controllers, synthesised sound, character select.

| After changing | Run |
| --- | --- |
| `tools/sculpt/` (fighters) | `node tools/build-models.mjs [id …]`, then `node tools/make-art.mjs` |
| stages or lighting | `node tools/make-art.mjs` (menu pictures and icons) |
| announcer lines | `tools/make-voice.sh` (needs flite, sox, ffmpeg) |
| **any** game file | `node tools/build-sw.mjs`, or installed copies will not update |

```bash
node --test tests/*.test.mjs
```

```bash
NODE_PATH=$(npm root -g) node tests/browser.mjs
```

The second command plays the game in Chromium through Playwright: gamepads, touch, arcade mode and offline. `node tests/balance.mjs` runs CPU against CPU for win rates. `tools/fight.html`, `tools/gallery.html` and `tools/turn.html` are viewers for fights, poses and models.

## Credits

three.js (MIT, `vendor/`). Kanit and Teko fonts (SIL Open Font License, `fonts/`). Announcer synthesised with flite. A parody: not connected with Bandai Namco, Warner Bros., NetherRealm, Sega or Koei Tecmo.
