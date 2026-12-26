# Rabbits on the loose

**[Play it here](https://nickknissen.github.io/rabbits-on-the-loose/)**

*Kaniner på fri fod* is a 3D browser game in Danish. Two rabbits, Snefnug and Stormy, are out of their cage. Collect the carrots, hop
home, dig for treasure and explore a whole town, in four styles: ordinary, manga, medieval and a moon base with
low gravity.

It is plain JavaScript and three.js, with nothing to install or build:

```sh
python3 -m http.server --directory game
```

Then open http://localhost:8000.

## How it fits together

- `game/index.html` is the page and the game loop. `levels.js` and `movement.js` are plain scripts whose names it
  uses directly; `world.js` and the rest are modules that draw.
- The menus are for children who are only learning to read: one question on each screen, and a picture beside every
  word. A world's picture is `world-<style>.webp`, and `levelIcon` in `index.html` picks a level's from its kind.
- The start menu shows the version when `host.js` has one: the commit of this repository the site was made from. GitHub
  Pages gets it in `ci.yml`.
- A level with `chasers` in `levels.js` has an animal that dozes at its post and runs after a rabbit it sees. Its
  rules are in `movement.js`, and its name and look for each style are in `styles.js`.
- `levels.js` has more kinds of level in `kindLevels`: `buried` carrots that are dug up, `night`, and `hides` where
  the other rabbit is found. The best run of every level comes back as a see-through rabbit to race.
- A level with `race` is a race for the carrots in the school yard against the other rabbit. Its rules and
  route-finding are at the end of `movement.js`, with how fast it is in `race.rivals`. The stars are for the hardest
  one beaten.
- The two rabbits differ by their power and by `gifts` in `movement.js`: Snefnug digs with fewer scoops and Stormy
  hops further.
- The rabbits move their ears and groom themselves when they stand still, nibble at a carrot they pick up and do a
  binky, a jump for joy, at the end of a level. `enliven` in `world.js` does it for show, and the rules know nothing
  of it. It keeps still for those who ask their device for reduced motion.
- A finished level pays its carrots into a purse, and `wardrobe.js` has the hats and scarves they buy, with their
  prices and rules. The shapes are in `styles.js`, and each rabbit wears its own.
- `game/sound.js` makes every sound in the browser as it is needed, with a voice for each style. There are no sound
  files.
- `game/gamepad.js` lets a gamepad play everything, menus included, by moving the focus between the buttons on
  screen. Buttons go by where they sit, not by letter, and it knows the order an 8BitDo SN30 has them in.
- `game/town/` is the town, in pieces of 48 metres that are fetched as the rabbit comes near. Distances are in
  centimetres from the middle of the town. The script that makes them is not part of this repository.
- `game/home/` is the home the rabbits live in. It is made up, and `scripts/build_home.py` writes everything in it
  but `home.js`.

## On another site

`game/` can be served from any folder. A site with the game inside it can serve its own `host.js`, which names the
player's account, adds a link out of the game and lets players meet, and its own `home/`.

## Tests

```sh
node --test tests/*.test.mjs
uvx --from playwright==1.60 playwright install chromium
uvx --with playwright==1.60 --with pytest-playwright pytest tests/browser
```

Test what stops or carries the rabbit in `tests/*.test.mjs`, and only what needs the page or the 3D world in
`tests/browser/`. The tests play in the made-up home. Give a place in town with `inTown`, never in units from a home.

## Licence

The code is under the MIT licence in `LICENSE`. The town is made from Danish public data under CC BY 4.0; see
`CREDITS.md`.
