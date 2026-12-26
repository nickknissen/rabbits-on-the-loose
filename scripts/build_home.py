# /// script
# requires-python = ">=3.12"
# dependencies = ["playwright"]
# ///
"""Build the made-up home of Kaniner på fri fod: its house, furniture, garden and maps.

    uv run scripts/build_home.py

Nobody lives there. The files go beside home.js in game/home. The ground is the town's own, levelled around
the house. The maps are drawn in Chromium: `uv run --with playwright playwright install chromium` fetches it.

Everything is in metres east and south of the middle of the house, and up from its floor.
"""

import base64
import functools
import json
import math
import struct
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
GAME = ROOT / "game"
DESTINATION = GAME / "home"
MAPS = {
    "regular": "map.webp",
    "manga": "map-manga.webp",
    "medieval": "map-medieval.webp",
    "moon": "map-moon.webp",
}

# As `place`, `drawn` and `plan` in home.js. The last of PLACE is worked out here, and home.js has to agree.
PLACE = (29600, -7200)
EAST, NORTH = 4400, 3400
WIDTH, DEPTH = 14, 9
SCALE = 0.02

TILE, STEP = 4800, 200
CEILING, DOOR, RIDGE = 2.6, 2.1, 4.5
OUTER, INNER = 0.17, 0.06

# Colours the styles know, so they can refit the rooms and repaint the tower.
PLASTER, TRIM, SLATE = 0xE9EBEC, 0xF7F4EC, 0x59606B
CABINET, DRAWERS, CHEST, SHELF = 0xF6F4F0, 0xF1EFE9, 0xECE9E2, 0x9B8579
SOFA, CUSHION, STONE, BLACK, STEEL = 0x42594F, 0x4A6258, 0x4A4544, 0x1D1E20, 0xB5B3AE
POST, STAIR, BOARD, SLIDE, PANEL, TOWER_ROOF = (
    0xA98A66,
    0x7D4033,
    0xD9C49C,
    0x4FAE78,
    0xC8322B,
    0x5F8CC0,
)
OAK, SAND, GLASS, RUBBER = 0xB27850, 0xD8CBB0, 0xA9BFCD, 0x1E1E20


class Mesh:
    """Triangles from the north-west corner of the house, with a colour or a place on the brick at each point."""

    def __init__(self):
        self.positions, self.indices, self.colors, self.uv = [], [], [], []

    def face(self, color, *points):
        first = len(self.positions) // 3
        for east, up, south in points:
            self.positions += [
                round(east + WIDTH / 2, 4),
                round(up, 4),
                round(south + DEPTH / 2, 4),
            ]
            if color is None:
                along = east if len({p[2] for p in points}) == 1 else south
                self.uv += [round(along / 1.92, 4), round(up / 1.6, 4)]
            else:
                self.colors.append(color)
        for i in range(1, len(points) - 1):
            self.indices += [first, first + i, first + i + 1]

    def box(self, color, east, up, south, width, height, depth, yaw=0.0):
        """`up` is the bottom of it."""
        c, s = math.cos(yaw), math.sin(yaw)

        def corner(a, b, k):
            u, v = a * width / 2, b * depth / 2
            return east + u * c + v * s, up + k * height, south - u * s + v * c

        ring = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
        for k in (0, 1):
            self.face(color, *(corner(a, b, k) for a, b in ring))
        for (a, b), (d, e) in zip(ring, ring[1:] + ring[:1], strict=True):
            self.face(color, corner(a, b, 0), corner(d, e, 0), corner(d, e, 1), corner(a, b, 1))

    def data(self):
        return {
            "positions": self.positions,
            "indices": self.indices,
            "colors": self.colors,
            "uv": self.uv,
        }


