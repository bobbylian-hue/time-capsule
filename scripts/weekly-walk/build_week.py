"""Turns a short week plan (xinyi-week.json) into the data the demo plays.

The plan names items; places, prompts, prices, words and lessons come from the item bank, and the streets between the
pins from OpenStreetMap foot routing. Stops with a clear message if the plan breaks a rule, so a bad week never ships.
Run: python3 -I scripts/weekly-walk/build_week.py scripts/weekly-walk/xinyi-week.json mobile/src/features/demo/week.json
"""
import json, math, re, subprocess, sys, time
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
LESSON_SQL = REPO / "supabase/migrations/20261223073535_taipei_mandarin_todays_hunt.sql"
OSRM = "https://routing.openstreetmap.de/routed-foot/route/v1/foot/"
CITY = {"taipei": (25.033667, 121.56481)}
WALK_M = (1500, 2600)


def fail(msg): sys.exit("Week not built: " + msg)
def metres(a, b): return math.hypot((a[1] - b[1]) * 111320 * math.cos(math.radians(a[0])), (a[0] - b[0]) * 110540)


def lesson_bank():
    text = LESSON_SQL.read_text()
    s = r"'((?:[^']|'')*)'"
    q = lambda v: v.replace("''", "'")
    words = {m[0]: {"id": m[0], "zh": q(m[1]), "pinyin": q(m[2]), "en": q(m[3]), "picture": m[4] or None}
             for m in re.findall(rf"\({s}, {s}, {s}, {s}, (?:null|{s})\)", text)}
    lessons = {}
    for m in re.findall(rf"\({s}, '(listen|build|sign)', {s}, {s}, {s}, {s}, array\[([^\]]*)\], array\[([^\]]*)\]\)", text):
        ids = lambda v: re.findall(r"'([^']+)'", v)
        options = ids(m[7])
        lessons[m[0]] = {"lesson_id": m[0], "kind": m[1], "prompt_zh": q(m[2]), "prompt_en": q(m[3]), "text_zh": q(m[4]), "text_pinyin": q(m[5]),
                         "answer": ids(m[6]), "options": options, "words": [words[w] for w in options]}
    return lessons


def street(a, b):
    """The footpath between two spots as [lat, lng] points, thinned to about 2 m, and its length."""
    # curl, because the Python that comes with macOS can't open this server's secure connection.
    url = f"{OSRM}{a[1]},{a[0]};{b[1]},{b[0]}?overview=full&geometries=geojson"
    r = json.loads(subprocess.run(["curl", "-sSf", "-m", "30", "-A", "course-check/0.1", url], check=True, capture_output=True).stdout)["routes"][0]
    time.sleep(1)
    return thin([[lat, lng] for lng, lat in r["geometry"]["coordinates"]], 2), round(r["distance"])


def thin(p, tol):
    if len(p) < 3: return p
    k = math.cos(math.radians(p[0][0]))
    (ay, ax), (by, bx) = p[0], p[-1]
    ax, bx = ax * k, bx * k
    span = math.hypot(bx - ax, by - ay) or 1e-12
    far = [abs((bx - ax) * (ay - y) - (ax - x * k) * (by - ay)) / span for y, x in p[1:-1]]
    i = max(range(len(far)), key=far.__getitem__) + 1
    return thin(p[:i + 1], tol)[:-1] + thin(p[i:], tol) if far[i - 1] * 111000 > tol else [p[0], p[-1]]


