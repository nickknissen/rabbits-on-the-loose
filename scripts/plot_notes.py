# /// script
# requires-python = ">=3.10"
# dependencies = ["matplotlib>=3.8", "shapely>=2"]
# ///
"""Draw the notes of an issue from the world editor on a map of the town's data, and list what lies in them.

    gh issue view 21 --json body -q .body | uv run scripts/plot_notes.py -
    uv run scripts/plot_notes.py issue.md 'inTown(-126, 49.4), inTown(-122.5, 49.1), inTown(-120.6, 77.2)'

The map has the roads, kerbs, houses, hedges, trees and lamps of game/town and, around the home, game/home, and the
things and the ground placed in game/landmarks.js. Notes that are near each other share a map. The list has the hedges
and trees by their place in their file, with the start of a hedge as it is written there, in centimetres. Three points
or more are taken for an outline. Around a point or a line of two, what is less than a metre away is listed.
What the game leaves out is in the data but not in the world: `clearCourts` in landmarks.js takes hedges and trees off
the courts and yards, and `settle` in town.js those where the home is.
It needs node, to ask landmarks.js where things are.
"""

import argparse
import json
import math
import re
import subprocess
import sys
from collections import namedtuple
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
# How many metres of the town are shown around the notes, and how far from a point or a line things are listed.
AROUND, NEAR = 8, 1

# Prints what the game knows of the pieces named: their data, which hedges and trees it leaves out, the things that
# stand there with what of them stops the rabbit, and all the ground that is laid. In metres, but the data as it is.
ASK = """
import {existsSync,readFileSync} from 'node:fs';
import vm from 'node:vm';
const [root,...names] = process.argv.slice(1), file = name => new URL(name,root);
const read = name => JSON.parse(readFileSync(file(name),'utf8'));
globalThis.window = globalThis;
vm.runInThisContext(readFileSync(file('home/home.js'),'utf8'));
const {place} = rabbitHome, answer = {place,pieces:[],things:[],ground:[]};
if (names.length) {
  const {clearCourts,thingsOn,obstaclesOf,flats} = await import(file('landmarks.js'));
  const {townSpot} = await import(file('notes.js'));
  const metres = units => units/1.36, {west,east,north,south} = rabbitHome.drawn;
  const atHome = ([a,b]) => a-place[0]>=west && a-place[0]<=east && b-place[1]>=south && b-place[1]<=north;
  const keep = ({houses,hedges,trees,roads,lamps}) => ({walls:houses.map(({walls}) => walls),hedges,trees,roads,lamps});
  answer.ground = flats;
  for (const name of names) {
    if (name === 'home') {
      answer.pieces.push({file:'game/home/neighborhood.json',from:place.slice(0,2),...keep(read('home/neighborhood.json')),
        leftOut:{hedges:[],trees:[]}});
      continue;
    }
    if (!existsSync(file(`town/${name}.json`))) continue;
    const data = read(`town/${name}.json`), {hedges,trees} = data, [i,j] = name.split('_').map(Number);
    clearCourts(data);
    const without = (all,kept,home) => all.flatMap((one,k) => kept.includes(one) && !home(one) ? [] : [k]);
    answer.pieces.push({file:`game/town/${name}.json`,from:[0,0],...keep({...data,hedges,trees}),
      leftOut:{hedges:without(hedges,data.hedges,line => line.some(atHome)),trees:without(trees,data.trees,atHome)}});
    for (const thing of thingsOn({i,j},data)) {
      const {bars,poles} = obstaclesOf([thing]);
      answer.things.push({kind:thing.kind,at:thing.at,
        bars:bars.map(({points,width}) => ({points:points.map(townSpot),width:metres(width)})),
        poles:poles.map(([u,v,r]) => [...townSpot([u,v]),metres(r)])});
    }
  }
}
process.stdout.write(JSON.stringify(answer));
"""

# `places` are ("inTown", east, north) or ("by", east, south) as written.
Note = namedtuple("Note", "number text places")

NUMBER = r"-?\d+(?:\.\d+)?"
PLACE = re.compile(rf"\b(inTown|by)\(\s*({NUMBER})\s*,\s*({NUMBER})\s*(?:,\s*{NUMBER}\s*)?\)")


def places_in(text):
    return [(kind, float(a), float(b)) for kind, a, b in PLACE.findall(text)]