def ground():
    """The town's heights and colours on the home's grid. The first is by centimetres east and north of PLACE."""
    pieces = {}

    def sample(east, north):
        east, north = east + PLACE[0], north + PLACE[1]
        name = east // TILE, north // TILE
        if name not in pieces:
            terrain = json.loads((GAME / f"town/{name[0]}_{name[1]}.json").read_text())["terrain"]
            count = terrain["nx"] * terrain["ny"]
            pieces[name] = (
                struct.unpack(f"<{count}h", base64.b64decode(terrain["z"])),
                struct.unpack(f"<{count}H", base64.b64decode(terrain["colors"])),
            )
        row = ((name[1] + 1) * TILE - north) // STEP
        k = row * (TILE // STEP + 1) + (east - name[0] * TILE) // STEP
        color = pieces[name][1][k]
        return pieces[name][0][k], (color >> 11) << 19 | (color >> 5 & 63) << 10 | (color & 31) << 3

    middle = sample(0, 0)[0]

    def height(east, north):
        # Level from the play tower to the parking court, and the town's own along the edge.
        away = math.hypot(max(-3000 - east, 0, east - 1400), max(-1600 - north, 0, north - 1400))
        return round((sample(east, north)[0] - middle) * min(1, away / 1200))

    return middle, height, lambda east, north: sample(east, north)[1]


MIDDLE, HEIGHT, COLOR = ground()


def level(east, south):
    """The ground in metres over the floor, between the points of the grid."""
    a, b = east * 100 / STEP, -south * 100 / STEP
    i, j = math.floor(a), math.floor(b)
    s, t = a - i, b - j
    z = [[HEIGHT((i + m) * STEP, (j + n) * STEP) for n in (0, 1)] for m in (0, 1)]
    return (
        (z[0][0] * (1 - s) + z[1][0] * s) * (1 - t) + (z[0][1] * (1 - s) + z[1][1] * s) * t
    ) / 100


# ---------- the house ----------

# Along each outer wall from its west or north end: windows as [from, to, sill, top], and doors down to the floor.
OUTSIDE = {
    "north": [(1.2, 2.8, 1, 2.1), (5, 6, 0, DOOR), (7.7, 8.5, 1.5, 2.1), (11, 12.8, 1, 2.1)],
    "south": [(1, 2.8, 0.7, 2.1), (3.6, 4.6, 0, DOOR), (5.2, 7.4, 0.7, 2.1), (9.2, 11.6, 0.9, 2.1)],
    "west": [(5.6, 7.4, 1.1, 2.1)],
    "east": [(1.2, 2.6, 1, 2.1), (5.6, 7.6, 1.2, 2.1)],
}
# Inner walls as [runs north to south, where it stands, from, to, its door from, to], in metres from the corner.
INSIDE = [
    (0, 4, 0, 8, 5, 6),
    (0, 4, 8, 14, 11.2, 12.2),
    (1, 4.4, 0, 4, 2.4, 3.4),
    (1, 6.6, 0, 4, 2.4, 3.4),
    (1, 9.6, 0, 4, None, None),
    (1, 8, 4, 9, 6, 7.6),
]
# The living room, kitchen, child's room, hall, bathroom and bedroom.
ROOMS = [
    (0, 4, 8, 9),
    (8, 4, 14, 9),
    (0, 0, 4.4, 4),
    (4.4, 0, 6.6, 4),
    (6.6, 0, 9.6, 4),
    (9.6, 0, 14, 4),
]


def pixels(*metres):
    return [round(v / SCALE) for v in metres]


def outer_walls(solid, brick, glass):
    walls = []
    for name, openings in OUTSIDE.items():
        vertical = name in ("west", "east")
        length, across = (DEPTH, WIDTH) if vertical else (WIDTH, DEPTH)
        far = name in ("south", "east")
        fixed = across / 2 if far else -across / 2
        out = OUTER if far else -OUTER
        line = [int(vertical), pixels(across if far else 0)[0]]

        def at(along, up, across, vertical=vertical, length=length, fixed=fixed):
            along -= length / 2
            return (fixed + across, up, along) if vertical else (along, up, fixed + across)

        def skin(a, b, low, high, at=at, out=out):
            if b - a > 1e-6 and high - low > 1e-6:
                for color, side in ((None, out), (PLASTER, -out)):
                    mesh = brick if color is None else solid
                    mesh.face(
                        color,
                        *(at(s, y, side) for s, y in ((a, low), (b, low), (b, high), (a, high))),
                    )

        start = -OUTER
        plan = 0
        for a, b, sill, top in openings:
            skin(start, a, -0.3, CEILING)
            skin(a, b, -0.3, sill)
            skin(a, b, top, CEILING)
            for (s, y), (t, k) in (
                ((a, sill), (a, top)),
                ((b, sill), (b, top)),
                ((a, sill), (b, sill)),
                ((a, top), (b, top)),
            ):
                solid.face(TRIM, at(s, y, out), at(t, k, out), at(t, k, -out), at(s, y, -out))
            if sill:
                glass.face(
                    GLASS, *(at(s, y, 0) for s, y in ((a, sill), (b, sill), (b, top), (a, top)))
                )
                for s, y, t, k in (
                    (a, sill, b, sill + 0.06),
                    (a, top - 0.06, b, top),
                    (a, sill, a + 0.06, top),
                    (b - 0.06, sill, b, top),
                    ((a + b) / 2 - 0.03, sill, (a + b) / 2 + 0.03, top),
                ):
                    for across in (-0.03, 0.03):
                        solid.face(
                            TRIM, *(at(u, v, across) for u, v in ((s, y), (t, y), (t, k), (s, k)))
                        )
            else:
                door = pixels(a, b)
                walls += [[*line, plan, door[0], "wall", True], [*line, *door, "door", True]]
                plan = door[1]
            start = b
        skin(start, length + OUTER, -0.3, CEILING)
        walls.append([*line, plan, pixels(length)[0], "wall", True])
    return walls


def inner_walls(solid):
    walls = []

    def block(vertical, where, a, b, low, high):
        east, south = (where, (a + b) / 2) if vertical else ((a + b) / 2, where)
        size = (2 * INNER, high - low, b - a) if vertical else (b - a, high - low, 2 * INNER)
        solid.box(PLASTER, east - WIDTH / 2, low, south - DEPTH / 2, *size)

    for vertical, where, a, b, door, end in INSIDE:
        line = [vertical, pixels(where)[0]]
        if door is None:
            block(vertical, where, a, b, 0, CEILING)
            walls.append([*line, *pixels(a, b), "wall", False])
            continue
        block(vertical, where, a, door, 0, CEILING)
        block(vertical, where, end, b, 0, CEILING)
        block(vertical, where, door, end, DOOR, CEILING)
        for s, t, kind in ((a, door, "wall"), (door, end, "door"), (end, b, "wall")):
            walls.append([*line, *pixels(s, t), kind, False])
    return walls


def roof():
    solid, brick = Mesh(), Mesh()
    side, end, low = DEPTH / 2, WIDTH / 2, 0.5
    slope = (RIDGE - CEILING) / side
    eave = CEILING - low * slope + 0.12
    for s in (-1, 1):
        edge = s * (side + low)
        solid.face(
            SLATE,
            (-end - low, eave, edge),
            (end + low, eave, edge),
            (end + low, RIDGE + 0.12, 0),
            (-end - low, RIDGE + 0.12, 0),
        )
        solid.face(
            TRIM,
            (-end - low, eave, edge),
            (end + low, eave, edge),
            (end + low, eave - 0.18, edge),
            (-end - low, eave - 0.18, edge),
        )
        solid.face(
            TRIM,
            *(
                (s * (end + low), y, v)
                for y, v in (
                    (eave, -side - low),
                    (RIDGE + 0.12, 0),
                    (RIDGE - 0.06, 0),
                    (eave - 0.18, -side - low),
                )
            ),
        )
        solid.face(
            TRIM,
            *(
                (s * (end + low), y, v)
                for y, v in (
                    (eave, side + low),
                    (RIDGE + 0.12, 0),
                    (RIDGE - 0.06, 0),
                    (eave - 0.18, side + low),
                )
            ),
        )
        brick.face(
            None,
            (s * (end + OUTER), CEILING, -side - OUTER),
            (s * (end + OUTER), CEILING, side + OUTER),
            (s * (end + OUTER), RIDGE + 0.05, 0),
        )
    solid.face(
        PLASTER, *((a * end, CEILING, b * side) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1)))
    )
    solid.box(0x8E5A48, 3, 3.6, 0.6, 0.55, 1.6, 0.55)
    return {"solid": solid.data(), "brick": brick.data()}


