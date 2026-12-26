"""What the styles, the home and the town show."""

import pytest
from conftest import load
from playwright.sync_api import expect

# To the yard south of the church, by its place in town.
REACH_TOWN = """async () => {
    position = inTown(-33,-100);
    pages.follow(position);
    for (let i=0; i<400 && !cell(position); i++) {
        await new Promise(done => setTimeout(done,25));
        pages.follow(position);
    }
    return cell(position) > 0;
}"""


def test_hidden_discoveries(page, url):
    page.goto(url)
    load(page)
    page.get_by_role("button", name="Snefnug").click()
    page.locator("#missions button").first.click()
    result = page.evaluate(
        """() => {
            cancelAnimationFrame(frame);
            const score = collected;
            position = trampolines[0].slice(0,2); elevation = velocity = 0;
            takeOff();
            const leap = discovery.textContent;
            const messages = [];
            for (const [grid,match] of [
                [caravanFloors, i => caravanFloors[i]>2],
                [hedgeTops, i => hedgeTops[i] && floors[i]<4],
                [playFloors, i => playFloors[i]>.7],
            ]) {
                const i = grid.findIndex((value,i) => value && match(i) && floors[i]<Infinity);
                if (i<0) return {missing:true};
                position = [west+(i%columns)/resolution,north+Math.floor(i/columns)/resolution];
                elevation = floors[i]; velocity = 0;
                checkDiscoveries();
                messages.push(discovery.textContent);
            }
            const before = discoveries.size;
            checkDiscoveries();
            return {leap,messages,before,after:discoveries.size,score,collected,visible:!discovery.hidden};
        }"""
    )
    assert not result.get("missing")
    assert "Superhop" in result["leap"]
    assert ["Campingkanin", "Hækkanin", "Rutsjebanekaninen"] == [
        message.split()[0] for message in result["messages"]
    ]
    assert result["before"] == result["after"] == 4
    assert result["score"] == result["collected"] and result["visible"]


@pytest.mark.parametrize("style", ["regular", "medieval"])
def test_doors_swing_on_hinges(shared_game, style):
    page = shared_game
    page.locator(f"#styles button[value={style}]").click()
    result = page.evaluate(
        """async () => {
            const house = await (await fetch('home/house.json')).json();
            const door = house.panels.find(panel => !panel.port);
            const hingeX = door.x-Math.cos(door.yaw)*door.width/2;
            const hingeZ = door.z+Math.sin(door.yaw)*door.width/2;
            let pivot;
            world.stage.scene.traverse(obj => {
                if (obj.isGroup && Math.abs(obj.position.x-hingeX)<.0001 &&
                    Math.abs(obj.position.z-hingeZ)<.0001 && obj.children.length) pivot = obj;
            });
            const [east,south] = rabbitHome.plan.corner;
            const x = 75+1.36*(east+door.x), z = 68.2+1.36*(south+door.z);
            world.updateDoors([x+100,z+100]);
            const closed = pivot.rotation.y, anchor = pivot.position.toArray();
            world.updateDoors([x,z]);
            const open = pivot.rotation.y, scale = pivot.scale.toArray();
            world.updateDoors([x+100,z+100]);
            return {closed,open,again:pivot.rotation.y,anchor,after:pivot.position.toArray(),scale};
        }"""
    )
    assert abs(abs(result["open"] - result["closed"]) - 1.5708) < 0.001
    assert result["again"] == result["closed"]
    assert result["anchor"] == result["after"] and result["scale"] == [1, 1, 1]


def test_terrain_matches_ground_and_jumps(shared_game):
    page = shared_game
    result = page.evaluate(
        """async () => {
            const T = await import('./three.module.min.js');
            const ray = new T.Raycaster(), samples = [[75,68.2],[20,30],[60,45],[125,105]];
            const ground = samples.map(([u,v]) => {
                ray.set(new T.Vector3(u,100,v),new T.Vector3(0,-1,0));
                const hit = ray.intersectObject(world.stage.ground)[0];
                return {height:terrainAt(u,v), mesh:hit?.point.y};
            });
            let jump;
            for (let z=-20; z<110 && !jump; z+=2) for (let x=-40; x<130 && !jump; x+=2) {
                const start=[x,z], end=[x+.05,z];
                if (!walkable[cell(start)] || !walkable[cell(end)] || roofAt(start) ||
                    Math.abs(terrainAt(...start)-terrainAt(...end))<.001) continue;
                position=start; elevation=1; velocity=4;
                const before=terrainAt(...position)+elevation;
                moveRabbit(1,0,.05,.01);
                if (position[0]===x) continue;
                jump={before,after:terrainAt(...position)+elevation};
            }
            return {ground,jump};
        }"""
    )
    assert (
        max(row["height"] for row in result["ground"])
        - min(row["height"] for row in result["ground"])
        > 1
    )
    assert all(abs(row["height"] - row["mesh"] - 0.01) < 0.001 for row in result["ground"])
    assert (
        result["jump"] and abs(result["jump"]["after"] - result["jump"]["before"] - 0.039) < 0.001
    )


