"""Reads the places a renter looks for out of a map file, into a JSON list. Run: places.py osm|overture <map file> <out>.
OpenStreetMap needs the `osmium` package (the map engine's Python has it); Overture needs `pyarrow` and `shapely`."""
import json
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


if __name__ == "__main__":
    which, path, out = sys.argv[1:4]
    found = list({"osm": osm, "overture": overture}[which](path))
    with open(out, "w", encoding="utf-8") as f:
        json.dump(found, f, ensure_ascii=False)
    print(len(found))