def panel(vertical, where, a, b, glazed=False):
    """A door that swings, and what it is made of."""
    solid, glass = Mesh(), Mesh()
    middle, east, south = (a + b) / 2, WIDTH / 2, DEPTH / 2
    at = (where - east, middle - south) if vertical else (middle - east, where - south)
    turn = math.pi / 2 if vertical else 0
    c, s = math.cos(turn), math.sin(turn)

    def part(mesh, color, along, up, width, height, depth=0.045):
        mesh.box(color, at[0] + along * c, up, at[1] - along * s, width, height, depth, turn)

    width = b - a - 0.02
    if glazed:
        for k in (-1, 1):
            part(solid, TRIM, k * (width / 2 - 0.05), 0.02, 0.1, 2.06)
        for up in (0.02, 1.96):
            part(solid, TRIM, 0, up, width - 0.2, 0.12)
        part(glass, GLASS, 0, 0.14, width - 0.2, 1.82, 0.012)
    else:
        part(solid, 0x2F6F62 if where == 0 else TRIM, 0, 0.02, width, 2.06)
    part(solid, STEEL, width / 2 - 0.1, 1, 0.12, 0.03, 0.14)
    parts = {"solid": solid.data()} | ({"glass": glass.data()} if glazed else {})
    return {
        "x": at[0] + east,
        "z": at[1] + south,
        "width": b - a,
        "yaw": turn,
        "port": False,
        "parts": parts,
    }