def test_petanque_trophy(page, url):
    page.goto(url)
    load(page)
    page.get_by_role("button", name="Snefnug").click()
    page.get_by_role("button", name="Gå på opdagelse").click()
    result = page.evaluate(
        """async () => {
            cancelAnimationFrame(frame);
            const [a,b,c,d] = (await (await fetch('home/neighborhood.json')).json()).placed.court;
            const mix = (p,q,t) => p.map((value,i) => value+(q[i]-value)*t);
            const at = (s,t) => mix(mix(a,b,s),mix(d,c,s),t);
            // Behind the red boule, pushing it down the court to the ring.
            const ball = at(.5,.78), ring = at(.5,.12), angle = Math.atan2(ring[1]-ball[1],ring[0]-ball[0]);
            position = [ball[0]-Math.cos(angle)*.8,ball[1]-Math.sin(angle)*.8];
            stickX = Math.cos(angle+world.cameraYaw); stickY = Math.sin(angle+world.cameraYaw);
            const draw = world.draw;
            world.draw = () => {};
            for (let i=0; i<280; i++) {
                if (i === 14) stickX = stickY = 0;
                tick(lastTime+1000/60);
                cancelAnimationFrame(frame);
            }
            world.draw = draw;
            return {message:discovery.textContent,found:found.has('boules')};
        }"""
    )
    assert "pétanquepokalen" in result["message"]
    assert result["found"]


def test_the_moon_has_its_own_gravity_levels_and_stars(page, url):
    page.goto(url)
    load(page)
    assert page.evaluate("[gravity,leap]") == [20, 16]
    page.locator("#styles button[value=moon]").click()
    assert page.evaluate("[gravity,leap]") == [6, 12]
    page.get_by_role("button", name="Snefnug").click()
    expect(page.locator("#missions button").first).to_contain_text("De første hop")
    expect(page.locator("#ability-info")).to_contain_text("Tyngdekraften er lav")
    # Finished before the first frame, which takes software WebGL many seconds to draw.
    page.evaluate("startMission(0); elapsed = 12.3; finishMission()")
    expect(page.locator("#summary")).to_contain_text("Bedste tid 12,3 s")
    page.locator("#all-levels").click()
    first = page.locator("#missions button").first
    expect(first).to_contain_text("Bedste 12,3 s")
    page.locator("#change").click()
    page.locator("#styles button[value=regular]").click()
    page.get_by_role("button", name="Snefnug").click()
    expect(first).to_contain_text("I haven")
    expect(first).to_contain_text("☆")
    expect(first).not_to_contain_text("Bedste")
    expect(page.locator("#ability-info")).not_to_contain_text("Tyngdekraften")
    # Reloading keeps both apart.
    page.reload()
    page.locator("#styles button[value=moon]").click()
    page.get_by_role("button", name="Snefnug").click()
    expect(first).to_contain_text("Bedste 12,3 s")
    page.locator("#change").click()
    page.locator("#styles button[value=regular]").click()
    load(page)
    assert page.evaluate("[gravity,leap]") == [20, 16]


def test_a_town_level_begins_and_ends_in_town(page, url):
    page.goto(url)
    load(page)
    page.get_by_role("button", name="Snefnug").click()
    page.locator("#missions button").nth(5).click()
    page.wait_for_function("cell(position) > 0")
    expect(page.locator("#discovery")).to_be_hidden()
    assert page.evaluate("Math.hypot(position[0]-home[0],position[1]-home[1])") > 100
    page.evaluate("""() => {
        cancelAnimationFrame(frame);
        for (const point of mission.points) {
            position = point.slice(0,2);
            collect();
        }
    }""")
    expect(page.locator("#count")).to_have_text("5 / 5")
    expect(page.locator("#goal")).to_have_text("Hop til flagstangen!")
    page.evaluate("position = home.slice(); collect()")
    expect(page.locator("#result")).to_be_hidden()
    page.evaluate("position = mission.goal.point.slice(); collect()")
    expect(page.locator("#congrats")).to_have_text("Snefnug er i mål!")
    page.locator("#next").click()
    assert page.evaluate("mission.name") == "Storkampen"


