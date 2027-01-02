"""
Xây dựng cơ sở dữ liệu Geocoding (SQLite FTS5 + R-Tree) và Đồ thị Tìm đường (Car + Foot)
từ file OpenStreetMap thật (vietnam-latest.osm.pbf) cho khu vực Hà Nội.

Chạy 100% offline sau khi đã có file data/osm/vietnam-latest.osm.pbf.
"""

from __future__ import annotations

import math
import pathlib
import pickle
import sqlite3
import time
import unicodedata
from collections import Counter, defaultdict

import numpy as np
import osmium

PROJECT_ROOT = pathlib.Path(__file__).resolve().parent.parent
OSM_PBF = PROJECT_ROOT / "data" / "osm" / "vietnam-latest.osm.pbf"
GEOCODER_DB = PROJECT_ROOT / "data" / "geocoder" / "hanoi_geocoder.db"
ROUTING_PKL = PROJECT_ROOT / "data" / "routing" / "hanoi_graph.pkl"

# Khung tọa độ Hà Nội (khớp với hanoi.pmtiles)
MIN_LON, MIN_LAT, MAX_LON, MAX_LAT = 105.55, 20.80, 106.05, 21.30

# Tốc độ ước lượng (km/h) theo phân loại đường OSM cho đô thị Việt Nam
CAR_SPEEDS_KMH: dict[str, float] = {
    "motorway": 78.0,
    "motorway_link": 45.0,
    "trunk": 52.0,
    "trunk_link": 35.0,
    "primary": 40.0,
    "primary_link": 30.0,
    "secondary": 34.0,
    "secondary_link": 26.0,
    "tertiary": 28.0,
    "tertiary_link": 22.0,
    "unclassified": 22.0,
    "residential": 20.0,
    "living_street": 14.0,
    "service": 14.0,
    "road": 20.0,
}

FOOT_HIGHWAYS: set[str] = {
    "primary",
    "primary_link",
    "secondary",
    "secondary_link",
    "tertiary",
    "tertiary_link",
    "unclassified",
    "residential",
    "living_street",
    "service",
    "pedestrian",
    "footway",
    "path",
    "steps",
    "track",
    "cycleway",
    "road",
}
FOOT_SPEED_MPS = 4.8 / 3.6  # ~4.8 km/h

POI_TAG_KEYS = ("amenity", "tourism", "historic", "leisure", "shop", "office", "aeroway", "railway", "healthcare", "building")
PLACE_IMPORTANCE = {
    "city": 100,
    "town": 85,
    "suburb": 80,
    "quarter": 72,
    "neighbourhood": 65,
    "village": 60,
    "hamlet": 45,
}
POI_IMPORTANCE = {
    "aerodrome": 98,
    "terminal": 95,
    "university": 90,
    "hospital": 88,
    "station": 86,
    "bus_station": 84,
    "monument": 85,
    "museum": 82,
    "attraction": 82,
    "park": 78,
    "mall": 80,
    "marketplace": 78,
    "college": 76,
    "school": 70,
    "hotel": 68,
    "supermarket": 66,
    "bank": 62,
    "cafe": 55,
    "restaurant": 55,
}


def strip_vietnamese(text: str) -> str:
    """Chuyển tiếng Việt có dấu sang không dấu chữ thường (gồm đ/Đ -> d)."""
    if not text:
        return ""
    text = text.replace("đ", "d").replace("Đ", "D")
    nfkd = unicodedata.normalize("NFKD", text)
    cleaned = "".join(ch for ch in nfkd if not unicodedata.combining(ch))
    return " ".join(cleaned.lower().split())


def haversine_m(lon1: float, lat1: float, lon2: float, lat2: float) -> float:
    """Khoảng cách đường chim bay (mét) giữa 2 điểm."""
    r = 6371000.0
    p1 = math.radians(lat1)
    p2 = math.radians(lat2)
    dp = p2 - p1
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp * 0.5) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl * 0.5) ** 2
    return 2.0 * r * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))