class Furniture:
    """Boxes and cylinders in the rooms, in metres from the corner of the house, and what they block."""

    def __init__(self):
        self.box, self.cylinder, self.blocked = [], [], []

    def put(self, color, east, up, south, width, height, depth, round_=False):
        matrix = [
            width,
            0,
            0,
            0,
            0,
            height,
            0,
            0,
            0,
            0,
            depth,
            0,
            east,
            round(up + height / 2, 4),
            south,
            1,
        ]
        (self.cylinder if round_ else self.box).append([color, *matrix])

    def block(self, east, south, width, depth):
        self.blocked.append([*pixels(east, south), round(width * 100), round(depth * 100), 0])

    def solid(self, color, east, south, width, height, depth, up=0.0):
        self.put(color, east, up, south, width, height, depth)
        self.block(east, south, width, depth)

    def table(self, color, east, south, width, height, depth):
        self.put(color, east, height - 0.04, south, width, 0.04, depth)
        for a in (-1, 1):
            for b in (-1, 1):
                self.put(
                    color,
                    east + a * (width / 2 - 0.05),
                    0,
                    south + b * (depth / 2 - 0.05),
                    0.05,
                    height - 0.04,
                    0.05,
                )
        self.block(east, south, width, depth)

    def chair(self, east, south, back):
        self.put(BLACK, east, 0.42, south, 0.42, 0.04, 0.42)
        for a in (-0.18, 0.18):
            for b in (-0.18, 0.18):
                self.put(BLACK, east + a, 0, south + b, 0.03, 0.42, 0.03)
        self.put(BLACK, east, 0.46, south + back * 0.2, 0.42, 0.4, 0.03)
        self.block(east, south, 0.42, 0.42)

    def bed(self, east, south, width, length, color, pillow):
        self.solid(OAK, east, south, width, 0.28, length)
        self.put(CABINET, east, 0.28, south, width - 0.06, 0.18, length - 0.06)
        self.put(color, east, 0.46, south + length * 0.13, width, 0.05, length * 0.7)
        for k in range(pillow):
            self.put(
                DRAWERS,
                east + (k - (pillow - 1) / 2) * width / pillow,
                0.46,
                south - length * 0.38,
                0.6,
                0.12,
                0.38,
            )

    def plant(self, east, south):
        self.put(0xBA6746, east, 0, south, 0.3, 0.3, 0.3, True)
        for k, (a, b) in enumerate(((0, 0), (0.1, 0.06), (-0.08, 0.1), (0.02, -0.12))):
            self.put(0x5C7F45, east + a, 0.3 + k * 0.12, south + b, 0.34, 0.26, 0.34, True)
        self.block(east, south, 0.3, 0.3)


