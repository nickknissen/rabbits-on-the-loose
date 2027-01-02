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
- Two small electric cars stand by the cage, a farm truck and a jeep. "Kør" beside one, or `B`, gets a rabbit in and "Stå af"
  gets it out. They are in the levels at home and in "Gå på opdagelse", and a level can have `cars` of its own in
  `levels.js`, written as in `home.js`, or `null` for none. Their rules and speeds are in `drive` in `movement.js` and the
  same for both: in a level they go no faster than a rabbit runs, so stars, best times and ghosts stay fair, and they are
  faster on "opdagelse". They stop at each other, and pick up carrots on their way, but those high up and the way into the
  cage are for a rabbit on foot.
- A car goes by its name, `truck` or `jeep`, which is also what a saved level and the other players know it by. Another one
  takes its size in `vehicles` in `movement.js`, its shape in `car.js`, its colors and few parts in `cars` for each style in
  `styles.js`, its mark on the map by `carMarkers` in `index.html` and its place in `cars` in `home.js`.
- Players who meet see each other's cars, in the style they play in themselves. `carToShare` in `movement.js` tells them of
  the one that is driven, or was last, and of any other in its `parked`. Cars that have not left their places yet are not
  mentioned. A name that this version does not know, from a newer one, is drawn as the truck. A car that is left somewhere
  has its owner's name over it. Nobody else can get into it, and nothing stops on it.
- A finished level pays its carrots into a purse, and `wardrobe.js` has the hats and scarves they buy, with their
  prices and rules. The shapes are in `styles.js`, and each rabbit wears its own.
- The way out of a level is through the pause menu. The level that is on is saved every second, and "Fortsæt" goes on
  with it after leaving it or closing the browser. `saveRun` and `continueRun` in `index.html` must know everything a
  new kind of level keeps track of.
- `game/sound.js` makes every sound in the browser as it is needed, with a voice for each style. There are no sound
  files.
- `game/gamepad.js` lets a gamepad play everything, menus included, by moving the focus between the buttons on
  screen. Buttons go by where they sit, not by letter, and it knows the order an 8BitDo SN30 has them in.
  The right stick moves the camera, R1 digs and R2 is the rabbit's power. The button that digs also gets in and out of a car. A pad without that stick turns with L and R.
- `game/town/` is the town, in pieces of 48 metres that are fetched as the rabbit comes near. Distances are in
  centimetres from the middle of the town. The script that makes them is not part of this repository.
  `placed.json` there has the gates, tables and other things that take more than `landmarks.js` to draw, in metres. They
  are only drawn near a home with an `outline`.
- `game/home/` is the home the rabbits live in. It is made up, and `scripts/build_home.py` writes everything in it
  but `home.js`.
- `game/surroundings.js` is where a home and the town meet. The files of a home draw everything in the rectangle `drawn`
  in its `home.js`. A home that stands among others can have an `outline` too, the edge of its own plot, clockwise and
  convex in centimetres from the house. Its files then need only the plot, and the rest of the rectangle comes from
  the town.

## World editor