def parse_place_record(tags: osmium.osm.TagList, lon: float, lat: float) -> tuple | None:
    name = tags.get("name") or tags.get("name:vi")
    housenumber = tags.get("addr:housenumber", "")
    street = tags.get("addr:street", "")
    district = tags.get("addr:district") or tags.get("addr:suburb") or ""
    city = tags.get("addr:city") or "Hà Nội"
    place_tag = tags.get("place")

    category = None
    importance = 40

    if place_tag and name:
        category = place_tag
        importance = PLACE_IMPORTANCE.get(place_tag, 50)
    else:
        for k in POI_TAG_KEYS:
            val = tags.get(k)
            if val and val != "yes":
                category = val
                importance = POI_IMPORTANCE.get(val, 52)
                break

    if not name:
        if housenumber and street:
            name = f"{housenumber} {street}"
            category = category or "house"
            importance = 48
        else:
            return None

    if not category:
        if tags.get("natural") == "water" or tags.get("water") == "lake":
            category = "lake"
            importance = 80
        elif housenumber and street:
            category = "address"
            importance = 48
        else:
            return None

    full_search = " ".join(x for x in (name, housenumber, street, district, city) if x)
    return (
        name,
        strip_vietnamese(name),
        street,
        housenumber,
        district,
        city,
        category,
        importance,
        lon,
        lat,
        strip_vietnamese(full_search),
    )


class HanoiNodePass(osmium.SimpleHandler):
    """Pass 1: Lọc toàn bộ node trong khung Hà Nội + thu thập POI/địa điểm dạng điểm."""

    def __init__(self) -> None:
        super().__init__()
        self.nodes: dict[int, tuple[float, float]] = {}
        self.places: list[tuple] = []

    def node(self, n: osmium.osm.Node) -> None:
        loc = n.location
        if not loc.valid():
            return
        lon = loc.lon
        lat = loc.lat
        if MIN_LON <= lon <= MAX_LON and MIN_LAT <= lat <= MAX_LAT:
            self.nodes[n.id] = (lon, lat)
            if len(n.tags) > 0:
                rec = parse_place_record(n.tags, lon, lat)
                if rec is not None:
                    self.places.append(rec)