def furnish():
    f = Furniture()
    # The living room: a sofa under the west window, a low table, a chest with a television, shelves.
    f.solid(SOFA, 0.62, 6.5, 0.85, 0.4, 2.2)
    f.put(SOFA, 0.3, 0.4, 6.5, 0.22, 0.42, 2.2)
    for k in (-1, 1):
        f.put(SOFA, 0.62, 0.4, 6.5 + k * 1.02, 0.85, 0.2, 0.18)
        f.put(CUSHION, 0.72, 0.4, 6.5 + k * 0.45, 0.62, 0.1, 0.84)
    f.table(SHELF, 2.7, 6.5, 0.7, 0.42, 1.2)
    f.solid(DRAWERS, 4, 4.3, 1.6, 0.5, 0.4)
    f.put(BLACK, 4, 0.55, 4.3, 1.15, 0.65, 0.05)
    f.solid(CHEST, 7.7, 5.05, 0.34, 1.9, 1.3)
    for k in range(4):
        for i, color in enumerate((0xB8442C, 0x34549C, 0xF5BD62, 0x4FAE78, 0x4A4544)):
            f.put(
                color, 7.51, 0.2 + k * 0.45, 4.62 + i * 0.2, 0.03, 0.26 + (i + k) % 3 * 0.03, 0.12
            )
    f.plant(0.5, 8.5)
    f.plant(7.55, 8.5)
    # The kitchen: cabinets along the east wall, a tall fridge, and a table for four.
    f.solid(CABINET, 13.5, 7.1, 0.62, 0.86, 3.2)
    f.put(STONE, 13.5, 0.86, 7.1, 0.66, 0.04, 3.24)
    f.put(STEEL, 13.5, 0.9, 6.2, 0.4, 0.01, 0.5)
    f.put(BLACK, 13.5, 0.9, 7.8, 0.5, 0.01, 0.56)
    f.solid(STEEL, 13.5, 5.1, 0.62, 1.85, 0.62)
    f.table(OAK, 10.4, 6.7, 0.9, 0.74, 1.7)
    for east, back in ((9.75, -1), (11.05, 1)):
        for south in (6.3, 7.1):
            f.put(BLACK, east, 0.42, south, 0.42, 0.04, 0.42)
            f.put(BLACK, east + back * 0.2, 0.46, south, 0.03, 0.4, 0.42)
            f.put(BLACK, east, 0, south, 0.06, 0.42, 0.06, True)
            f.block(east, south, 0.42, 0.42)
    f.put(0xF5BD62, 10.4, 0.74, 6.7, 0.3, 0.08, 0.3, True)
    # The child's room: a bed, a desk under the window, a chest of toys.
    f.bed(0.75, 1.3, 0.95, 2, 0xF5BD62, 1)
    f.table(OAK, 2.4, 0.55, 1.2, 0.62, 0.6)
    f.chair(2.4, 1.15, 1)
    f.solid(0x4FAE78, 3.8, 0.55, 0.8, 0.42, 0.5)
    for k, color in enumerate((0xB8442C, 0x34549C, 0xF5BD62)):
        f.put(color, 1.6 + k * 0.24, 0, 3.5, 0.18, 0.18, 0.18)
    # The hall, the bathroom and the bedroom.
    f.solid(OAK, 4.72, 1, 0.36, 0.45, 1.1)
    f.solid(CABINET, 8.75, 0.62, 1.5, 0.52, 0.76)
    f.put(0x7FC0D4, 8.75, 0.5, 0.62, 1.3, 0.03, 0.58)
    f.solid(CABINET, 7.15, 0.5, 0.6, 0.8, 0.45)
    f.solid(CABINET, 9.2, 2.2, 0.6, 0.42, 0.4)
    f.bed(12.9, 1.35, 1.7, 2.05, SOFA, 2)
    f.solid(CHEST, 9.98, 1.3, 0.6, 2.2, 2)
    f.solid(DRAWERS, 11.7, 0.5, 0.42, 0.45, 0.42)
    return f


# ---------- what stands outside as part of the house's file ----------


def car(solid, color, east, south, turn):
    first, base = len(solid.indices), level(east, south)
    yaw = math.radians(turn)
    c, s = math.cos(yaw), math.sin(yaw)

    def part(tint, u, up, v, width, height, depth):
        solid.box(
            tint, east + u * c + v * s, base + up, south - u * s + v * c, width, height, depth, yaw
        )

    part(color, 0, 0.32, 0, 4.3, 0.52, 1.76)
    part(0x5C7F96, -0.15, 0.84, 0, 2.2, 0.5, 1.56)
    part(color, -0.15, 1.34, 0, 2, 0.1, 1.56)
    for a in (-1.35, 1.35):
        for b in (-0.8, 0.8):
            part(RUBBER, a, 0, b, 0.64, 0.64, 0.2)
            part(STEEL, a, 0.18, b * 1.02, 0.28, 0.28, 0.2)
    for b in (-0.62, 0.62):
        part(0xFFF1C4, 2.15, 0.52, b, 0.04, 0.16, 0.34)
        part(PANEL, -2.15, 0.52, b, 0.04, 0.16, 0.34)
    return {
        "kind": "car",
        "start": first,
        "end": len(solid.indices),
        "at": [round(east + WIDTH / 2, 3), round(base, 3), round(south + DEPTH / 2, 3)],
        "turn": turn,
    }


