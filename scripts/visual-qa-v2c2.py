import argparse
import csv
import io
import itertools
import json
import shutil
import subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

project = Path(__file__).resolve().parents[1]
root = project / "public"
origin = "http://golf-report.test"
parser = argparse.ArgumentParser(description="Capture and check the V2-C.2 report in Chromium")
parser.add_argument("--output", type=Path, required=True)
parser.add_argument("--chromium", default=shutil.which("chromium"))
args = parser.parse_args()
out = args.output
out.mkdir(parents=True, exist_ok=True)

def fixture(club="Driver", case="mixed", num=10):
    rows = []
    for i in range(num):
        carry = (180 + i % 3 if i < 5 else 220 + i % 3) if case in ("mixed", "tie", "possible") else 205 + i % 4
        offline = 23 + i / 4 if i < (8 if case == "pattern" else 5) and case in ("mixed", "pattern") else i % 3 - 1
        row = {"shot":i+1,"club":club,"carry":carry,"offline":offline,"club_speed":100+i/10,"ball_speed":142+i/10,
               "apex_ft":80+i%4,"launch_direction_deg":4 if offline > 10 else 0,
               "spin_axis":6 if offline > 10 else -2,
               "face_angle_deg": 4 if offline > 10 else 0.1, "face_reference":"local",
               "club_path_deg":1,"attack_angle_deg":2,"dynamic_loft_deg":15,
               "launch_angle_deg":12,"impact_offset_mm":-9+i/10,
               "impact_height_mm":5+i%3,"low_point_distance_in":-1.1,"swing_plane_deg":48,"swing_dir_deg":2,
               "swing_radius_in":45}
        if case in ("missing", "possible"):
            keep=("shot","club","carry","club_speed","ball_speed")
            row = {field:row[field] for field in keep}
            if case == "possible":
                row.update(launch_direction_deg=0, spin_axis=0, offline=0, attack_angle_deg=2, club_path_deg=1,
                    club_speed=87+i/10 if i < 5 else 100+i/10, ball_speed=119+i/10 if i < 5 else 142+i/10,
                    carry_source="measured",carry_independent_of_inputs="true",
                    club_speed_source="measured",club_speed_independent_of_inputs="true",
                    ball_speed_source="measured",ball_speed_independent_of_inputs="true")
        rows.append(row)
    return rows

def encode(rows):
    data=io.StringIO()
    writer=csv.DictWriter(data, fieldnames=list(dict.fromkeys(key for row in rows for key in row)))
    writer.writeheader()
    writer.writerows(rows)
    return data.getvalue()

def tied_facts(page, clubs):
    pairs = [{"a":a+":carry","b":b+":carry","impact":0,"intention":0,"severityFrequency":0}
             for a,b in itertools.combinations(clubs,2)]
    page.evaluate("""comparisons => {
      const base = window.PrioritySession.decideSession;
      window.PrioritySession = { decideSession(input){ return base({...input,comparisons}); } };
    }""", pairs)

