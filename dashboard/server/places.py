"""Reads the places a renter looks for out of a map file, into a JSON list. Run: places.py osm|overture|crawl <file> <out> [<addresses>].
OpenStreetMap needs the `osmium` package (the map engine's Python has it); Overture needs `pyarrow` and `shapely`.
`crawl` is the owner's own list (CSV): it also writes every address in it, of any kind, for the address search."""
import csv
import json
import re
import sys

WEST, SOUTH, EAST, NORTH = 105.55, 20.8, 106.05, 21.3          # Hanoi, the box the map data was taken for


def inside(lat, lon):
    return SOUTH <= lat <= NORTH and WEST <= lon <= EAST


def place(source, source_id, kind, name, lat, lon, address=None, district=None, facts=None):
    return {"source": source, "source_id": source_id, "kind": kind, "name": name.strip(), "lat": round(lat, 6), "lon": round(lon, 6),
            "address": address or None, "district": district or None, "facts": {k: v for k, v in (facts or {}).items() if v}}


LEVEL = {"kindergarten": "Mầm non", "college": "Cao đẳng", "university": "Đại học"}


def osm_kind(tags):
    amenity = tags.get("amenity")
    if tags.get("leisure") == "fitness_centre":
        return "gym"
    if amenity in ("school", "kindergarten", "college", "university"):
        return "school"
    if amenity == "marketplace":
        return "market"
    if amenity == "cafe":
        return "coffee"
    if amenity == "pharmacy":
        return "pharmacy"
    if amenity == "bus_station" or tags.get("highway") == "bus_stop":
        return "bus"
    return None


def osm(path):
    import osmium

    for thing in osmium.FileProcessor(path).with_locations().with_filter(osmium.filter.KeyFilter("amenity", "leisure", "highway")):
        tags = dict(thing.tags)
        kind, name = osm_kind(tags), tags.get("name:vi") or tags.get("name")
        if not kind or not name:
            continue
        if thing.is_node():
            lat, lon, mark = thing.location.lat, thing.location.lon, "node"
        elif thing.is_way():
            at = [n.location for n in thing.nodes if n.location.valid()]
            if not at:
                continue
            lat, lon, mark = sum(p.lat for p in at) / len(at), sum(p.lon for p in at) / len(at), "way"
        else:
            continue
        if not inside(lat, lon):
            continue
        address = " ".join(filter(None, (tags.get("addr:housenumber"), tags.get("addr:street"))))
        facts = {"hours": tags.get("opening_hours")}
        if kind == "school":
            facts["level"] = LEVEL.get(tags.get("amenity"))
        if kind == "bus":
            facts["routes"] = (tags.get("route_ref") or "").replace(";", ", ")
        yield place("osm", f"{mark}/{thing.id}", kind, name, lat, lon, address, tags.get("addr:district"), facts)


OVERTURE = {
    "gym": {"gym", "fitness_studio"},
    "school": {"school", "elementary_school", "middle_school", "high_school", "preschool", "day_care_preschool", "public_school", "private_school", "college_university"},
    "market": {"market", "public_market", "farmers_market", "flea_market", "night_market"},
    "coffee": {"coffee_shop", "cafe"},
    "bus": {"bus_station"},
    "pharmacy": {"pharmacy", "drugstore"},
}
SURE = 0.7                                                      # below this Overture holds many places that are not there


def overture(path):
    import pyarrow.parquet as pq
    from shapely import from_wkb

    kind_of = {category: kind for kind, categories in OVERTURE.items() for category in categories}
    columns = ["id", "geometry", "confidence", "names", "taxonomy", "addresses", "operating_status"]
    for batch in pq.ParquetFile(path).iter_batches(columns=columns):
        for row in batch.to_pylist():
            kind = kind_of.get((row["taxonomy"] or {}).get("primary"))
            name = (row["names"] or {}).get("primary")
            if not kind or not name or (row["confidence"] or 0) < SURE or row["operating_status"] == "permanently_closed":
                continue
            point = from_wkb(row["geometry"])
            if not inside(point.y, point.x):
                continue
            address = (row["addresses"] or [{}])[0] or {}
            yield place("overture", row["id"], kind, name, point.y, point.x, address.get("freeform"))