def test_landmarks_are_drawn_in_every_style(page, url):
    page.goto(url)
    load(page)
    page.evaluate("rabbit = 'Snefnug'; startMission(null,exploration); cancelAnimationFrame(frame)")
    assert page.evaluate(REACH_TOWN)
    page.wait_for_function(
        "() => { pages.follow(position); return [...town.parts.values()].every(p => p.data); }"
    )
    for style in ("regular", "manga", "medieval", "moon"):
        page.evaluate("style => document.querySelector(`#styles [value=${style}]`).click()", style)
        pieces, signs = page.evaluate("""() => {
            const {renderer,scene} = world.stage, render = renderer.render;
            renderer.render = () => {};
            for (let i=0; i<60; i++) world.draw(1000,position,false,[],false,0,0);
            renderer.render = render;
            let pieces = 0, signs = 0;
            scene.traverse(part => {
                if (part.name !== 'landmarks') return;
                part.traverse(child => {
                    if (child.name === 'ink') return;
                    pieces += child.count || 0;
                    signs += !child.isInstancedMesh && !!child.material?.map;
                });
            });
            return [pieces,signs];
        }""")
        assert pieces > 1000 and signs >= 1, style


def test_map_follows_the_rabbit_into_town(page, url):
    page.goto(url)
    load(page)
    page.evaluate("rabbit = 'Snefnug'; startMission(null,exploration); view3D(false)")
    board = page.locator("#board")
    expect(board).to_have_attribute("data-map", "home")
    assert page.evaluate(REACH_TOWN)
    expect(board).to_have_attribute("data-map", "town")
    assert "town/map-regular.webp" in board.evaluate("el => getComputedStyle(el).backgroundImage")
    where = page.evaluate("[parseFloat(player.style.left),parseFloat(player.style.top)]")
    assert all(5 < value < 95 for value in where)
    expect(board.locator(".mound").first).to_be_hidden()
    page.evaluate("position = home.slice()")
    expect(board.locator(".mound").first).to_be_visible()
    expect(board).to_have_attribute("data-map", "home")


def test_town_is_drawn_around_the_rabbit_and_released(page, url):
    page.goto(url)
    load(page)
    page.evaluate("rabbit = 'Snefnug'; startMission(null,exploration); cancelAnimationFrame(frame)")
    # Drawn without rendering, which takes seconds on software WebGL.
    draw = """() => {
        const {renderer,scene} = world.stage, render = renderer.render;
        renderer.render = () => {};
        for (let i=0; i<60; i++) world.draw(1000,position,false,[],false,0,0);
        renderer.render = render;
        return scene.children.filter(part => part.name === 'town').map(part => part.uuid);
    }"""
    loaded = "() => { pages.follow(position); return [...town.parts.values()].every(p => p.data); }"
    page.wait_for_function(loaded)
    at_home = set(page.evaluate(draw))
    assert page.evaluate(REACH_TOWN)
    page.wait_for_function(loaded)
    at_church = set(page.evaluate(draw))
    assert len(at_church) > 6 and not at_church & at_home
    for style in ("manga", "medieval", "moon"):
        page.evaluate("style => document.querySelector(`#styles [value=${style}]`).click()", style)
        restyled = set(page.evaluate(draw))
        assert len(restyled) == len(at_church) and not restyled & at_church, style
    page.evaluate("position = home.slice()")
    page.wait_for_function(loaded)
    assert len(page.evaluate(draw)) == len(at_home)