def notes_in(text):
    """The notes in the text of an issue. In other text every line with a place in it is one."""
    notes = []
    for part in re.split(r"^### Note (?=\d+\s*$)", text, flags=re.M)[1:]:
        number, *lines = part.splitlines()
        # What someone wrote comes before the facts, and may name places too.
        facts = next((i for i, line in enumerate(lines) if line.startswith("- What: ")), 0)
        places = places_in("\n".join(line for line in lines[facts:] if re.match("- (Where|On through): ", line)))
        if places:
            notes.append(Note(number.strip(), " ".join(" ".join(lines[:facts]).split()), places))
    if not notes:
        found = [places for places in map(places_in, text.splitlines()) if places]
        notes = [Note(str(i), "", places) for i, places in enumerate(found, 1)]
    return notes


def ask(*names):
    """What the game says about these pieces, and always where the home is."""
    answer = subprocess.run(
        ["node", "--input-type=module", "-e", ASK, "--", (ROOT / "game").as_uri() + "/", *names], capture_output=True, text=True, encoding="utf-8"
    )
    if answer.returncode:
        sys.exit(f"node could not read the game:\n{answer.stderr.strip()}")
    return json.loads(answer.stdout)


def in_town(notes):
    """The points of each note in metres east and north of the middle of the town."""
    east, north, _ = ask()["place"]
    return [[(a, b) if kind == "inTown" else (east / 100 + a, north / 100 - b) for kind, a, b in note.places] for note in notes]


def pairs(numbers, start=(0, 0)):
    """Metres in town from a flat list of centimetres."""
    return [((numbers[i] + start[0]) / 100, (numbers[i + 1] + start[1]) / 100) for i in range(0, len(numbers) - 1, 2)]


def rounded(number):
    return f"{number:.1f}".removesuffix(".0")


def spelled(points):
    return ", ".join(f"({rounded(e)}, {rounded(n)})" for e, n in points)


def together(boxes):
    """The numbers of the boxes in groups that overlap, straight or through others."""
    groups = []
    for i, box in enumerate(boxes):
        near = [group for group in groups if any(box[0] < b[2] and b[0] < box[2] and box[1] < b[3] and b[1] < box[3] for b in (boxes[k] for k in group))]
        groups = [group for group in groups if group not in near] + [sorted([i, *(k for group in near for k in group)])]
    return sorted(groups)


def shape_of(points):
    from shapely import LineString, MultiPoint, Polygon, make_valid

    if len(points) > 2:
        # One whose points are all on a line has no area.
        outline = Polygon(points)
        return make_valid(outline) if outline.area else LineString(points).buffer(NEAR)
    return MultiPoint(points).convex_hull.buffer(NEAR)


def footprint(thing):
    """What stops the rabbit, and the middle for what does not."""
    from shapely import LineString, Point, union_all

    bars = [LineString(bar["points"]).buffer(bar["width"] / 2, cap_style="flat") for bar in thing["bars"]]
    return union_all([Point(thing["at"]), *bars, *(Point(e, n).buffer(r) for e, n, r in thing["poles"])])


def hedge_shape(line, start):
    """A hedge with its width, which changes along it."""
    from shapely import LineString, Point, union_all

    ends = [Point(*pairs(point[:2], start)[0]).buffer(point[3] / 200) for point in line]
    return union_all([union_all([a, b]).convex_hull for a, b in zip(ends, ends[1:])] or ends), LineString(
        [end.centroid for end in ends] if len(ends) > 1 else [ends[0].centroid] * 2
    )