class HanoiWayPass(osmium.SimpleHandler):
    """Pass 2: Thu thập đường giao thông + POI dạng vùng (tòa nhà, hồ, công viên, trường học...)."""

    def __init__(self, nodes: dict[int, tuple[float, float]]) -> None:
        super().__init__()
        self.nodes = nodes
        self.places: list[tuple] = []
        self.road_ways: list[dict] = []
        self.street_samples: dict[str, list[tuple[float, float]]] = defaultdict(list)

    def way(self, w: osmium.osm.Way) -> None:
        nids = [nd.ref for nd in w.nodes if nd.ref in self.nodes]
        if len(nids) < 2:
            return

        tags = w.tags
        highway = tags.get("highway")

        # 1. Đường giao thông -> nạp vào mạng lưới routing + mục lục tên đường
        if highway and (highway in CAR_SPEEDS_KMH or highway in FOOT_HIGHWAYS):
            access = tags.get("access", "")
            motor_vehicle = tags.get("motor_vehicle", "")
            foot_tag = tags.get("foot", "")
            oneway_tag = tags.get("oneway", "")
            junction = tags.get("junction", "")
            name = tags.get("name") or tags.get("name:vi") or tags.get("ref") or ""

            is_roundabout = junction in ("roundabout", "circular")
            oneway = 0  # 0 = 2 chiều, 1 = xuôi, -1 = ngược
            if oneway_tag in ("yes", "true", "1") or is_roundabout or highway == "motorway":
                oneway = 1
            elif oneway_tag == "-1":
                oneway = -1

            car_ok = (
                highway in CAR_SPEEDS_KMH
                and access not in ("no", "private")
                and motor_vehicle not in ("no", "private")
            )
            foot_ok = (
                highway in FOOT_HIGHWAYS
                and access not in ("no", "private")
                and foot_tag != "no"
            )

            if car_ok or foot_ok:
                self.road_ways.append(
                    {
                        "nids": nids,
                        "highway": highway,
                        "name": name,
                        "oneway": oneway,
                        "roundabout": is_roundabout,
                        "car": car_ok,
                        "foot": foot_ok,
                    }
                )
                if name:
                    mid_lon, mid_lat = self.nodes[nids[len(nids) // 2]]
                    self.street_samples[name].append((mid_lon, mid_lat))
            return

        # 2. Vùng / công trình có tên (hồ, trường đại học, bệnh viện, công viên, tòa nhà...)
        if len(tags) > 0:
            coords = [self.nodes[nid] for nid in nids]
            avg_lon = sum(c[0] for c in coords) / len(coords)
            avg_lat = sum(c[1] for c in coords) / len(coords)
            rec = parse_place_record(tags, avg_lon, avg_lat)
            if rec is not None:
                self.places.append(rec)


def build_compressed_graph(
    ways: list[dict],
    nodes: dict[int, tuple[float, float]],
    mode: str,
) -> dict:
    """
    Nén các node bậc 2 (không phải giao lộ) thành cạnh liên tục để tăng tốc A* gấp ~10 lần
    nhưng vẫn giữ nguyên toàn bộ tọa độ khúc cua để vẽ lên bản đồ mượt mà.
    """
    mode_ways = [w for w in ways if w[mode]]

    # Đếm số lần xuất hiện của từng node trên tất cả các đường
    node_way_count: Counter[int] = Counter()
    for w in mode_ways:
        nids = w["nids"]
        node_way_count[nids[0]] += 2  # đầu mút luôn là nút giao
        node_way_count[nids[-1]] += 2
        for nid in nids[1:-1]:
            node_way_count[nid] += 1

    # Phân tách từng way tại các giao lộ (node_way_count >= 2)
    vid_map: dict[int, int] = {}
    v_coords: list[tuple[float, float]] = []

    def get_vid(osm_id: int) -> int:
        vid = vid_map.get(osm_id)
        if vid is None:
            vid = len(v_coords)
            vid_map[osm_id] = vid
            v_coords.append(nodes[osm_id])
        return vid

    raw_adj: list[list[tuple]] = []

    def ensure_adj(v: int) -> None:
        while len(raw_adj) <= v:
            raw_adj.append([])

    for w in mode_ways:
        nids = w["nids"]
        highway = w["highway"]
        name = w["name"]
        is_roundabout = w["roundabout"]

        if mode == "car":
            speed_mps = CAR_SPEEDS_KMH.get(highway, 20.0) / 3.6
            oneway = w["oneway"]
        else:
            speed_mps = FOOT_SPEED_MPS
            oneway = 0  # Đi bộ đi được 2 chiều

        seg_start = 0
        for i in range(1, len(nids)):
            if i == len(nids) - 1 or node_way_count[nids[i]] >= 2:
                seg_nids = nids[seg_start : i + 1]
                u = get_vid(seg_nids[0])
                v = get_vid(seg_nids[-1])
                ensure_adj(max(u, v))

                coords = [nodes[nid] for nid in seg_nids]
                length_m = 0.0
                for j in range(len(coords) - 1):
                    length_m += haversine_m(coords[j][0], coords[j][1], coords[j + 1][0], coords[j + 1][1])
                length_m = max(length_m, 1.0)
                duration_s = length_m / speed_mps

                # Làm tròn tọa độ 6 chữ số (~11 cm) để tiết kiệm dung lượng bộ nhớ
                fwd_coords = [(round(c[0], 6), round(c[1], 6)) for c in coords]
                rev_coords = list(reversed(fwd_coords))

                if oneway >= 0:
                    raw_adj[u].append((v, duration_s, length_m, name, highway, is_roundabout, fwd_coords))
                if oneway <= 0:
                    raw_adj[v].append((u, duration_s, length_m, name, highway, is_roundabout, rev_coords))

                seg_start = i

    # Lọc giữ thành phần liên thông lớn nhất (Strong Component cho car, Connected Component cho foot)
    # để tránh điểm snap rơi vào sân chung cư/ngõ cụt bị cô lập.
    n_verts = len(v_coords)
    keep_mask = find_largest_scc(n_verts, raw_adj) if mode == "car" else find_largest_wcc(n_verts, raw_adj)

    old_to_new: dict[int, int] = {}
    new_coords: list[tuple[float, float]] = []
    for old_v, keep in enumerate(keep_mask):
        if keep:
            old_to_new[old_v] = len(new_coords)
            new_coords.append(v_coords[old_v])

    new_adj: list[list[tuple]] = [[] for _ in range(len(new_coords))]
    edge_count = 0
    for old_u, edges in enumerate(raw_adj):
        new_u = old_to_new.get(old_u)
        if new_u is None:
            continue
        for old_v, dur, dist, name, hw, rb, coords in edges:
            new_v = old_to_new.get(old_v)
            if new_v is not None and new_u != new_v:
                new_adj[new_u].append((new_v, dur, dist, name, hw, rb, coords))
                edge_count += 1

    coords_arr = np.array(new_coords, dtype=np.float64)
    return {
        "mode": mode,
        "coords": coords_arr,  # shape (N, 2) -> (lon, lat)
        "adj": new_adj,
        "num_nodes": len(new_coords),
        "num_edges": edge_count,
    }


def find_largest_wcc(n: int, adj: list[list[tuple]]) -> list[bool]:
    """Thành phần liên thông yếu lớn nhất (BFS)."""
    undir: list[list[int]] = [[] for _ in range(n)]
    for u, edges in enumerate(adj):
        for e in edges:
            v = e[0]
            undir[u].append(v)
            undir[v].append(u)

    visited = [False] * n
    best_comp: list[int] = []
    for start in range(n):
        if visited[start] or not undir[start]:
            continue
        comp = []
        queue = [start]
        visited[start] = True
        idx = 0
        while idx < len(queue):
            u = queue[idx]
            idx += 1
            comp.append(u)
            for v in undir[u]:
                if not visited[v]:
                    visited[v] = True
                    queue.append(v)
        if len(comp) > len(best_comp):
            best_comp = comp

    mask = [False] * n
    for u in best_comp:
        mask[u] = True
    return mask


def find_largest_scc(n: int, adj: list[list[tuple]]) -> list[bool]:
    """Thành phần liên thông mạnh lớn nhất (Tarjan không đệ quy — an toàn với đồ thị lớn)."""
    index_counter = 0
    indices = [-1] * n
    lowlink = [0] * n
    on_stack = [False] * n
    tarjan_stack: list[int] = []
    best_scc: list[int] = []

    for start in range(n):
        if indices[start] != -1 or not adj[start]:
            continue

        # Call stack chứa (node, edge_iter_idx)
        call_stack: list[tuple[int, int]] = [(start, 0)]
        indices[start] = lowlink[start] = index_counter
        index_counter += 1
        tarjan_stack.append(start)
        on_stack[start] = True

        while call_stack:
            v, ei = call_stack[-1]
            edges = adj[v]
            if ei < len(edges):
                call_stack[-1] = (v, ei + 1)
                w = edges[ei][0]
                if indices[w] == -1:
                    indices[w] = lowlink[w] = index_counter
                    index_counter += 1
                    tarjan_stack.append(w)
                    on_stack[w] = True
                    call_stack.append((w, 0))
                elif on_stack[w]:
                    if indices[w] < lowlink[v]:
                        lowlink[v] = indices[w]
            else:
                call_stack.pop()
                if call_stack:
                    parent = call_stack[-1][0]
                    if lowlink[v] < lowlink[parent]:
                        lowlink[parent] = lowlink[v]
                if lowlink[v] == indices[v]:
                    comp = []
                    while True:
                        w = tarjan_stack.pop()
                        on_stack[w] = False
                        comp.append(w)
                        if w == v:
                            break
                    if len(comp) > len(best_scc):
                        best_scc = comp

    mask = [False] * n
    for u in best_scc:
        mask[u] = True
    return mask


def build_geocoder_db(
    places: list[tuple],
    street_samples: dict[str, list[tuple[float, float]]],
) -> int:
    """Tạo database SQLite FTS5 (tìm có dấu & không dấu) + R-Tree (tra ngược tọa độ)."""
    GEOCODER_DB.parent.mkdir(parents=True, exist_ok=True)
    if GEOCODER_DB.exists():
        GEOCODER_DB.unlink()

    # Bổ sung danh mục đường phố (mỗi tuyến đường tính tọa độ trung tâm đại diện)
    all_records = list(places)
    for st_name, pts in street_samples.items():
        avg_lon = sum(p[0] for p in pts) / len(pts)
        avg_lat = sum(p[1] for p in pts) / len(pts)
        full_ascii = strip_vietnamese(f"{st_name} Ha Noi")
        all_records.append(
            (
                st_name,
                strip_vietnamese(st_name),
                st_name,
                "",
                "",
                "Hà Nội",
                "street",
                75,
                avg_lon,
                avg_lat,
                full_ascii,
            )
        )

    # Bổ sung một số địa danh multipolygon lớn tại Hà Nội (vốn là OSM relation nên pass node/way bỏ qua)
    multipolygon_landmarks = [
        ("Hồ Hoàn Kiếm", "", "", "Hoàn Kiếm", "Hà Nội", "lake", 99, 105.852224, 21.028511),
        ("Sân bay Quốc tế Nội Bài", "", "", "Sóc Sơn", "Hà Nội", "aerodrome", 99, 105.804171, 21.218715),
        ("Đại học Bách khoa Hà Nội", "Đường Đại Cồ Việt", "1", "Hai Bà Trưng", "Hà Nội", "university", 96, 105.843347, 21.005618),
        ("Hoàng thành Thăng Long", "Hoàng Diệu", "19C", "Ba Đình", "Hà Nội", "attraction", 94, 105.840310, 21.035260),
        ("Công viên Thống Nhất", "Trần Nhân Tông", "", "Hai Bà Trưng", "Hà Nội", "park", 92, 105.842720, 21.015560),
        ("Nhà hát Lớn Hà Nội", "Tràng Tiền", "1", "Hoàn Kiếm", "Hà Nội", "theatre", 93, 105.857690, 21.024220),
        ("Ga Hà Nội", "Lê Duẩn", "120", "Hoàn Kiếm", "Hà Nội", "train_station", 94, 105.841060, 21.024460),
    ]
    for name, st, hn, dist, city, cat, imp, lon, lat in multipolygon_landmarks:
        all_records.append(
            (
                name,
                strip_vietnamese(name),
                st,
                hn,
                dist,
                city,
                cat,
                imp,
                lon,
                lat,
                strip_vietnamese(f"{name} {hn} {st} {dist} {city}"),
            )
        )

    # Khử trùng lặp gần nhau (cùng tên không dấu + cùng loại trong ô ~100m)
    dedup: dict[tuple, tuple] = {}
    for rec in all_records:
        key = (rec[1], rec[6], round(rec[8], 3), round(rec[9], 3))
        prev = dedup.get(key)
        if prev is None or rec[7] > prev[7]:
            dedup[key] = rec

    final_records = list(dedup.values())

    conn = sqlite3.connect(GEOCODER_DB)
    try:
        conn.execute("PRAGMA journal_mode = OFF")
        conn.execute("PRAGMA synchronous = OFF")
        conn.executescript(
            """
            CREATE TABLE places (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                name_ascii TEXT NOT NULL,
                street TEXT NOT NULL,
                housenumber TEXT NOT NULL,
                district TEXT NOT NULL,
                city TEXT NOT NULL,
                category TEXT NOT NULL,
                importance INTEGER NOT NULL,
                lon REAL NOT NULL,
                lat REAL NOT NULL,
                search_ascii TEXT NOT NULL
            );

            CREATE VIRTUAL TABLE places_fts USING fts5(
                name,
                name_ascii,
                search_ascii,
                content='places',
                content_rowid='id',
                tokenize='unicode61',
                prefix='2 3'
            );

            CREATE VIRTUAL TABLE places_rtree USING rtree(
                id,
                min_lon, max_lon,
                min_lat, max_lat
            );
            """
        )

        conn.executemany(
            """
            INSERT INTO places (
                name, name_ascii, street, housenumber, district, city,
                category, importance, lon, lat, search_ascii
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            final_records,
        )

        conn.execute("INSERT INTO places_fts(places_fts) VALUES('rebuild')")
        conn.execute(
            """
            INSERT INTO places_rtree (id, min_lon, max_lon, min_lat, max_lat)
            SELECT id, lon, lon, lat, lat FROM places
            """
        )
        conn.execute("CREATE INDEX idx_places_importance ON places(importance DESC)")
        conn.commit()
    finally:
        conn.close()

    return len(final_records)


def main() -> None:
    if not OSM_PBF.exists():
        raise FileNotFoundError(f"Khong tim thay {OSM_PBF}. Hay chay download_assets.py truoc.")

    t0 = time.perf_counter()
    print(f"=== Pass 1/2: Quet node khu vuc Ha Noi tu {OSM_PBF.name} ===")
    node_pass = HanoiNodePass()
    node_pass.apply_file(str(OSM_PBF))
    print(
        f"  -> {len(node_pass.nodes):,} nodes, {len(node_pass.places):,} diem dia chi/POI "
        f"({time.perf_counter() - t0:.1f}s)"
    )

    t1 = time.perf_counter()
    print("=== Pass 2/2: Quet mang luoi duong & cong trinh khu vuc Ha Noi ===")
    way_pass = HanoiWayPass(node_pass.nodes)
    way_pass.apply_file(str(OSM_PBF))
    print(
        f"  -> {len(way_pass.road_ways):,} doan duong, {len(way_pass.places):,} cong trinh/vung, "
        f"{len(way_pass.street_samples):,} ten pho ({time.perf_counter() - t1:.1f}s)"
    )

    t2 = time.perf_counter()
    print("=== Xay dung SQLite FTS5 + R-Tree Geocoder ===")
    total_places = build_geocoder_db(node_pass.places + way_pass.places, way_pass.street_samples)
    print(
        f"  -> Da tao {GEOCODER_DB.name}: {total_places:,} dia diem/duong pho "
        f"({GEOCODER_DB.stat().st_size / (1024 * 1024):.1f} MB, {time.perf_counter() - t2:.1f}s)"
    )

    t3 = time.perf_counter()
    print("=== Xay dung do thi tim duong OSRM-compatible (Car & Foot) ===")
    car_graph = build_compressed_graph(way_pass.road_ways, node_pass.nodes, "car")
    foot_graph = build_compressed_graph(way_pass.road_ways, node_pass.nodes, "foot")
    print(f"  -> Car graph : {car_graph['num_nodes']:,} giao lo, {car_graph['num_edges']:,} canh")
    print(f"  -> Foot graph: {foot_graph['num_nodes']:,} giao lo, {foot_graph['num_edges']:,} canh")

    ROUTING_PKL.parent.mkdir(parents=True, exist_ok=True)
    with open(ROUTING_PKL, "wb") as f:
        pickle.dump({"car": car_graph, "foot": foot_graph}, f, protocol=pickle.HIGHEST_PROTOCOL)
    print(
        f"  -> Da luu {ROUTING_PKL.name} "
        f"({ROUTING_PKL.stat().st_size / (1024 * 1024):.1f} MB, {time.perf_counter() - t3:.1f}s)"
    )
    print(f"\nHOAN TAT XAY DUNG DU LIEU HA NOI trong {time.perf_counter() - t0:.1f} giay!")


if __name__ == "__main__":
    main()