Add `?editor` to the address, [as here](https://nickknissen.github.io/rabbits-on-the-loose/?editor), to say what should
be different in the world. The town is seen from above and moves like a map on the web:

- Drag to move. Turn the wheel to zoom towards the pointer. Drag with the right button, or with Ctrl, to turn and tilt.
- The arrow keys move, `+` and `-` zoom, and Shift with an arrow turns and tilts.
- On a touch screen one finger moves, and two zoom and turn. The buttons in the corner zoom, look straight down and turn
  north up.

Click on something and write a note. *Flere punkter* takes more clicks for a line or an area, such as a hedge. *Opret issue*
opens a new GitHub issue filled in with the notes that are ticked, to be sent from there. Notes stay in the browser.

*Lag* has the four styles and switches for what is drawn over the world: the flat map of the town instead of it, the pins
of the notes, names of the big buildings, outlines of houses, hedges, trees, roads and lamps from the data, what stops the
rabbit, and the carrots, starts and goals of the style's levels. The outlines are drawn for the pieces of the town that are
loaded, which are those around the middle of the view. The browser remembers what is on.

The issue asks for the label `ready-for-agent`, which GitHub leaves out if the repository does not have it.

To work with such an issue:

- *See it* leads to the view the note was written in, with a star at the place. The same address after `?` works on a copy
  served from your own machine, to look at the world before and after a change. `at` is the place in the middle in metres
  from the middle of the town, and `look` is how far the view is turned and looks down, in radians, and from how many
  metres away. In older links `at` has a height too, and is where a rabbit flew.
- *Where* is the place as code, `inTown(east, north)` in metres from the middle of the town, or `by(east, south)` in metres
  from the house, and *On through* the rest of a line or an outline. *Data* is the file with what is there, where the numbers are centimetres east and north.
- Change `game/town/*.json` in place, only what the note is about. A tree is `[east, north, height, width, kind]`, and
  a lamp `[east, north]`. A piece can have `paving`, driveways as `[colour, outline]`, and `low_hedge`, the number of a hedge
  that can be jumped. The home's files are written by `scripts/build_home.py`, so change that and run it.
- What belongs in one style, or is drawn and not measured, is in `landmarks.js` and the files of that style.
- A new thing must not stand in the way of a level: run the tests.

Take pictures of the views in an issue before and after the change:

```sh
gh issue view 20 --json body -q .body > /tmp/issue.md
uv run scripts/take_pictures.py /tmp/issue.md
```

They come in `pictures/`, which git leaves out, named after their view and then `before` or `after`. Before is where the
branch left main, and after is the working copy. An address with `?editor` in it can be given instead of a file. `--only after`
takes half as long, `--style moon` shows another style, `--list` only says which views there are, and `--help` tells the rest.

Drawing takes long without a graphics card. Look at two or three views while working, and take the full set once at the
end, not while the browser tests run.

See what the data has where the notes are:

```sh
uv run scripts/plot_notes.py /tmp/issue.md
```

It draws the notes over the roads, houses, hedges, trees and lamps of the town and the things in `landmarks.js`, on a map
in `pictures/` for each group of notes. It also lists the hedges, trees and things in each outline, with their place in
their file. The survey sometimes took something else for a hedge, such as a wall.

**Skråfoto** under *Lag* lays Klimadatastyrelsen's oblique aerial photos over the world, seen from where the photo was
taken. It takes a free key from [Dataforsyningen](https://dataforsyningen.dk/) and the middle of the town in UTM 32 with
its height over the sea (DVR90). Both stay in the browser. The position is not in this repository on purpose, as it names the
town, so keep it out of issues and tests as well.

`editor.js` is the page, `viewpoint.js` how the view moves, `overlays.js` what is drawn over the world, `relief.js` the map
under the pieces that are not loaded, `notes.js` the text of the issue and `skraafoto.js` the photos. None of them is loaded
in play. `game/town/relief.json` has the heights for `relief.js`: run `node scripts/build_relief.mjs` when the terrain in
`game/town` changes, and a test tells if it was forgotten.

## On another site

`game/` can be served from any folder. A site with the game inside it can serve its own `host.js`, which names the
player's account, adds a link out of the game and lets players meet, and its own `home/`. The cars stand where `cars`
in its `home.js` says, and there are none without it. One with only a `car` has the truck there.

`host.js` in `game/` describes what it can offer. What `others()` gives has to have the `car` that each player shared, or a
rabbit that drives is seen without it. To try what players see of each other, run `python3 scripts/play_together.py`
and open the two addresses it prints in windows side by side.

## Tests

```sh
node --test tests/*.test.mjs
uvx --from playwright==1.60 playwright install chromium
uvx --with playwright==1.60 --with pytest-playwright pytest tests/browser
```

Before a pull request, run all the Node tests, and of `tests/browser/` only the files that have to do with the change.
`AGENTS.md` tells which those are. CI runs everything on every pull request.

Test what stops or carries the rabbit in `tests/*.test.mjs`, and only what needs the page or the 3D world in
`tests/browser/`. The tests play in the made-up home. Give a place in town with `inTown`, never in units from a home.

## Licence

The code is under the MIT licence in `LICENSE`. The town is made from Danish public data under CC BY 4.0; see
`CREDITS.md`.