class Town:
    """What is around the notes, as shapes in metres."""

    def __init__(self, box):
        from shapely import Point, Polygon, union_all

        west, south, east, north = box
        # What begins in the next piece may reach into this one.
        spans = [range(math.floor(low / 48) - 1, math.floor(high / 48) + 2) for low, high in ((west, east), (south, north))]
        known = ask("home", *(f"{i}_{j}" for i in spans[0] for j in spans[1]))
        self.pieces, self.hedges, self.trees = known["pieces"], [], []
        for piece in self.pieces:
            for k, line in enumerate(piece["hedges"]):
                shape, middle = hedge_shape(line, piece["from"])
                self.hedges.append((piece["file"], k, line, shape, middle, k in piece["leftOut"]["hedges"]))
            for k, tree in enumerate(piece["trees"]):
                shape = Point(*pairs(tree[:2], piece["from"])[0]).buffer(tree[3] / 200)
                self.trees.append((piece["file"], k, tree, shape, k in piece["leftOut"]["trees"]))
        self.things = [(thing["kind"], thing["at"], footprint(thing)) for thing in known["things"]]
        laid = {}
        for flat in known["ground"]:
            laid.setdefault((flat["layer"], flat["ground"]), []).append(Polygon(flat["points"]))
        self.ground = {name: union_all(shapes) for (_, name), shapes in sorted(laid.items())}

    def within(self, shape):
        """Lines that say what lies in a note or touches it."""
        lines = []
        for file, k, line, hedge, middle, left_out in self.hedges:
            if hedge.intersects(shape):
                heights = sorted(point[2] for point in line)
                lines.append(
                    f"hedge {file} hedges[{k}], from [{line[0][0]}, {line[0][1]}], {rounded(middle.length)} m long, {rounded(middle.intersection(shape).length)} m"
                    f" of it inside, {heights[0] / 100}-{heights[-1] / 100} m high{', left out of the game' * left_out}"
                )
        for file, k, tree, crown, left_out in self.trees:
            if crown.intersects(shape):
                touches = "" if crown.centroid.intersects(shape) else ", only its crown"
                lines.append(f"tree {file} trees[{k}], {json.dumps(tree)}{touches}{', left out of the game' * left_out}")
        kinds = {}
        for kind, at, thing in self.things:
            if thing.intersects(shape):
                kinds.setdefault(kind, []).append(at)
        for kind, spots in kinds.items():
            rest = f" and {len(spots) - 6} more" if len(spots) > 6 else ""
            lines.append(f"{len(spots)} {kind} in landmarks.js, at {spelled(spots[:6])}{rest}")
        for name, ground in self.ground.items():
            if ground.intersects(shape):
                lines.append(f"ground '{name}' in landmarks.js, {ground.intersection(shape).area:.0f} of the {shape.area:.0f} m²")
        return lines


GROUND = {"gravel": "#e0d3b4", "clay": "#dba58f", "turf": "#c9dba6", "hard": "#b9bcc4", "sand": "#f3e3ad", "tiles": "#d3c9dc", "line": "#ffffff"}
ROAD = {"road": "#96999c", "path": "#c3bfae", "gravel": "#d6c48f"}