# The play tower climbs from the east and slides to the west. Also `towers` in home.js.
TOWER, DECK, HALF, TOP = (-24, 6), 1.25, 0.53, 3.0
SANDBOX = (-19, 11)


def playground(solid):
    """Draws the tower and the sandbox, and returns the slopes the rabbit walks on."""
    first = len(solid.indices)
    east, south = TOWER
    for a in (-1, 1):
        for b in (-1, 1):
            solid.box(POST, east + a * HALF, 0, south + b * HALF, 0.09, 2.35, 0.09)
        for up in (DECK + 0.1, DECK + 0.5):
            solid.box(PANEL, east, up, south + a * HALF, 2 * HALF, 0.3, 0.04)
        solid.face(
            TOWER_ROOF,
            (east - 0.75, 2.3, south + a * 0.75),
            (east + 0.75, 2.3, south + a * 0.75),
            (east + 0.75, TOP, south),
            (east - 0.75, TOP, south),
        )
    solid.box(BOARD, east, DECK - 0.06, south, 2 * HALF, 0.05, 2 * HALF)
    foot, end = 1.4, -3.4

    def slope(color, a, high, b, low, wide, lift=0.0):
        solid.face(
            color,
            *(
                (east + u, y + lift, south + v)
                for u, y, v in ((a, high, -wide), (b, low, -wide), (b, low, wide), (a, high, wide))
            ),
        )

    slope(BOARD, HALF, DECK - 0.03, HALF + foot, 0, 0.35)
    for k in range(6):
        t = (k + 0.5) / 6
        solid.box(
            STAIR, east + HALF + foot * t, (DECK - 0.03) * (1 - t) - 0.02, south, 0.06, 0.04, 0.7
        )
    slope(SLIDE, -HALF, DECK - 0.02, end, 0.1, 0.27)
    for b in (-0.27, 0.27):
        solid.face(
            SLIDE,
            (east - HALF, DECK - 0.02, south + b),
            (east + end, 0.1, south + b),
            (east + end, 0.26, south + b),
            (east - HALF, DECK + 0.18, south + b),
        )
    u, v = SANDBOX
    solid.box(SAND, u, 0, v, 2.3, 0.12, 2.3)
    for k in (-1, 1):
        solid.box(POST, u + k * 1.2, 0, v, 0.12, 0.2, 2.52)
        solid.box(POST, u, 0, v + k * 1.2, 2.28, 0.2, 0.12)

    slopes = Mesh()

    def walk(*points):
        slopes.face(0, *points)

    walk(
        *(
            (east + a, DECK, south + b)
            for a, b in ((-HALF, -HALF), (HALF, -HALF), (HALF, HALF), (-HALF, HALF))
        )
    )
    for a, high, b, low in ((HALF, DECK, HALF + foot, 0.01), (-HALF, DECK, end, 0.1)):
        walk(
            *(
                (east + s, y, south + w)
                for s, y, w in ((a, high, -0.32), (b, low, -0.32), (b, low, 0.32), (a, high, 0.32))
            )
        )
    walk(*((u + a * 1.25, 0.12, v + b * 1.25) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))))
    return [first, len(solid.indices)], {k: slopes.data()[k] for k in ("positions", "indices")}


CARAVAN, CARAVAN_TURN = (-21, -13), 0.25


def caravan_roof():
    """The flat top of the caravan world.js draws, where the rabbit lands."""
    top = Mesh()
    base = level(*CARAVAN)
    c, s = math.cos(CARAVAN_TURN), math.sin(CARAVAN_TURN)
    top.face(
        0,
        *(
            (
                CARAVAN[0] + a * 2.64 * c + b * 1.08 * s,
                base + 2.46,
                CARAVAN[1] - a * 2.64 * s + b * 1.08 * c,
            )
            for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))
        ),
    )
    return {k: top.data()[k] for k in ("positions", "indices")}


# ---------- the garden ----------


def cm(east, south):
    return [round(east * 100), round(-south * 100)]


def units(east, south):
    return [round(75 + 1.36 * east, 3), round(68.2 + 1.36 * south, 3)]


def rectangle(west, north, east, south):
    return [(west, north), (east, north), (east, south), (west, south)]


def triangles(*edges):
    """The corners of the two triangles in a rectangle."""
    a, b, c, d = (cm(*p) for p in rectangle(*edges))
    return [a, b, c, a, c, d]


