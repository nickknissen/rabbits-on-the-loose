# Working on Rabbits on the loose

An issue from the world editor starts with "From the world editor". Read "World editor" in `README.md` before you work on
one, and "Tests" there before you run or write tests.

## Where a change goes

- Walls, gates, signs, benches, courts, paths and other placed things or ground: `game/landmarks.js`. The `build…`
  functions place them with `put` for a thing, and `lay` or `area` for ground. A new kind of thing needs its look in
  `models` and what stops the rabbit in `bulk`.
- What the survey got wrong, such as a wall recorded as a hedge: correct it in place in `game/town/*.json`, only what the
  note is about.

## Scripts for an issue's notes

Both read the text of an issue, write to `pictures/` and explain themselves with `--help`.

- `scripts/plot_notes.py` before you change anything: the notes on a map of the data, and a list of the hedges, trees and
  things in each outline. Look for survey mistakes in the list, and run it again after the change to see that they are
  gone and that new things are inside their outlines.
- `scripts/take_pictures.py` when the change can be seen: the views of the issue before and after it, for whoever reviews.

## Tests before you offer a card

Run all the Node tests, and of `tests/browser/` only the files that have to do with the change. CI runs the whole browser
suite on every pull request. Say in the summary which browser tests you ran.

| File in `tests/browser/` | Covers |
| --- | --- |
| `test_controls.py` | keyboard, touch and camera, the level screen, picking up carrots, digging, flying, full screen |
| `test_gamepad.py` | `gamepad.js`, and moving through the menus with it |
| `test_pause.py` | the pause menu, and what is saved of a level that is on |
| `test_car.py` | getting into the cars, driving them with every input, and what is saved of them |
| `test_party.py` | what players who meet see of each other's cars |
| `test_game.py` | a level in every style, each kind of level, stars, ghosts, races, chasers, sound, idle rabbits, `host.js` |
| `test_wardrobe.py` | the purse, and buying and wearing clothes |
| `test_world.py` | how the styles, the home, the town, `landmarks.js` and the map are drawn |
| `test_editor.py` | everything behind `?editor`: `editor.js`, `viewpoint.js`, `overlays.js`, `relief.js`, `notes.js`, `skraafoto.js` |

When a change reaches everything, run the two files nearest to it and leave the rest to CI:

- `world.js`, `town.js`, `grounds.js`, `shared.js` or `styles.js`: `test_world.py` and `test_game.py`.
- `movement.js`, `levels.js` or the game loop in `index.html`: `test_controls.py` and `test_game.py`.

Add the file for the part you changed if it is another one. A change that the page never loads, such as to a script or a
text, needs no browser tests.
