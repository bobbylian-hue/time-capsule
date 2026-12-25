"""Prototype: one on-foot course near Taipei 101 from seeded Wayposts + question pool.

Reads migrations (read only), calls FOSSGIS OSRM foot routing at low volume
(one table call + one route call per shown course), writes a JSON cache.
Pure Python (shapely not installed). Run: python3 -I course_prototype.py
"""
import json, math, random, re, sys, urllib.request
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
OUT = Path(__import__("tempfile").gettempdir())
MIG = REPO / "supabase/migrations"
BORDER = REPO / "scripts/data/city-borders/taipei.geojson"
OSRM = "https://routing.openstreetmap.de/routed-foot/"
UA = "course-check/0.1"
RADIUS_M = 1300          # candidate radius around the Landmark
LEG_MIN, LEG_MAX = 150, 600
TOTAL_MIN, TOTAL_MAX = 1500, 2500

# ---------- SQL seed reader (only what the seeds use: strings, numbers, booleans) ----------
def split_statements(text):
    out, buf, q = [], [], False
    for ch in text:
        if ch == "'":
            q = not q
        if ch == ";" and not q:
            out.append("".join(buf)); buf = []
        else:
            buf.append(ch)
    out.append("".join(buf))
    return out

def parse_tuples(body):
    rows, depth, q, cur = [], 0, False, []
    i = 0
    while i < len(body):
        ch = body[i]
        if ch == "'" :
            if q and i + 1 < len(body) and body[i + 1] == "'":
                cur.append("''"); i += 2; continue
            q = not q
        if not q and ch == "(":
            depth += 1
            if depth == 1:
                cur = []; i += 1; continue
        if not q and ch == ")" and depth == 1:
            rows.append(split_values("".join(cur))); depth -= 1; i += 1; continue
        if depth >= 1:
            cur.append(ch)
        i += 1
    return rows

def split_values(s):
    vals, q, cur, i = [], False, [], 0
    while i < len(s):
        ch = s[i]
        if ch == "'":
            if q and i + 1 < len(s) and s[i + 1] == "'":
                cur.append("'"); i += 2; continue
            q = not q; i += 1; continue
        if ch == "," and not q:
            vals.append("".join(cur).strip()); cur = []; i += 1; continue
        cur.append(ch); i += 1
    vals.append("".join(cur).strip())
    return [conv(v) for v in vals]

def conv(v):
    if v == "true": return True
    if v == "false": return False
    if v == "null": return None
    try:
        return float(v) if "." in v else int(v)
    except ValueError:
        return v

def seed_rows(path, table):
    """Yield dicts for every insert into public.<table> in a migration."""
    text = path.read_text()
    for st in split_statements(text):
        m = re.search(r"insert into public\.(\w+)\s*\(([^)]*)\)\s*values(.*)", st, re.S | re.I)
        if not m or m.group(1) != table:
            continue
        cols = [c.strip() for c in m.group(2).split(",")]
        for vals in parse_tuples(m.group(3)):
            if len(vals) == len(cols):
                yield dict(zip(cols, vals))

# ---------- geo helpers ----------
R = 6371000.0
def hav(a, b):
    la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    d = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 2 * R * math.asin(math.sqrt(d))

def to_xy(p, ref):  # equirectangular metres around ref (lat,lng)
    return ((p[1] - ref[1]) * 111320 * math.cos(math.radians(ref[0])), (p[0] - ref[0]) * 110574)

def seg_cross(p1, p2, p3, p4):
    def orient(a, b, c):
        return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    d1, d2 = orient(p3, p4, p1), orient(p3, p4, p2)
    d3, d4 = orient(p1, p2, p3), orient(p1, p2, p4)
    return (d1 * d2 < 0) and (d3 * d4 < 0)

def bearing(a, b):
    la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    y = math.sin(lo2 - lo1) * math.cos(la2)
    x = math.cos(la1) * math.sin(la2) - math.sin(la1) * math.cos(la2) * math.cos(lo2 - lo1)
    return (math.degrees(math.atan2(y, x)) + 360) % 360

def turn(b1, b2):
    d = abs(b2 - b1) % 360
    return 360 - d if d > 180 else d

def point_in_poly(pt, ring):
    x, y = pt[1], pt[0]  # lng, lat
    inside = False
    for i in range(len(ring)):
        x1, y1 = ring[i]; x2, y2 = ring[i - 1]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            inside = not inside
    return inside

def load_border():
    g = json.loads(BORDER.read_text())
    geom = g["geometry"] if "geometry" in g else g["features"][0]["geometry"]
    poly = geom["coordinates"][0] if geom["type"] == "Polygon" else max(geom["coordinates"], key=lambda p: len(p[0]))[0]
    return poly

# ---------- load candidates ----------
def load_waypost_candidates():
    rows = []
    files = sorted(MIG.glob("*.sql"))
    for f in files:
        for table in ("sea_shores", "public_capsule_spots"):
            for r in seed_rows(f, table):
                if r.get("city_zh") == "台北" and r.get("game_enabled") is True:
                    rows.append({"name_zh": r.get("name_zh"), "name_en": r.get("name_en"),
                                 "lat": r["lat"], "lng": r["lng"], "kind": r.get("kind", "common"),
                                 "scene": r.get("scene"), "src": f.name, "ref": r.get("source_ref")})
    return rows