def test_every_style_makes_a_picture(page, url):
    page.set_viewport_size({"width": 480, "height": 320})
    page.goto(url)
    load(page)
    page.evaluate("rabbit = 'Snefnug'; startMission(null,exploration); cancelAnimationFrame(frame)")
    pictures = set()
    for style in ("regular", "manga", "medieval", "moon"):
        page.evaluate("style => document.querySelector(`#styles [value=${style}]`).click()", style)
        error, colors, middle = page.evaluate("""() => {
            window.drawing = true;
            world.draw(1000,position,false,[],false,0,0);
            window.drawing = false;
            const gl = world.stage.renderer.getContext();
            const wide = gl.drawingBufferWidth, high = gl.drawingBufferHeight;
            const pixels = new Uint8Array(wide*high*4), colors = new Set();
            gl.readPixels(0,0,wide,high,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
            for (let i=0; i<pixels.length; i+=4) colors.add(pixels.slice(i,i+3).join());
            return [gl.getError(),colors.size,[...colors].slice(0,50).join(' ')];
        }""")
        assert error == 0 and colors > 200, style
        pictures.add(middle)
    assert len(pictures) == 4


@pytest.mark.parametrize("style", ["manga", "medieval", "moon"])
def test_style_artwork_behind_every_screen(shared_game, style):
    page = shared_game
    page.locator(f"#styles button[value={style}]").click()
    for screen in ("#menu", "#levels", "#wardrobe", "#result"):
        artwork = page.locator(screen).evaluate("el => getComputedStyle(el).backgroundImage")
        assert f"garden-{style}.webp" in artwork, screen


