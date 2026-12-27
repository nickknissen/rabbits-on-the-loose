"""The pause menu, and going on with a level after leaving it or closing the browser."""

from conftest import load
from playwright.sync_api import expect

TAKE = "[u,v,up=0] = targets[0].point; position = [u,v]; elevation = up"


def begin(page, level, rabbit="Stormy", style="regular"):
    page.evaluate(
        """([level,name,style]) => {
            if (style !== styleId) document.querySelector('#styles [value=' + style + ']').click();
            rabbit = name; menu.hidden = true; startMission(level); started = true;
        }""",
        [level, rabbit, style],
    )


def reopen(page):
    page.reload()
    load(page)
    page.locator("#menu .resume").click()


def test_leaving_takes_a_second_choice(game):
    page = game
    begin(page, 0)
    page.evaluate("elapsed = 12")
    page.keyboard.press("Escape")
    paused = page.locator("#paused")
    expect(paused).to_be_visible()
    expect(page.locator("#play-on")).to_be_focused()
    expect(page.locator("#paused-note")).to_contain_text("er gemt")
    # Neither the clock nor the rabbit's keys go on behind it.
    before = page.evaluate("elapsed")
    page.keyboard.press("f")
    page.wait_for_timeout(400)
    assert page.evaluate("[elapsed,powerLeft]") == [before, 0]

    page.keyboard.press("Escape")
    expect(paused).to_be_hidden()
    page.wait_for_function("before => elapsed > before", arg=before)
    # The pause is not on the clock.
    assert page.evaluate("elapsed") < before + 5

    page.locator("#pause").click()
    page.locator("#paused-mute").click()
    expect(page.locator("#paused-mute")).to_contain_text("Lyd fra")
    page.locator("#paused-mute").click()
    page.locator("#leave").click()
    expect(page.locator("#levels")).to_be_visible()
    expect(paused).to_be_hidden()
    expect(page.locator("#levels .resume")).to_be_focused()
    page.locator("#levels .resume").click()
    assert page.evaluate("!game.hidden && level === 0 && elapsed >= 12")


def test_a_closed_browser_goes_on_with_the_level(game):
    page = game
    expect(page.locator("#menu .resume")).to_be_hidden()
    begin(page, 0, style="manga")
    page.evaluate(TAKE)
    page.wait_for_function("collected === 1")
    page.evaluate("elapsed = 33; position = home.slice(); elevation = 0; recharge = 9")
    page.wait_for_function("savedAt > 33 && footing && Math.hypot(footing.position[0]-home[0],footing.position[1]-home[1]) < .01")
    left = page.evaluate("remainingPoints")
    page.reload()
    load(page)
    # It is seen without scrolling, or nobody would know.
    for width, height in ((390, 844), (740, 360), (1280, 720)):
        page.set_viewport_size({"width": width, "height": height})
        box = page.locator("#menu .resume").bounding_box()
        assert box["x"] >= 0 and box["x"] + box["width"] <= width and box["y"] + box["height"] <= height, (width, box)
    page.locator("#menu .resume").click()
    assert page.evaluate("[styleId,level,rabbit,collected,started]") == ["manga", 0, "Stormy", 1, False]
    assert page.evaluate("remainingPoints") == left
    assert page.evaluate("targets.length") == len(left)
    assert 33 < page.evaluate("elapsed") < 60
    assert page.evaluate("recharge > 0 && Math.hypot(position[0]-home[0],position[1]-home[1]) < .1")

    # A level only opened by mistake does not take its place, and a finished one leaves nothing.
    page.evaluate("showLevels(); startMission(1); started = true")
    page.wait_for_function("elapsed > 1.2")
    page.evaluate("showLevels()")
    assert page.evaluate("savedRun().level") == 0
    page.locator("#levels .resume").click()
    page.evaluate("finishMission()")
    assert page.evaluate("savedRun()") is None
    page.reload()
    load(page)
    expect(page.locator("#menu .resume")).to_be_hidden()


def test_the_way_home_a_hiding_place_and_a_race_are_kept(game):
    page = game
    # With every carrot taken, the way home is what is left.
    begin(page, 0)
    page.evaluate(TAKE + "; while (remainingPoints.length) take(remainingPoints[0]); saveRun()")
    goal = page.locator("#goal").text_content()
    reopen(page)
    expect(page.locator("#goal")).to_have_text(goal)
    assert page.evaluate("targets.length === 1 && targets[0].returning && !remainingPoints.length")

    page.evaluate("showLevels()")
    begin(page, page.evaluate("missions.findIndex(stage => stage.hides)"))
    hide = page.evaluate("elapsed = 11, saveRun(), hide")
    reopen(page)
    assert page.evaluate("hide") == hide

    page.evaluate("showLevels(); opponent = 'hard'")
    begin(page, page.evaluate("missions.findIndex(stage => stage.race)"))
    page.evaluate("rival.taken = 2; collected = 1; remainingPoints.splice(0,3); saveRun(); started = false")
    reopen(page)
    expect(page.locator("#versus")).to_have_text("Stormy1–2Snefnug")
    assert page.evaluate("[opponent,remainingPoints.length]") == ["hard", 6]


def test_a_save_that_does_not_fit_is_left_out(game):
    page = game
    begin(page, 0)
    page.evaluate("elapsed = 11; saveRun(); showLevels()")
    for change in ("run.name = 'En anden'", "run.left = [99]", "run.footing = {}", "delete run.trace", "run.style = 'x'"):
        assert page.evaluate(
            """change => {
                const good = localStorage.getItem(runKey), run = JSON.parse(good);
                new Function('run',change)(run);
                localStorage.setItem(runKey,JSON.stringify(run));
                const found = savedRun();
                localStorage.setItem(runKey,good);
                return [found,!!savedRun()];
            }""",
            change,
        ) == [None, True], change