def main(plan_file, out_file):
    plan = json.loads(Path(plan_file).read_text())
    pool = {r["id"]: r for r in json.loads((REPO / "supabase/seed-data/question-pool.json").read_text())}
    lessons, home = lesson_bank(), CITY[plan["city"]]
    first = lambda s: re.split("，|, ", s)[0]
    learned, by_walk, days, used = set(), {}, [], set()

    def lesson(key):
        if key not in lessons: fail(f"no lesson called {key}")
        return lessons[key]

    for d, day in enumerate(plan["days"], 1):
        if len(day["pins"]) != 3: fail(f"day {d} needs 3 pins")
        quests, at = [], home
        for n, pin in enumerate(day["pins"], 1):
            q = {"quest_id": f"d{d}-{n}", "ordinal": n, "image": pin["image"]}
            if "game" in pin:
                q |= {"type": "catch", "name_zh": pin["game"][0], "name_en": pin["game"][1], "catch_count": 3, "spot": pin["at"]}
            else:
                r = pool.get(pin["item"]) or fail(f"no item called {pin['item']}")
                if pin["item"] in used: fail(f"{pin['item']} is used twice")
                used.add(pin["item"])
                q |= {"type": r["type"], "item": r["id"], "name_zh": first(r["place_zh"]), "name_en": first(r["place_en"]), "spot": [r["location_lat"], r["location_lng"]], "source": r["source_url"], "checked_on": r["checked_on"]}
                if r["type"] == "price":
                    q["price"] = {"place_zh": q["name_zh"], "place_en": q["name_en"], "prompt_zh": r["prompt_zh"], "prompt_en": r["prompt_en"], "currency": r["currency"], "rate": r["rate"], "tries_left": 3}
                    q["secret"] = {"usd": r["usd"], "local": r["local_amount"]}
                else:
                    choices = [{"zh": z, "en": e} for z, e in pin["choices"]] if "choices" in pin else r["choices"]
                    if not choices: fail(f"{r['id']} is a typed question: give it choices in the plan")
                    q["question"] = {"kind": "choice", "prompt_zh": r["prompt_zh"], "prompt_en": r["prompt_en"], "choices": choices}
                    q["secret"] = {"choice": pin.get("answer", 0 if "choices" in pin else r["answer"])}
            if "lesson" in pin:
                if "game" in pin: fail(f"day {d}: a game has no lesson")
                q["lesson"] = lesson(pin["lesson"])
                learned |= set(q["lesson"]["answer"])
            q["path"], q["metres"] = street(at, q["spot"])
            at = q["spot"]
            if "walk" in pin:
                q["walk"] = pin["walk"]
                by_walk[pin["walk"]] = q
            quests.append(q)
        days.append({"title_zh": day["title"][0], "title_en": day["title"][1], "quests": quests})

    stops, line, total = [], [], 0
    for n, s in enumerate(plan["saturday"]["stops"], 1):
        q = by_walk.get(s.get("of")) if "of" in s else {}
        if q is None: fail(f"Saturday stop {n} was never met at home")
        stop = {"id": f"walk-{n}", "n": n, "ask": s["ask"], "name_zh": s.get("name", [q.get("name_zh")])[0], "name_en": s.get("name", [0, q.get("name_en")])[1], "spot": s.get("at") or q["spot"], "image": q.get("image", "tpl:square")}
        if "scene" in s: stop["scene"] = s["scene"]
        if s["ask"] == "question": stop["quest"] = q["quest_id"]
        if s["ask"] == "lesson":
            stop["lesson"] = lesson(s["lesson"])
            new = set(stop["lesson"]["answer"]) - learned
            if new: fail(f"Saturday stop {n} asks for {', '.join(new)}, which the week never taught")
        if stops:
            stop["path"], stop["metres"] = street(stops[-1]["spot"], stop["spot"])
            if not 100 <= stop["metres"] <= 700: fail(f"{stop['metres']} m to Saturday stop {n}")
            total += stop["metres"]
        stops.append(stop)
    if not WALK_M[0] <= total <= WALK_M[1]: fail(f"the walk is {total} m")
    out = {"days": days, "walk": {"title_zh": plan["saturday"]["title"][0], "title_en": plan["saturday"]["title"][1], "metres": total, "stops": stops}}
    five = lambda v: round(v, 5) if isinstance(v, float) else [five(x) for x in v] if isinstance(v, list) else {k: five(x) for k, x in v.items()} if isinstance(v, dict) else v
    Path(out_file).write_text(json.dumps(five(out), ensure_ascii=False, separators=(",", ":")) + "\n")
    print(f"{len(days)} days, {len(learned)} words, walk {total} m, {Path(out_file).stat().st_size} bytes")


if __name__ == "__main__":
    main(*sys.argv[1:3])