# Hedges as [height, width, points] in centimetres and metres. The low one comes first.
HEDGES = [
    (60, 45, [(21, 2), (21, 13)]),
    (165, 90, [(-43, -31), (-20, -31), (0, -31), (8.4, -31)]),
    (165, 90, [(13.6, -31), (28, -31), (43, -31)]),
    (170, 90, [(43, -31), (43, -10), (43, 12), (43, 31)]),
    (170, 90, [(-43, -31), (-43, -14), (-43, 1.2)]),
    (170, 90, [(-43, 2.8), (-43, 18), (-43, 31)]),
    (150, 80, [(-43, 31), (-22, 31), (-3.8, 31)]),
    (150, 80, [(-2.2, 31), (18, 31), (43, 31)]),
    (130, 70, [(-7, 14), (-7, 22)]),
]
TREES = (
    [(east, south, 340, 330, "apple") for east in (3, 8.5, 14) for south in (14, 19)]
    + [(east, 28.5, 1150, 420, "spruce") for east in (-40, -36, -32)]
    + [(-40, south, 1200, 430, "spruce") for south in (9, 14, 19, 24)]
    + [
        (-33, -26, 1050, 780, "leafy"),
        (-26, -27.5, 860, 640, "leafy"),
        (-38, -18, 940, 720, "leafy"),
        (-36, -6, 820, 620, "leafy"),
        (-11, 27, 780, 600, "leafy"),
        (-2, 27, 900, 660, "leafy"),
        (5, -26, 700, 560, "leafy"),
        (20, -27.5, 820, 600, "leafy"),
        (38, -26, 960, 700, "leafy"),
        (39, -14, 760, 560, "leafy"),
        (38, 1, 860, 640, "leafy"),
        (39, 18, 780, 600, "leafy"),
        (18, 27.5, 720, 560, "leafy"),
    ]
)
GARAGE, CARPORT = rectangle(29, -22, 35.5, -14), rectangle(18, -20.5, 24.5, -14)


def garden():
    count = 2 * EAST // STEP + 1, 2 * NORTH // STEP + 1
    grid = [(-EAST + i * STEP, NORTH - j * STEP) for j in range(count[1]) for i in range(count[0])]
    # A greenhouse, which world.js knows by its glass: two gables and the ridge between them.
    west, north, east, south = 23.5, 4, 26.5, 9.5
    base = round(100 * level(25, 6.75))
    ring = [cm(*p) for p in ((east, north), (west, north), (west, south), (east, south))]
    ridge = [cm(25, north), cm(25, south)]
    greenhouse = {
        "glass": True,
        "roof": {
            "p": [v for p in ring for v in (*p, base + 200)]
            + [v for p in ridge for v in (*p, base + 290)],
            "t": [0, 1, 4, 1, 2, 5, 1, 5, 4, 2, 3, 5, 3, 0, 4, 3, 4, 5],
        },
        "walls": [
            [*a, *b, base, [0, base + 200, round(math.dist(a, b)), base + 200]]
            for a, b in zip(ring, ring[1:] + ring[:1], strict=True)
        ],
        "edge": [[0, 1, 2, 3]],
        "posts": [],
        "colors": [0xE6EEE8, 0xE6EEE8],
    }
    fence = [(20, 21), (20, 24.5), (20, 28)]
    return {
        "terrain": {
            "west": -EAST,
            "north": NORTH,
            "step": STEP,
            "nx": count[0],
            "ny": count[1],
            "datum": 0,
            "z": [HEIGHT(*p) for p in grid],
            "colors": [COLOR(*p) for p in grid],
        },
        "houses": [greenhouse],
        "trees": [[*cm(east, south), *rest] for east, south, *rest in TREES],
        "hedges": [[[*cm(*p), high, wide] for p in points] for high, wide, points in HEDGES],
        "low_hedge": 0,
        "hedge_blocks": [
            {"points": [cm(*p) for p in rectangle(-12, -29.5, -8, -28.3)], "height": 120}
        ],
        "paving": [
            ["#c9c2b4", triangles(-4, 4.7, 9, 10)],
            ["#b9b2a6", triangles(-2.2, -8.6, -0.8, -4.7) + triangles(-2.2, -10, 9, -8.6)],
        ],
        "fences": [
            {
                "line": [cm(*p) for p in fence],
                "posts": [cm(*p) for p in fence],
                "height": 110,
                "gap": 12,
                "color": 0x8D938A,
            }
        ],
        "trampolines": [[*cm(-13.5, -8), 400, 0]],
        "roads": [
            {
                "kind": "gravel",
                "triangles": [
                    v for p in triangles(9, -35, 13, -13.5) + triangles(9, -13.5, 37, -5) for v in p
                ],
                "kerbs": [],
            }
        ],
        "lamps": [cm(8.2, -24), cm(8.2, -12)],
        "drains": [cm(15, -9)],
        "covers": [cm(11, -20)],
        "placed": {
            "gates": [
                {"at": units(-43, 2), "angle": math.pi / 2, "width": 2.1, "color": "#24282c"},
                {"at": units(-3, 31), "angle": 0, "width": 2.1, "color": "#24282c"},
            ],
            "tables": [[*units(3, 7.4), 0], [*units(-15, 13), 0.5]],
            "court": [units(*p) for p in ((2, 23.6), (2, 26), (14, 26), (14, 23.6))],
            "stone": units(5.6, -28),
            "goals": [units(-32, 21), units(-17, 26)],
            "carport": [units(*p) for p in CARPORT],
            "garage": [units(*p) for p in GARAGE],
            "caravan": units(*CARAVAN),
            "vegetables": [units(*p) for p in rectangle(29.5, 3, 35, 11)],
            "coop": [units(*p) for p in rectangle(24, 19.5, 35, 26)],
        },
    }