# the list's first category of a place is what it is; the later ones are what it also does
CRAWL = {
    "gym": {"Gym", "Fitness center", "Fitness studio", "Yoga studio", "Boxing gym", "Muay Thai boxing gym", "Gymnastics center"},
    "school": {"Preschool", "Kindergarten", "Montessori preschool", "Bilingual preschool", "Nursery school", "School", "Primary school", "Elementary school", "Middle school",
               "Secondary school", "High school", "Senior high school", "Combined primary and secondary school", "K-12 school", "International school", "General education school",
               "College", "University", "Public university", "Private university", "Technical university"},
    "market": {"Market", "Traditional market", "Supermarket", "Discount supermarket", "Hypermarket", "Fresh food market", "Produce market", "Night market", "Farmers' market", "Flea market"},
    "coffee": {"Coffee shop", "Cafe", "Art cafe", "Coffee stand"},
    "bus": {"Bus stop", "Bus station"},
    "pharmacy": {"Pharmacy", "Drug store"},
}
DAYS = ("Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday")


def hours(text):
    """"Daily 8 AM–5 PM", or the days that differ."""
    try:
        week = json.loads(text)
        said = [(d, ", ".join(week[d])) for d in DAYS if week.get(d)]
    except (ValueError, TypeError, AttributeError):
        return None
    if not said:
        return None
    if len(said) == 7 and len({h for _, h in said}) == 1:
        return "Daily " + said[0][1]
    runs = []
    for day, open_ in said:
        if runs and runs[-1][2] == open_ and DAYS.index(day) == DAYS.index(runs[-1][1]) + 1:
            runs[-1][1] = day
        else:
            runs.append([day, day, open_])
    return "; ".join(f"{a[:3]}{'' if a == b else '–' + b[:3]} {h}" for a, b, h in runs)


def crawl(path, addresses):
    kind_of = {category: kind for kind, categories in CRAWL.items() for category in categories}
    csv.field_size_limit(10**7)
    known = []
    with open(path, encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            try:
                lat, lon = float(row["lat"]), float(row["lng"])
            except ValueError:
                continue
            name, ident = row["name"].strip(), row["cid"].strip()
            # the country and the postcode are the same for all of them
            address = re.sub(r"(,\s*Vietnam)$", "", row["address"].strip())
            address = re.sub(r"(Hà Nội|Hanoi)\s+\d{5,6}$", r"\1", address)
            if not name or not ident or not inside(lat, lon):
                continue
            if address:
                reviews = row["reviews"].strip()
                # the reviews say how well a place is known, which ranks a search
                known.append({"id": f"crawl:{ident}", "name": name, "address": address, "lat": round(lat, 6), "lon": round(lon, 6), **({"reviews": int(reviews)} if reviews.isdigit() else {})})
            kind = kind_of.get((row["categories"] or "").split(";")[0].strip())
            if not kind:
                continue
            facts = {"hours": hours(row["hours"])}
            if row["rating"]:
                facts["rating"] = f"{row['rating']} ({row['reviews']})" if row["reviews"] else row["rating"]
            yield place("crawl", ident, kind, name, lat, lon, address, None, facts)
    with open(addresses, "w", encoding="utf-8") as f:
        json.dump(known, f, ensure_ascii=False)


if __name__ == "__main__":
    which, path, out = sys.argv[1:4]
    found = list(crawl(path, sys.argv[4]) if which == "crawl" else {"osm": osm, "overture": overture}[which](path))
    with open(out, "w", encoding="utf-8") as f:
        json.dump(found, f, ensure_ascii=False)
    print(len(found))