def draw(path, town, box, notes):
    """`notes` are (number, points)."""
    import matplotlib

    matplotlib.use("Agg")
    from matplotlib import pyplot
    from matplotlib.collections import LineCollection, PatchCollection, PolyCollection
    from matplotlib.patches import Patch, PathPatch
    from matplotlib.patheffects import withStroke
    from matplotlib.path import Path as Outline
    from shapely import box as rectangle
    from shapely import get_parts

    west, south, east, north = box
    wide, high, frame = east - west, north - south, rectangle(*box)
    # Pixels to a metre. Read as a picture, a larger one would only be made smaller.
    scale = min(24, 1500 / max(wide, high))
    figure = pyplot.figure(figsize=(max(5.5, wide * scale / 100) + 0.8, high * scale / 100 + 1.1), dpi=100, layout="constrained")
    axes = figure.add_subplot()

    def fill(shapes, order, **look):
        patches = []
        for part in (part for shape in shapes if shape.intersects(frame) for part in get_parts(shape)):
            if part.geom_type == "Polygon":
                patches.append(PathPatch(Outline.make_compound_path(*(Outline(list(ring.coords), closed=True) for ring in (part.exterior, *part.interiors)))))
        axes.add_collection(PatchCollection(patches, zorder=order, **look))

    def label(text, at, color, size=8, **more):
        axes.text(*at, text, color=color, fontsize=size, ha="center", va="center", clip_on=True, path_effects=[withStroke(linewidth=2.5, foreground="white")], **more)

    for name, ground in town.ground.items():
        fill([ground], 1, facecolor=GROUND.get(name, "#d3c9dc"), edgecolor="#8a8a8a", linewidth=0.4)
        if name != "line":
            for part in get_parts(ground.intersection(frame)):
                if part.area > 12:
                    label(name, part.representative_point().coords[0], "#6b5a2e", 7, zorder=8, style="italic")
    for piece in town.pieces:
        start = piece["from"]
        for road in piece["roads"]:
            corners = pairs(road["triangles"], start)
            axes.add_collection(PolyCollection([corners[i : i + 3] for i in range(0, len(corners), 3)], facecolor=ROAD.get(road["kind"], "#c3bfae"), linewidth=0, zorder=2))
            axes.add_collection(LineCollection([pairs(line, start) for line in road["kerbs"]], color="#333333", linewidth=0.7, zorder=3))
        walls = [[pairs(wall[:2], start)[0] for wall in house] for house in piece["walls"]]
        axes.add_collection(PolyCollection(walls, facecolor="#c98a86", edgecolor="#7a3f3c", linewidth=0.8, zorder=4))
        if piece["lamps"]:
            axes.scatter(*zip(*(pairs(lamp[:2], start)[0] for lamp in piece["lamps"])), marker="*", s=70, color="#f2c200", edgecolor="#5a4800", linewidth=0.6, zorder=7)
    for left_out, look in ((False, {"alpha": 0.75}), (True, {"alpha": 0.35, "hatch": "////"})):
        fill([hedge[3] for hedge in town.hedges if hedge[5] == left_out], 5, facecolor="#3f9142", edgecolor="#1f5a24", linewidth=0.7, **look)
        fill([tree[3] for tree in town.trees if tree[4] == left_out], 5, facecolor="#7fd49a", edgecolor="#1f7a4a", linewidth=0.7, **{**look, "alpha": look["alpha"] / 2})
    trunks = [crown.centroid.coords[0] for _, _, _, crown, _ in town.trees]
    if trunks:
        axes.scatter(*zip(*trunks), marker="^", s=16, color="#1f7a4a", zorder=6)

    fill([shape for _, _, shape in town.things], 7, facecolor="#2458c8", edgecolor="#16326e", linewidth=0.6)
    axes.scatter(*zip(*(at for _, at, _ in town.things), (west - 1, south - 1)), marker=".", s=8, color="#16326e", zorder=7)
    # Things of a kind in a row, such as graves and stretches of a wall, share a name.
    named = []
    for kind, at, _ in town.things:
        if west < at[0] < east and south < at[1] < north and all(other != kind or math.dist(at, spot) * scale > 110 for other, spot in named):
            named.append((kind, at))
            label(kind, (at[0], at[1] + 9 / scale), "#16326e", zorder=9)

    for number, points in notes:
        axes.plot(*zip(*points, *([points[0]] if len(points) > 2 else [])), "-o", color="#e0162b", linewidth=1.6, markersize=3, zorder=10)
        label(number, points[0], "#e0162b", 13, weight="bold", zorder=11)
    axes.set(xlim=(west, east), ylim=(south, north), aspect="equal", xlabel="metres east, as in inTown(east, north)", ylabel="metres north")
    axes.grid(alpha=0.35, linewidth=0.5)
    axes.set_axisbelow(False)
    axes.legend(
        handles=[
            Patch(color="#e0162b", label="note"),
            Patch(color="#2458c8", label="placed"),
            Patch(color="#3f9142", label="hedge"),
            Patch(facecolor="#3f9142", alpha=0.35, hatch="////", label="not in the game"),
            Patch(color="#7fd49a", label="tree"),
            Patch(color="#c98a86", label="house"),
            Patch(color="#96999c", label="road"),
            Patch(color="#f2c200", label="lamp"),
        ],
        loc="lower center", bbox_to_anchor=(0.5, 1), ncols=8 if wide * scale > 700 else 4, frameon=False, fontsize=8,
    )
    figure.savefig(path)
    pyplot.close(figure)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("source", nargs="+", help="a file with the text of an issue, - for stdin, or places such as 'inTown(1, 2)'")
    parser.add_argument("--to", type=Path, default=ROOT / "pictures", help="folder for the maps (pictures/)")
    parser.add_argument("--list", action="store_true", help="only say which notes there are, with their points in metres in town")
    args = parser.parse_args()

    notes = []
    for source in args.source:
        text = source if PLACE.search(source) else sys.stdin.read() if source == "-" else Path(source).read_text("utf-8")
        found = notes_in(text)
        if not found:
            sys.exit(f"No note in {source}: a place in one is inTown(east, north) or by(east, south)")
        # More than one source may have a note 1.
        notes += [note._replace(number=f"{len(notes) + i}") for i, note in enumerate(found, 1)] if len(args.source) > 1 else found
    outlines = in_town(notes)
    if args.list:
        for note, points in zip(notes, outlines):
            print(f"{note.number} {note.text or '-'}: {spelled(points)}")
        return

    args.to.mkdir(parents=True, exist_ok=True)
    boxes = [
        (min(e for e, _ in points) - AROUND, min(n for _, n in points) - AROUND, max(e for e, _ in points) + AROUND, max(n for _, n in points) + AROUND)
        for points in outlines
    ]
    for group in together(boxes):
        box = [pick(boxes[k][side] for k in group) for side, pick in enumerate((min, min, max, max))]
        town = Town(box)
        path = args.to / f"notes_{'_'.join(notes[k].number for k in group)}.png"
        draw(path, town, box, [(notes[k].number, outlines[k]) for k in group])
        print(path)
        for k in group:
            print(f"  Note {notes[k].number}: {notes[k].text or spelled(outlines[k])}")
            for line in town.within(shape_of(outlines[k])) or ["nothing"]:
                print(f"    {line}")


if __name__ == "__main__":
    main()