def test_rabbit_styles(page, url):
    page.set_viewport_size({"width": 390, "height": 844})
    page.goto(url)
    selected = page.locator("#styles [aria-pressed=true]")
    expect(selected).to_have_text("Almindelig")
    artwork = """() => ['#menu', '.choice .bunny', '.choice .stormy'].map(selector =>
        getComputedStyle(document.querySelector(selector)).backgroundImage)"""
    regular = page.evaluate(artwork)
    page.get_by_role("button", name="Manga").click()
    page.reload()
    expect(selected).to_have_text("Manga")
    load(page)
    background, snow, storm = page.evaluate(artwork)
    assert "garden-manga.webp" in background
    assert "lops-manga.webp" in snow and snow == storm
    expect(page.locator("#world")).to_have_css("filter", "none")
    assert "map-manga.webp" in page.locator("#board").evaluate("el => el.style.backgroundImage")
    assert page.evaluate("finds.find(f => f.key === 'slide').message") == "Op i pagoden! 🏯"
    costumes = "() => world.stage.actors.children.filter(b => b.getObjectByName('costume')).length"
    assert page.evaluate(costumes) == 2
    finishes = """() => {
        const {roof} = world.stage;
        const tile = roof.children[0].material[1];
        const wall = roof.parent.children.find(child => child.material?.map)?.material;
        return [tile.map.uuid,wall.map.uuid];
    }"""
    manga = page.evaluate(finishes)
    features = """() => {
        const counts = {};
        world.stage.scene.traverseVisible(obj => {
            if (obj.name) counts[obj.name] = (counts[obj.name] || 0) + 1;
        });
        return counts;
    }"""
    # One frame positions the sky and picks the outlines close enough to draw.
    page.evaluate(
        """() => {
            document.querySelector('#game').hidden = canvas.hidden = false;
            world.draw(1000,home,false,[],false,0,0);
            document.querySelector('#game').hidden = canvas.hidden = true;
        }"""
    )
    counts = page.evaluate(features)
    assert counts["torii"] == 4 and counts["pagoda"] == 1 and counts["carp-streamer"] == 3
    for name in (
        "tatami-home",
        "manga-sky",
        "cherry-blossom",
        "falling-petals",
        "power-lines",
        "festival-wagon",
        "noodle-shop",
        "pavilion",
        "hen-temple",
        "bamboo-fence",
        "drum-studs",
        "hedge",
        "ink",
    ):
        assert counts[name] > 0, name
    assert "garden-fence-net" not in counts and "medieval-hall" not in counts
    page.set_viewport_size({"width": 844, "height": 390})
    page.get_by_role("button", name="Middelalder").click()
    expect(selected).to_have_text("Middelalder")
    background, snow, storm = page.evaluate(artwork)
    assert "garden-medieval.webp" in background
    assert "lops-medieval.webp" in snow and snow == storm
    expect(page.locator(".choices")).to_have_css("filter", "none")
    assert page.evaluate("finds.find(f => f.key === 'car').label") == "en legetøjshest"
    crossing = """() => {
        position = [hill.x,hill.z+6];
        velocity = elevation = 0;
        moveRabbit(0,-1,6,1);
        const top = elevation;
        moveRabbit(0,-1,6,1);
        return [top,elevation,hill.z-position[1]];
    }"""
    assert page.evaluate(crossing) == pytest.approx([1.16, 0, 6])
    page.evaluate("position = [hill.x,hill.z]; elevation = floorAt(position)")
    assert page.evaluate("!canEnter([hill.x+1.48,hill.z])")
    assert "map-medieval.webp" in page.locator("#board").evaluate("el => el.style.backgroundImage")
    assert "sepia" in page.locator("#world").evaluate("el => getComputedStyle(el).filter")
    assert page.evaluate("world.stage.scene.background.getHex()") == 0xFFCD86
    streets = "world.stage.scene.getObjectByName('medieval-streets').visible"
    assert page.evaluate(streets)
    counts = page.evaluate(features)
    for name in ("ink", "torii", "tatami-home", "manga-sky", "falling-petals", "bamboo-fence"):
        assert name not in counts, name
    assert counts["watchtower"] == 1 and counts["archery"] == counts["iron-hinged-gate"] == 2
    assert counts["herb-garden"] == counts["tavern-table"] == 2
    for name in (
        "medieval-hall",
        "stable",
        "smithy",
        "henhouse",
        "hide-lacing",
        "timber-stakes",
        "boundary-wall",
        "boundary-palisade",
    ):
        assert counts[name] > 0
    assert "hedge" not in counts and "garden-fence-net" not in counts
    transport = """() => {
        const names = [];
        world.stage.scene.traverseVisible(obj => {
            if (['horse-cart','longboat','wagon'].includes(obj.name)) names.push(obj.name);
        });
        return names.sort();
    }"""
    assert page.evaluate(transport) == ["horse-cart"] * 2 + ["wagon"]
    medieval = page.evaluate(finishes)
    assert medieval[0] != manga[0] and medieval[1] != manga[1]
    page.get_by_role("button", name="Månebase").click()
    expect(selected).to_have_text("Månebase")
    background, snow, storm = page.evaluate(artwork)
    assert "garden-moon.webp" in background
    assert "lops-moon.webp" in snow and snow == storm
    assert "map-moon.webp" in page.locator("#board").evaluate("el => el.style.backgroundImage")
    assert page.evaluate(costumes) == 2
    page.evaluate(
        """() => {
            document.querySelector('#game').hidden = canvas.hidden = false;
            world.draw(1000,home,false,[],false,0,0);
            document.querySelector('#game').hidden = canvas.hidden = true;
        }"""
    )
    counts = page.evaluate(features)
    assert counts["airlock"] == 4 and counts["rocket-tower"] == 1
    assert counts["moon-buggy"] == 2 and counts["moon-rover"] == 1
    assert page.evaluate(transport) == []
    for name in (
        "moon-station",
        "moon-sky",
        "earth",
        "moon-dust",
        "saucer",
        "moon-rover",
        "rocket-hangar",
        "solar-canopy",
        "bio-dome",
        "light-fence",
        "launch-pad",
        "base-lights",
    ):
        assert counts[name] > 0, name
    for name in ("medieval-hall", "tatami-home", "ink", "manga-sky", "watchtower", "wagon"):
        assert name not in counts, name
    page.get_by_role("button", name="Almindelig").click()
    expect(page.locator("#world")).to_have_css("filter", "none")
    assert page.evaluate(artwork) == regular
    assert page.evaluate("finds.find(f => f.key === 'car').label") == "en legetøjsbil"
    assert page.evaluate(crossing) == pytest.approx([0, 0, 6])
    assert not page.evaluate(streets)
    counts = page.evaluate(features)
    assert counts["hedge"] > 0 and counts["garden-fence-net"] > 0
    assert "watchtower" not in counts and "boundary-wall" not in counts
    assert "medieval-hall" not in counts and "tatami-home" not in counts
    assert "ink" not in counts and "manga-sky" not in counts
    for name in ("moon-station", "moon-sky", "saucer", "moon-buggy", "moon-rover"):
        assert name not in counts, name
    assert page.evaluate("world.stage.ground.material.map") is None
    assert page.evaluate(transport) == []
    assert page.evaluate(costumes) == 0
    assert page.evaluate("world.stage.roof.children[0].material.vertexColors")
    assert page.evaluate("world.stage.scene.background.getHex()") == 0xACE1FC