def run(browser, rows, name, mobile=False, zh=False, tie_clubs=()):
    page = browser.new_page(viewport={"width":390,"height":844} if mobile else {"width":1180,"height":940},
                            is_mobile=mobile, has_touch=mobile, device_scale_factor=1, color_scheme="light")
    requests = []
    errors = []
    def serve(route):
        url = route.request.url
        requests.append(url)
        if not url.startswith(origin+"/"):
            route.abort()
            return
        path = root / (url[len(origin)+1:] or "index.html")
        route.fulfill(path=str(path)) if path.is_file() else route.fulfill(status=404, body="Not found")
    page.route("**/*",serve)
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(origin)
    if tie_clubs:
        tied_facts(page,tie_clubs)
    page.locator("#s-club").select_option("Unknown")
    if name in ("impact-evidence", "geometry-zh"):
        page.locator("#s-level").select_option("low")
    if zh:
        page.locator("#lang-zh").click()
    page.locator("#file").set_input_files({"name":"synthetic-session.csv","mimeType":"text/csv","buffer":encode(rows).encode()})
    page.locator("#go").click()
    expect(page.locator("#p2")).to_be_visible()
    headings = page.locator("#p2 > [data-report-section]").evaluate_all("nodes=>nodes.map(n=>n.dataset.reportSection)")
    assert headings == ["summary","strengths","priorities","breakdown","technical","measurements","confidence","recap","glossary"]
    assert page.locator("#p2 details[open]").count() == 0
    assert page.locator("#p2").evaluate("el=>el.scrollWidth<=el.clientWidth+1")
    if tie_clubs and len(tie_clubs)>2:
        expect(page.locator("#tie-choices input")).to_have_count(3)
        expect(page.locator("#weak [data-priority-id]")).to_have_count(0)
        page.locator("#tie-choices input").nth(0).check()
        page.locator("#tie-choices input").nth(1).check()
        expect(page.locator("#tie-choices input").nth(2)).to_be_disabled()
        for section in ("weak","bridge","recap"):
            expect(page.locator("#"+section+" [data-priority-id]")).to_have_count(2)
            attrs=page.locator("#"+section+" [data-priority-id]").evaluate_all("items=>items.map(x=>x.dataset.priorityId)")
            assert attrs == json.loads(page.locator("#p2").get_attribute("data-user-priority-choices"))
        page.locator("#tie-choices input").nth(1).uncheck()
        expect(page.locator("#tie-choices input").nth(2)).to_be_enabled()
        for section in ("weak","bridge","recap"):
            expect(page.locator("#"+section+" [data-priority-id]")).to_have_count(1)
    if tie_clubs and len(tie_clubs)==2:
        expect(page.locator("#weak .report-kicker").first).to_contain_text("Equal-standing")
        expect(page.locator("#weak [data-priority-id]")).to_have_count(2)
    if name in ("desktop-en", "desktop-zh", "mobile-en", "mobile-zh"):
        for section in ("weak", "recap"):
            landing = page.locator("#" + section + " [data-priority-id*=':landing']")
            expect(landing.locator(".report-values")).to_contain_text("50%")
            expect(landing.locator(".report-values")).to_contain_text("≥70%")
            expect(landing.locator(".report-values")).not_to_contain_text("±5%")
            expect(landing).to_contain_text("±5%")
    if name == "desktop-en":
        expect(page.locator("#disp polygon")).to_be_visible()
        expect(page.locator("#disp ellipse")).to_be_visible()
        expect(page.locator("#disp circle[tabindex='0']")).to_have_count(10)
        page.locator("#disp circle[tabindex='0']").first.focus()
        page.keyboard.press("Enter")
        expect(page.locator("#dtip")).to_contain_text("Shot 1")
    if name.startswith("possible"):
        expect(page.locator("#recap")).to_contain_text("Investigate")
        expect(page.locator("#bridge")).to_contain_text("Not Determined")
    if name == "impact-evidence":
        expect(page.locator("#bridge")).to_contain_text("Primary Impact Factor: Centeredness of contact")
        expect(page.locator("#recap")).to_contain_text("Focus on")
        expect(page.locator("#recap")).to_contain_text("Improve strike location consistency")
    if name == "pattern":
        expect(page.locator("#bridge")).to_contain_text("Repeated pattern · Consistency problem")
    if name == "geometry-zh":
        geometry = page.locator("#bridge .technical-factor").filter(has_text="本次記錄的讀值").first
        expect(geometry).to_be_visible()
        expect(geometry).to_contain_text("球桿參考")
        expect(geometry).to_contain_text("你的穩定度")
        expect(geometry).to_contain_text("實測對照")
        expect(page.locator("#bridge")).to_contain_text("最低點距離和入射角都有差異")
    if name == "missing-mobile":
        assert page.locator("#disp circle").count()==0
        expect(page.locator("#landing-assessment")).to_contain_text("Not enough readings")
    for id in ("other-measurements","limits","glossary"):
        page.locator("#"+id+" summary").first.click()
    expect(page.locator(".measure-tile")).to_have_count(9)
    if name=="desktop-en":
        page.locator("#more-impact summary").click()
        expect(page.locator("#cons")).to_contain_text("Carry distance")
        expect(page.locator(".measure-tile").first).to_have_attribute("data-overall","attention")
        expect(page.locator(".measure-tile").first.locator(".measure-consistency .measure-good").first).to_be_visible()
        first=page.locator("#gl-list button").first
        first.focus()
        page.keyboard.press("Enter")
        expect(page.get_by_role("dialog")).to_be_visible()
        page.keyboard.press("Escape")
        expect(page.get_by_role("dialog")).not_to_be_visible()
        expect(first).to_be_focused()
    if zh:
        expect(page.locator("html")).to_have_attribute("lang","zh-Hant")
        expect(page.locator("#p2")).to_contain_text("下次練習重點")
        shot = page.locator("#disp circle[tabindex='0']").last
        shot.tap() if mobile else shot.click()
        expect(page.locator("#dtip")).to_contain_text("第 10 球")
        expect(page.locator("#dtip")).to_contain_text("飛行")
        expect(page.locator("#other-measurements")).to_contain_text("擊球點與速度")
        expect(page.locator("#glossary")).to_contain_text("了解你的高爾夫數據")
    if name == "possible-mobile":
        page.get_by_text("Other factors and alternatives", exact=True).first.click()
        page.get_by_text("Conditional model evidence", exact=True).first.click()
        expect(page.locator("#bridge")).to_contain_text("values are unmeasured and remain hypotheses")
    assert page.locator("body").evaluate("el=>el.scrollWidth<=innerWidth+1")
    assert not errors, errors
    assert all(url.startswith(origin+"/") for url in requests), requests
    assert len(requests) < 25, requests
    page.evaluate("scrollTo(0,0)")
    page.screenshot(path=out/(name+".png"), full_page=True, animations="disabled")
    print(name, "PASS", page.locator("#weak [data-priority-id]").count(), "priorities", len(requests), "local requests", flush=True)
    page.close()

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=args.chromium, chromium_sandbox=False)
    run(browser,fixture(),"desktop-en")
    run(browser,fixture(),"desktop-zh",zh=True)
    run(browser,fixture(),"mobile-en",mobile=True)
    run(browser,fixture(),"mobile-zh",mobile=True,zh=True)
    run(browser,fixture(case="missing"),"missing-mobile",mobile=True)
    run(browser,fixture(case="pattern"),"pattern")
    run(browser,fixture(case="possible"),"possible-mobile",mobile=True)
    contact = json.loads(subprocess.check_output(["node", "--input-type=module", "-e",
      'import {driverContact} from "./scripts/fixtures/phase3b-evidence.mjs"; '
      'console.log(JSON.stringify(driverContact().rows));'], cwd=project, text=True))
    contact[-1]["carry"] = 215
    run(browser,contact,"impact-evidence")
    geometry = json.loads(subprocess.check_output(["node", "--input-type=module", "-e",
      'import {ironLow} from "./scripts/fixtures/phase3b-evidence.mjs"; '
      'console.log(JSON.stringify(ironLow("E3")));'], cwd=project, text=True))
    geometry[8]["carry"] = 131
    geometry[9]["carry"] = 129
    for shot in geometry:
        shot["low_point_distance_convention"] = "target_forward_projection_positive_after_impact"
    run(browser,geometry,"geometry-zh",zh=True)
    for clubs in (("Driver","7 Iron"),("Driver","7 Iron","5 Hybrid")):
        run(browser,list(itertools.chain.from_iterable(fixture(club, "tie") for club in clubs)),
          "equal-standing" if len(clubs)==2 else "tie-choice-mobile",mobile=len(clubs)>2,tie_clubs=clubs)