def load_pool_candidates():
    rows = []
    for f in [MIG / "20261118141225_seed_hl_q1_question_pool.sql", MIG / "20261223073535_taipei_mandarin_todays_hunt.sql"]:
        for line in f.read_text().splitlines():
            s = line.strip().rstrip(",")
            if not (s.startswith('{"id"') and '"city":"taipei"' in s):
                continue
            try:
                o = json.loads(s)
            except json.JSONDecodeError:
                continue
            if o.get("status") == "hidden" or o.get("outside_coverage") or "location_lat" not in o:
                continue
            rows.append({"name_zh": o.get("place_zh"), "name_en": o.get("place_en"), "lat": o["location_lat"],
                         "lng": o["location_lng"], "kind": o["type"], "status": o.get("status"), "src": f.name})
    return rows

import subprocess
def fetch_json(url):
    # Python 3.9 here fails TLS to this host; curl works. One polite request, generic UA.
    out = subprocess.run(["curl", "-s", "--max-time", "60", "-A", UA, url], capture_output=True, check=True).stdout
    return json.loads(out)

def main(seed=7, n_alt=3):
    rng = random.Random(seed)
    border = load_border()
    waypost = load_waypost_candidates()
    pool = load_pool_candidates()
    landmark_rows = [r for r in waypost if r["kind"] == "landmark"]
    lm = landmark_rows[0]
    L = (lm["lat"], lm["lng"])
    print(f"Landmark row: {lm['name_en']} {L} (src {lm['src']}); hunt tower point 25.033667,121.564810 is {hav(L,(25.033667,121.564810)):.0f} m away")
    print(f"Taipei Wayposts with game_enabled=true (all migrations, before later edits): {len(waypost)}; common: {sum(r['kind']=='common' for r in waypost)}")
    print(f"Pool locations (questions+prices, not hidden, not outside coverage): {len(pool)}")

    # dedupe: same name+coords across migrations; then near-duplicates < 20 m
    cands, seen = [], []
    for r in waypost + pool:
        p = (r["lat"], r["lng"])
        if r is not lm and r["kind"] != "landmark" and hav(p, L) <= RADIUS_M:
            if any(hav(p, q) < 20 for q in seen):
                continue
            seen.append(p); cands.append(r)
    wp_n = sum(1 for c in cands if c["kind"] in ("common",))
    pool_n = len(cands) - wp_n
    print(f"Candidates within {RADIUS_M} m of the Landmark after dedupe: {len(cands)} (Waypost-like {wp_n}, pool {pool_n})")
    inside = sum(point_in_poly((c["lat"], c["lng"]), border) for c in cands)
    print(f"Candidates inside the Taipei city-border polygon: {inside}/{len(cands)}")

    pts = [L] + [(c["lat"], c["lng"]) for c in cands]
    cache_f = OUT / "osrm_cache.json"
    cache = json.loads(cache_f.read_text()) if cache_f.exists() else {}
    key = "table:" + str(len(pts)) + ":" + str(round(pts[1][0], 6))
    if key not in cache:
        coords = ";".join(f"{lng:.6f},{lat:.6f}" for lat, lng in pts)
        url = f"{OSRM}table/v1/foot/{coords}?annotations=distance,duration"
        cache[key] = fetch_json(url)
        cache_f.write_text(json.dumps(cache))
    dist = cache[key]["distances"]
    n = len(pts)
    print(f"OSRM foot table call ok: {n}x{n} matrix, nulls={sum(v is None for row in dist for v in row)}")

    # ---- random walk search: stops are candidate indices; index 0 = Landmark (start/end)
    def leg_ok(i, j):
        d = dist[i][j]
        return d is not None and LEG_MIN <= d <= LEG_MAX

    def search(k, tries=60000):
        found = []
        for _ in range(tries):
            seq = [rng.randrange(1, n)]
            ok = True
            while len(seq) < k and ok:
                cur = seq[-1]
                options = [j for j in range(1, n) if j not in seq and leg_ok(cur, j)]
                rng.shuffle(options)
                placed = False
                for j in options:
                    if len(seq) >= 1:
                        # no U-turn at the stop: bearing change between incoming and outgoing straight lines
                        prev = (pts[seq[-2]] if len(seq) > 1 else L)
                        if len(seq) > 1 and turn(bearing(prev, pts[cur]), bearing(pts[cur], pts[j])) > 120:
                            continue
                        # no crossing with earlier straight legs (landmark start included)
                        chain = [L] + [pts[s] for s in seq] + [pts[j]]
                        xy = [to_xy(p, L) for p in chain]
                        a, b = xy[-2], xy[-1]
                        cross = any(seg_cross(xy[t], xy[t + 1], a, b) for t in range(len(xy) - 3))
                        if cross:
                            continue
                    seq.append(j); placed = True; break
                ok = placed
            if not ok or len(seq) != k:
                continue
            last_leg = dist[seq[-1]][0]
            if last_leg is None or not (LEG_MIN <= last_leg <= LEG_MAX):
                continue
            legs = [dist[seq[i]][seq[i + 1]] for i in range(k - 1)] + [last_leg]
            # the course starts at the first stop (no approach leg); it ends at the Landmark
            kinds = [cands[s - 1]["kind"] for s in seq]
            if kinds.count("common") < 2 or "question" not in kinds or kinds.count("price") > 2:
                continue
            total = sum(legs)
            if not (TOTAL_MIN <= total <= TOTAL_MAX):
                continue
            score = abs(total - 2000) / 1000 + sum(abs(x - 350) for x in legs) / 2000
            found.append((score, tuple(seq), legs, total))
        found.sort()
        uniq, seen_seq = [], set()
        for f in found:
            s = frozenset(f[1])
            if s in seen_seq:
                continue
            seen_seq.add(s); uniq.append(f)
        return uniq

    results = []
    for k in (5, 6):
        results += search(k)
    results.sort()
    picks = []
    for r in results:
        if all(len(set(r[1]) & set(p[1])) <= 2 for p in picks):  # diversity
            picks.append(r)
        if len(picks) == 1 + n_alt:
            break
    print(f"Valid sequences found: {len(results)}; picked {len(picks)} courses")

    # ---- route geometry for picked courses (one OSRM route call each) + checks
    report = []
    for idx, (score, seq, legs, total) in enumerate(picks):
        coords = [pts[s] for s in seq] + [L]
        key = "route:" + "|".join(f"{a:.6f},{b:.6f}" for a, b in coords)
        if key not in cache:
            c = ";".join(f"{lng:.6f},{lat:.6f}" for lat, lng in coords)
            url = f"{OSRM}route/v1/foot/{c}?overview=full&geometries=geojson&steps=false"
            cache[key] = fetch_json(url)
            cache_f.write_text(json.dumps(cache))
        rt = cache[key]["routes"][0]
        geom = [(lat, lng) for lng, lat in rt["geometry"]["coordinates"]]
        route_legs = [l["distance"] for l in rt["legs"]]
        xy = [to_xy(p, L) for p in geom]
        selfcross = 0
        for i in range(len(xy) - 1):
            for j in range(i + 2, len(xy) - 1):
                if seg_cross(xy[i], xy[i + 1], xy[j], xy[j + 1]):
                    selfcross += 1
        # doubling back: a ~10 m grid cell used in two different legs
        cell_leg = {}
        overlap = 0
        leg_of_pt = []
        acc = 0
        cum = [0]
        for i in range(len(geom) - 1):
            cum.append(cum[-1] + hav(geom[i], geom[i + 1]))
        leg_bounds = []
        # map each geometry point to the nearest coordinate index via cumulative route legs (approximate)
        for i, p in enumerate(geom):
            cell = (round(xy[i][0] / 10), round(xy[i][1] / 10))
            leg_of_pt.append(cell)
        # use the stop sequence order: assume monotone; count cells visited by two non-adjacent parts
        third = len(leg_of_pt)
        seen_cells = {}
        for i, cell in enumerate(leg_of_pt):
            seen_cells.setdefault(cell, []).append(i)
        revisits = sum(1 for v in seen_cells.values() if len(v) > 1 and (max(v) - min(v)) > 8)
        inside_border = sum(point_in_poly(p, border) for p in geom) / len(geom)
        names = []
        for s in seq:
            c = cands[s - 1]
            names.append(c)
        report.append({"score": round(score, 3), "legs_table_m": [round(x) for x in legs],
                       "total_table_m": round(total), "legs_route_m": [round(x) for x in route_legs],
                       "route_total_m": round(rt["distance"]), "self_crossings": selfcross,
                       "revisited_cells": revisits, "share_points_in_border": round(inside_border, 3),
                       "stops": [{"name_en": c["name_en"], "name_zh": c["name_zh"], "kind": c["kind"],
                                  "lat": c["lat"], "lng": c["lng"], "src": c["src"], "status": c.get("status")}
                                 for c in names]})
    (OUT / "courses.json").write_text(json.dumps(report, ensure_ascii=False, indent=1))
    for i, r in enumerate(report):
        print(f"\nCourse {'ABCD'[i]} (score {r['score']}): {len(r['stops'])} stops -> Landmark")
        for j, s in enumerate(r["stops"]):
            leg = r["legs_table_m"][j] if j < len(r["stops"]) else 0
            print(f"  {j+1}. {s['name_en']} / {s['name_zh']} [{s['kind']}] {s['lat']:.6f},{s['lng']:.6f}  leg {leg} m")
        print(f"  -> Taipei 101 Landmark (finish)")
        print(f"  total table walk {r['total_table_m']} m; OSRM route {r['route_total_m']} m; route legs {r['legs_route_m']}")
        print(f"  self-crossings {r['self_crossings']}, revisited 10 m cells {r['revisited_cells']}, share of route inside Taipei border {r['share_points_in_border']}")

if __name__ == "__main__":
    main()