def house():
    solid, brick, glass = Mesh(), Mesh(), Mesh()
    walls = outer_walls(solid, brick, glass) + inner_walls(solid)
    for (west, north, east, south), color in zip(
        ROOMS, (0xC9A67C, 0xB9B2A6, 0xC9A67C, 0xB9B2A6, 0xA9B4B8, 0xC9A67C), strict=True
    ):
        corners = rectangle(west - 7, north - 4.5, east - 7, south - 4.5)
        solid.face(color, *((u, 0.01, v) for u, v in corners))
    tower, slopes = playground(solid)
    parked = [car(solid, 0xB8442C, 21.2, -9.5, 0), car(solid, 0x34549C, 32, -9.8, 90)]
    furniture = furnish()
    # The garden fence, which is only drawn from neighborhood.json.
    furniture.block(20 + 7, 24.5 + 4.5, 0.3, 7)
    outline = [
        rectangle(-4, 4.5, 9, 10),
        rectangle(-2.4, -10.2, 9.2, -4.5),
        rectangle(8.8, -34, 37.2, -4.8),
        rectangle(-20.8, 9.2, -17.4, 12.6),
    ]
    model = {
        "base": {"solid": solid.data(), "glass": glass.data(), "brick": brick.data()},
        "roof": roof(),
        "furniture": {"box": furniture.box, "cylinder": furniture.cylinder},
        "playSurfaces": slopes,
        "caravanSurfaces": caravan_roof(),
        "panels": [
            panel(0, 0, 5, 6),
            panel(0, 9, 3.6, 4.6, glazed=True),
            panel(0, 4, 5, 6),
            panel(0, 4, 11.2, 12.2),
            panel(1, 4.4, 2.4, 3.4),
            panel(1, 6.6, 2.4, 3.4),
        ],
        "posts": [],
        "areas": [[pixels(u + 7, v + 4.5) for u, v in corners] for corners in outline],
    }
    layout = {
        "rooms": [pixels(*room) for room in ROOMS],
        "walls": walls,
        "furniture": furniture.blocked,
        "parked": parked,
        "sceneryRanges": {"solid": [tower], "glass": []},
    }
    return model, layout


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def draw_maps():
    server = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=GAME))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    script = (ROOT / "scripts/draw_map.js").read_text()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        for style, name in MAPS.items():
            # A page each, which releases the previous map's WebGL buffers.
            page = browser.new_page()
            page.goto(f"http://127.0.0.1:{server.server_port}/town/")
            (DESTINATION / name).write_bytes(base64.b64decode(page.evaluate(script, style)))
            page.close()
        browser.close()
    server.shutdown()


def main():
    model, layout = house()
    DESTINATION.mkdir(exist_ok=True)
    for name, data in {"house": model, "interior": layout, "neighborhood": garden()}.items():
        text = json.dumps(data, separators=(",", ":"))
        (DESTINATION / f"{name}.json").write_text(text)
        print(f"{name}.json: {len(text):,} bytes")
    print(f"place in home.js: {[*PLACE, -MIDDLE]}")
    draw_maps()


if __name__ == "__main__":
    main()
