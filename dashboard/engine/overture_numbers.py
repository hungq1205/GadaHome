"""Build the engine's second source of house numbers from Overture Maps places.

    overturemaps download --bbox=105.55,20.80,106.05,21.30 -f geoparquet --type=place -o places.parquet
    python overture_numbers.py places.parquet <map-engine>/data/geocoder/overture_numbers.db

Overture's places are business listings, so a point may be a rough pin or the wrong street of that name.
A number is kept only where another number of the same street is listed close by.
"""
import math
import re
import sqlite3
import struct
import sys
import unicodedata
from collections import Counter, defaultdict

import pyarrow.parquet as pq

CLOSE_KM = 0.3
ROADS = {"duong", "pho"}
ALLEYS = {"ngo", "ngach", "hem", "kiet"}


def plain(text: str) -> str:
    t = unicodedata.normalize("NFD", text.lower().replace("đ", "d"))
    return "".join(c for c in t if not unicodedata.combining(c))


def point(wkb: bytes) -> tuple[float, float]:
    lon, lat = struct.unpack(("<" if wkb[0] == 1 else ">") + "dd", wkb[5:21])
    return lat, lon


def km(a, b) -> float:
    return math.hypot(a[0] - b[0], (a[1] - b[1]) * math.cos(math.radians(a[0]))) * 111.2


def parse(freeform: str):
    """("211", "thuy khue", "Thụy Khuê") from "211 Thụy Khuê, ...", or None."""
    first = unicodedata.normalize("NFC", freeform.split(",")[0]).strip()
    found = re.match(r"(?i)^(?:số\s+|so\s+)?(\d{1,4}[a-z]?)\s+(?:(?:đường|duong|phố|pho)\s+)?(\D+)$", first)
    if not found:
        return None
    words = [w for w in re.findall(r"[a-z0-9]+", plain(found.group(2))) if w not in ROADS]
    if not 2 <= len(words) <= 4 or words[0] in ALLEYS:
        return None
    return found.group(1).lower(), " ".join(words), found.group(2).strip(" -.")


def build(places: str, out: str) -> None:
    table = pq.read_table(places, columns=["geometry", "addresses"])
    streets: dict = defaultdict(list)
    for wkb, addresses in zip(table.column("geometry").to_pylist(), table.column("addresses").to_pylist()):
        freeform = addresses[0].get("freeform") if addresses else None
        found = parse(freeform) if freeform else None
        if found:
            streets[found[1]].append((found[0], point(wkb), found[2]))

    rows = []
    for street, entries in streets.items():
        cells: dict = defaultdict(list)
        for number, at, _ in entries:
            cells[(int(at[0] / 0.003), int(at[1] / 0.003))].append((number, at))
        title = Counter(t for _, _, t in entries).most_common(1)[0][0]
        numbers: dict = defaultdict(list)
        for number, (lat, lon), _ in entries:
            x, y = int(lat / 0.003), int(lon / 0.003)
            support = {n for i in (-1, 0, 1) for j in (-1, 0, 1) for n, at in cells.get((x + i, y + j), ())
                       if n != number and km((lat, lon), at) <= CLOSE_KM}
            if support:
                numbers[number].append((len(support), (lat, lon)))
        for number, points in numbers.items():
            # one point per place the number is found, the best supported first
            kept: list = []
            for support, at in sorted(points, reverse=True):
                if all(km(at, other) > 1 for _, other in kept) and len(kept) < 3:
                    kept.append((support, at))
            rows += [(number, street, title, at[0], at[1], support) for support, at in kept]

    db = sqlite3.connect(out)
    db.execute("DROP TABLE IF EXISTS numbers")
    db.execute("CREATE TABLE numbers (number TEXT, street TEXT, title TEXT, lat REAL, lon REAL, support INTEGER)")
    db.executemany("INSERT INTO numbers VALUES (?,?,?,?,?,?)", rows)
    db.execute("CREATE INDEX numbers_key ON numbers (street, number)")
    db.commit()
    db.close()
    print(f"{len(rows)} house number points on {len(streets)} streets")


if __name__ == "__main__":
    build(sys.argv[1], sys.argv[2])
