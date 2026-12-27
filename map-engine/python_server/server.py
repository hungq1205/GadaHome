"""
Local Map Server (Python 3.12 + FastAPI) — Chạy 100% cục bộ trên http://localhost:8080
Cung cấp đầy đủ API tương thích TileServer GL + Photon + OSRM cho Web UI MapLibre:
  - /                       -> Giao diện bản đồ tiếng Việt (MapLibre GL JS offline)
  - /tiles/...              -> Vector Tiles đọc trực tiếp từ data/tiles/hanoi.pmtiles + Fonts offline
  - /geocode/api & /reverse -> SQLite FTS5 + R-Tree (tìm có dấu & không dấu, tra ngược địa chỉ)
  - /route/car & /foot/...  -> A* Routing engine trên mạng đường OSM Hà Nội + chỉ dẫn rẽ (turn-by-turn)
"""

from __future__ import annotations

import gzip
import heapq
import math
import pathlib
import pickle
import re
import sqlite3
import threading
import unicodedata
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Query, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from pmtiles.reader import MmapSource, Reader
from pmtiles.tile import Compression
from scipy.spatial import cKDTree

from styles import build_style

PROJECT_ROOT = pathlib.Path(__file__).resolve().parent.parent
WEB_DIR = PROJECT_ROOT / "web"
DATA_DIR = PROJECT_ROOT / "data"
PMTILES_PATH = DATA_DIR / "tiles" / "hanoi.pmtiles"
FONTS_DIR = DATA_DIR / "assets" / "fonts"
GEOCODER_DB = DATA_DIR / "geocoder" / "hanoi_geocoder.db"
ROUTING_PKL = DATA_DIR / "routing" / "hanoi_graph.pkl"

# Quy đổi độ sang mét xấp xỉ tại vĩ độ Hà Nội (~21°N) để tối ưu tìm kiếm KD-Tree
COS_LAT_HN = math.cos(math.radians(21.03))
METERS_PER_DEG_LAT = 111_132.0
METERS_PER_DEG_LON = METERS_PER_DEG_LAT * COS_LAT_HN


def strip_vietnamese(text: str) -> str:
    if not text:
        return ""
    text = text.replace("đ", "d").replace("Đ", "D")
    nfkd = unicodedata.normalize("NFKD", text)
    cleaned = "".join(ch for ch in nfkd if not unicodedata.combining(ch))
    return " ".join(cleaned.lower().split())


def haversine_m(lon1: float, lat1: float, lon2: float, lat2: float) -> float:
    r = 6371000.0
    p1 = math.radians(lat1)
    p2 = math.radians(lat2)
    dp = p2 - p1
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp * 0.5) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl * 0.5) ** 2
    return 2.0 * r * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))


def bearing_deg(lon1: float, lat1: float, lon2: float, lat2: float) -> float:
    """Góc phương vị (0..360 độ, 0 = Bắc, 90 = Đông)."""
    p1 = math.radians(lat1)
    p2 = math.radians(lat2)
    dl = math.radians(lon2 - lon1)
    y = math.sin(dl) * math.cos(p2)
    x = math.cos(p1) * math.sin(p2) - math.sin(p1) * math.cos(p2) * math.cos(dl)
    return (math.degrees(math.atan2(y, x)) + 360.0) % 360.0


def turn_modifier(prev_bearing: float, next_bearing: float) -> str:
    """Chuyển góc rẽ (-180..180) thành chuẩn OSRM modifier."""
    delta = (next_bearing - prev_bearing + 540.0) % 360.0 - 180.0
    if -22 <= delta <= 22:
        return "straight"
    if 22 < delta <= 55:
        return "slight right"
    if 55 < delta <= 135:
        return "right"
    if 135 < delta <= 165:
        return "sharp right"
    if -55 <= delta < -22:
        return "slight left"
    if -135 <= delta < -55:
        return "left"
    if -165 <= delta < -135:
        return "sharp left"
    return "uturn"


class LocalRouter:
    """Động cơ tìm đường A* trên đồ thị giao lộ Hà Nội (tương thích chuẩn OSRM)."""

    def __init__(self, graph_data: dict) -> None:
        self.mode: str = graph_data["mode"]
        self.coords = graph_data["coords"]  # numpy (N, 2) -> lon, lat
        self.adj: list[list[tuple]] = graph_data["adj"]
        self.max_speed_mps = 22.5 if self.mode == "car" else 1.4

        # Xây cKDTree trên hệ tọa độ phẳng mét để snap điểm chính xác trong < 0.2ms
        xy = self.coords.copy()
        xy[:, 0] *= METERS_PER_DEG_LON
        xy[:, 1] *= METERS_PER_DEG_LAT
        self.kdtree = cKDTree(xy)

    def nearest(self, lon: float, lat: float) -> tuple[int, float, float, float]:
        dist_m, idx = self.kdtree.query([lon * METERS_PER_DEG_LON, lat * METERS_PER_DEG_LAT])
        node_idx = int(idx)
        nlon, nlat = float(self.coords[node_idx, 0]), float(self.coords[node_idx, 1])
        return node_idx, nlon, nlat, float(dist_m)

    def astar(
        self,
        start_v: int,
        goal_v: int,
        penalized_edges: set[tuple[int, int]] | None = None,
    ) -> list[tuple] | None:
        if start_v == goal_v:
            return []

        coords = self.coords
        adj = self.adj
        goal_lon = float(coords[goal_v, 0])
        goal_lat = float(coords[goal_v, 1])
        inv_speed = 1.0 / self.max_speed_mps

        def heuristic(v: int) -> float:
            dx = (float(coords[v, 0]) - goal_lon) * METERS_PER_DEG_LON
            dy = (float(coords[v, 1]) - goal_lat) * METERS_PER_DEG_LAT
            return math.hypot(dx, dy) * inv_speed

        g_score: dict[int, float] = {start_v: 0.0}
        came_from: dict[int, tuple[int, tuple]] = {}
        pq: list[tuple[float, int]] = [(heuristic(start_v), start_v)]
        closed: set[int] = set()

        while pq:
            _, u = heapq.heappop(pq)
            if u == goal_v:
                path_edges = []
                cur = goal_v
                while cur in came_from:
                    prev_u, edge = came_from[cur]
                    path_edges.append((prev_u, edge))
                    cur = prev_u
                path_edges.reverse()
                return path_edges

            if u in closed:
                continue
            closed.add(u)
            gu = g_score[u]

            for edge in adj[u]:
                v = edge[0]
                if v in closed:
                    continue
                w_cost = edge[1]
                if penalized_edges and (u, v) in penalized_edges:
                    w_cost *= 1.85  # Phạt cạnh tuyến chính để tìm phương án thay thế khác biệt
                ng = gu + w_cost
                if ng < g_score.get(v, math.inf):
                    g_score[v] = ng
                    came_from[v] = (u, edge)
                    heapq.heappush(pq, (ng + heuristic(v), v))

        return None

    def build_osrm_route(self, path_edges: list[tuple], start_coord: tuple[float, float]) -> dict:
        if not path_edges:
            return {
                "distance": 0.0,
                "duration": 0.0,
                "geometry": {"type": "LineString", "coordinates": [list(start_coord), list(start_coord)]},
                "legs": [
                    {
                        "distance": 0.0,
                        "duration": 0.0,
                        "summary": "",
                        "steps": [
                            {
                                "distance": 0.0,
                                "duration": 0.0,
                                "name": "",
                                "maneuver": {"type": "arrive", "location": list(start_coord)},
                            }
                        ],
                    }
                ],
            }

        # Ghép hình học toàn tuyến + gom nhóm các đoạn liên tiếp cùng tên đường thành từng step chỉ dẫn
        full_coords: list[list[float]] = []
        raw_segments: list[dict] = []
        total_dist = 0.0
        total_dur = 0.0

        for _, edge in path_edges:
            _, dur, dist, name, hw, is_rb, e_coords = edge
            total_dist += dist
            total_dur += dur

            for idx, pt in enumerate(e_coords):
                if idx == 0 and full_coords and full_coords[-1][0] == pt[0] and full_coords[-1][1] == pt[1]:
                    continue
                full_coords.append([pt[0], pt[1]])

            start_b = bearing_deg(e_coords[0][0], e_coords[0][1], e_coords[1][0], e_coords[1][1])
            end_b = bearing_deg(e_coords[-2][0], e_coords[-2][1], e_coords[-1][0], e_coords[-1][1])
            raw_segments.append(
                {
                    "name": name,
                    "dist": dist,
                    "dur": dur,
                    "roundabout": is_rb,
                    "start_pt": e_coords[0],
                    "end_pt": e_coords[-1],
                    "start_bearing": start_b,
                    "end_bearing": end_b,
                }
            )

        # Tạo danh sách chỉ dẫn turn-by-turn chuẩn OSRM
        steps: list[dict] = []
        cur = raw_segments[0]
        cur_step = {
            "name": cur["name"],
            "distance": cur["dist"],
            "duration": cur["dur"],
            "maneuver": {
                "type": "depart",
                "modifier": "straight",
                "location": [cur["start_pt"][0], cur["start_pt"][1]],
            },
            "_end_bearing": cur["end_bearing"],
            "_roundabout": cur["roundabout"],
        }

        for seg in raw_segments[1:]:
            mod = turn_modifier(cur_step["_end_bearing"], seg["start_bearing"])
            same_road = (seg["name"] == cur_step["name"]) and (seg["roundabout"] == cur_step["_roundabout"])
            is_sharp_turn = mod not in ("straight", "slight left", "slight right")

            if same_road and not is_sharp_turn:
                cur_step["distance"] += seg["dist"]
                cur_step["duration"] += seg["dur"]
                cur_step["_end_bearing"] = seg["end_bearing"]
            else:
                steps.append(
                    {
                        "name": cur_step["name"],
                        "distance": round(cur_step["distance"], 1),
                        "duration": round(cur_step["duration"], 1),
                        "maneuver": cur_step["maneuver"],
                    }
                )
                m_type = "roundabout" if seg["roundabout"] else ("continue" if mod == "straight" else "turn")
                cur_step = {
                    "name": seg["name"],
                    "distance": seg["dist"],
                    "duration": seg["dur"],
                    "maneuver": {
                        "type": m_type,
                        "modifier": mod,
                        "location": [seg["start_pt"][0], seg["start_pt"][1]],
                    },
                    "_end_bearing": seg["end_bearing"],
                    "_roundabout": seg["roundabout"],
                }

        steps.append(
            {
                "name": cur_step["name"],
                "distance": round(cur_step["distance"], 1),
                "duration": round(cur_step["duration"], 1),
                "maneuver": cur_step["maneuver"],
            }
        )

        end_pt = raw_segments[-1]["end_pt"]
        steps.append(
            {
                "name": "",
                "distance": 0.0,
                "duration": 0.0,
                "maneuver": {"type": "arrive", "location": [end_pt[0], end_pt[1]]},
            }
        )

        # Lấy 2 tên đường chính dài nhất làm tóm tắt tuyến
        road_len: dict[str, float] = {}
        for s in raw_segments:
            if s["name"]:
                road_len[s["name"]] = road_len.get(s["name"], 0.0) + s["dist"]
        top_roads = [k for k, _ in sorted(road_len.items(), key=lambda kv: -kv[1])[:2]]

        return {
            "distance": round(total_dist, 1),
            "duration": round(total_dur, 1),
            "geometry": {"type": "LineString", "coordinates": full_coords},
            "legs": [
                {
                    "distance": round(total_dist, 1),
                    "duration": round(total_dur, 1),
                    "summary": ", ".join(top_roads),
                    "steps": steps,
                }
            ],
        }


class AppState:
    def __init__(self) -> None:
        self.pmtiles_file = None
        self.pmtiles_reader: Reader | None = None
        self.pmtiles_compression = Compression.NONE
        self.pmtiles_lock = threading.Lock()
        self.routers: dict[str, LocalRouter] = {}
        self.db_path = GEOCODER_DB

    def startup(self) -> None:
        if PMTILES_PATH.exists():
            self.pmtiles_file = open(PMTILES_PATH, "rb")
            source = MmapSource(self.pmtiles_file)
            self.pmtiles_reader = Reader(source)
            header = self.pmtiles_reader.header()
            self.pmtiles_compression = header.get("tile_compression", Compression.NONE)
            print(f"[Tiles] Da nap {PMTILES_PATH.name} (compression={self.pmtiles_compression})")
        else:
            print(f"[CANH BAO] Chua co file {PMTILES_PATH}")

        if ROUTING_PKL.exists():
            with open(ROUTING_PKL, "rb") as f:
                graphs = pickle.load(f)
            for mode in ("car", "foot"):
                if mode in graphs:
                    self.routers[mode] = LocalRouter(graphs[mode])
                    print(
                        f"[Routing] Da nap {mode}: "
                        f"{graphs[mode]['num_nodes']:,} giao lo, {graphs[mode]['num_edges']:,} canh"
                    )
        else:
            print(f"[CANH BAO] Chua co file {ROUTING_PKL}")

        if self.db_path.exists():
            print(f"[Geocoder] Da ket noi {self.db_path.name}")
        else:
            print(f"[CANH BAO] Chua co file {self.db_path}")

    def shutdown(self) -> None:
        if self.pmtiles_file is not None:
            self.pmtiles_file.close()
            self.pmtiles_file = None


state = AppState()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    state.startup()
    yield
    state.shutdown()


app = FastAPI(title="Local Map Stack (Python Native)", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["GET", "OPTIONS"],
    allow_headers=["*"],
)


# =============================================================================
# 1. TileServer GL-compatible Endpoints (Vector Tiles + Styles + Fonts offline)
# =============================================================================
@app.get("/tiles/styles.json")
def list_styles(request: Request):
    if state.pmtiles_reader is None:
        raise HTTPException(status_code=503, detail="hanoi.pmtiles chưa sẵn sàng")
    base = str(request.base_url).rstrip("/")
    return [
        {"id": "hanoi-light", "name": "Hà Nội Sáng", "url": f"{base}/tiles/styles/hanoi-light/style.json"},
        {"id": "hanoi-dark", "name": "Hà Nội Tối", "url": f"{base}/tiles/styles/hanoi-dark/style.json"},
    ]


@app.get("/tiles/styles/{style_id}/style.json")
def get_style(style_id: str, request: Request):
    base = str(request.base_url).rstrip("/")
    theme = "dark" if style_id == "hanoi-dark" else "light"
    return JSONResponse(build_style(theme=theme, base_url=base))


@app.get("/tiles/data/hanoi/{z}/{x}/{y}.mvt")
def get_vector_tile(z: int, x: int, y: int):
    if state.pmtiles_reader is None:
        raise HTTPException(status_code=503, detail="Tile archive chưa sẵn sàng")
    with state.pmtiles_lock:
        raw = state.pmtiles_reader.get(z, x, y)
    if not raw:
        return Response(status_code=204)

    headers = {"Cache-Control": "public, max-age=86400"}
    if state.pmtiles_compression == Compression.GZIP:
        headers["Content-Encoding"] = "gzip"
    elif raw[:2] == b"\x1f\x8b":
        headers["Content-Encoding"] = "gzip"
    return Response(content=raw, media_type="application/vnd.mapbox-vector-tile", headers=headers)


@app.get("/tiles/fonts/{fontstack}/{glyph_range}.pbf")
def get_font_glyph(fontstack: str, glyph_range: str):
    if ".." in fontstack or ".." in glyph_range:
        raise HTTPException(status_code=400, detail="Invalid path")
    # Nếu MapLibre yêu cầu nhiều font ghép bằng dấu phẩy, lấy font đầu tiên
    primary_font = fontstack.split(",")[0].strip()
    path = FONTS_DIR / primary_font / f"{glyph_range}.pbf"
    if not path.exists():
        # Fallback sang Noto Sans Regular nếu font phụ chưa tải
        alt = FONTS_DIR / "Noto Sans Regular" / f"{glyph_range}.pbf"
        if alt.exists():
            path = alt
        else:
            # Trả về PBF rỗng hợp lệ để MapLibre không báo lỗi 404 với các ký tự hiếm
            return Response(content=b"", media_type="application/x-protobuf")
    return FileResponse(path, media_type="application/x-protobuf", headers={"Cache-Control": "public, max-age=604800"})


# =============================================================================
# 2. Photon-compatible Geocoding Endpoints (SQLite FTS5 + R-Tree)
# =============================================================================
def row_to_photon_feature(row: tuple) -> dict:
    _, name, _, street, housenumber, district, city, category, _, lon, lat, _ = row
    props: dict = {
        "name": name,
        "city": city or "Hà Nội",
        "country": "Việt Nam",
        "osm_value": category,
        "type": category,
    }
    if street:
        props["street"] = street
    if housenumber:
        props["housenumber"] = housenumber
    if district:
        props["district"] = district

    return {
        "type": "Feature",
        "geometry": {"type": "Point", "coordinates": [lon, lat]},
        "properties": props,
    }


@app.get("/geocode/api")
def forward_geocode(
    q: str = Query(..., min_length=1),
    limit: int = Query(7, ge=1, le=20),
    lat: float | None = None,
    lon: float | None = None,
):
    if not state.db_path.exists():
        raise HTTPException(status_code=503, detail="Cơ sở dữ liệu địa chỉ chưa sẵn sàng")

    q_ascii = strip_vietnamese(q)
    tokens = [t for t in re.findall(r"[a-z0-9]+", q_ascii) if t]
    if not tokens:
        return {"type": "FeatureCollection", "features": []}

    fts_query = " AND ".join(f"{tok}*" for tok in tokens)

    conn = sqlite3.connect(f"file:{state.db_path}?mode=ro", uri=True)
    try:
        rows = conn.execute(
            """
            SELECT p.*
            FROM places_fts f
            JOIN places p ON p.id = f.rowid
            WHERE places_fts MATCH ?
            ORDER BY
                CASE
                    WHEN p.name_ascii = ? THEN 0
                    WHEN p.name_ascii LIKE ? THEN 1
                    WHEN p.name_ascii LIKE ? THEN 2
                    ELSE 3
                END,
                p.importance DESC,
                length(p.name_ascii) ASC
            LIMIT ?
            """,
            (fts_query, q_ascii, f"{q_ascii}%", f"%{q_ascii}%", max(limit * 10, 60)),
        ).fetchall()
    finally:
        conn.close()

    # Xếp hạng ưu tiên: khớp chính xác > bắt đầu bằng > chứa nguyên cụm trong tên > đủ từ trong tên > khớp địa chỉ phụ
    if len(rows) > 1:
        def rank_key(r: tuple) -> tuple:
            name_a = r[2]
            name_words = set(re.findall(r"[a-z0-9]+", name_a))
            if name_a == q_ascii:
                tier = 0
            elif name_a.startswith(q_ascii):
                tier = 1
            elif f" {q_ascii} " in f" {name_a} ":
                tier = 2
            elif all(any(w.startswith(t) for w in name_words) for t in tokens):
                tier = 3
            elif q_ascii in name_a:
                tier = 4
            else:
                tier = 5

            dist_penalty = 0.0
            if lat is not None and lon is not None:
                dist_penalty = min(haversine_m(lon, lat, r[9], r[10]) / 1000.0 * 0.8, 18.0)

            # Ưu tiên địa điểm quan trọng và tên ngắn gọn rõ nghĩa
            score = r[8] - dist_penalty - min(len(name_a) * 0.25, 15.0)
            return (tier, -score)

        rows.sort(key=rank_key)

    features = [row_to_photon_feature(r) for r in rows[:limit]]
    return JSONResponse(
        content={"type": "FeatureCollection", "features": features},
        media_type="application/json; charset=utf-8",
    )


@app.get("/geocode/reverse")
def reverse_geocode(lon: float = Query(...), lat: float = Query(...)):
    if not state.db_path.exists():
        raise HTTPException(status_code=503, detail="Cơ sở dữ liệu địa chỉ chưa sẵn sàng")

    conn = sqlite3.connect(f"file:{state.db_path}?mode=ro", uri=True)
    try:
        # Mở rộng bán kính tìm kiếm dần từ ~150m -> 600m -> 2km
        candidates = []
        for delta in (0.0015, 0.006, 0.02):
            candidates = conn.execute(
                """
                SELECT p.*
                FROM places_rtree r
                JOIN places p ON p.id = r.id
                WHERE r.min_lon >= ? AND r.max_lon <= ?
                  AND r.min_lat >= ? AND r.max_lat <= ?
                LIMIT 80
                """,
                (lon - delta, lon + delta, lat - delta, lat + delta),
            ).fetchall()
            if candidates:
                break
    finally:
        conn.close()

    if not candidates:
        return {"type": "FeatureCollection", "features": []}

    candidates.sort(key=lambda r: haversine_m(lon, lat, r[9], r[10]) - (r[8] * 0.15))
    return JSONResponse(
        content={"type": "FeatureCollection", "features": [row_to_photon_feature(candidates[0])]},
        media_type="application/json; charset=utf-8",
    )


# =============================================================================
# 3. OSRM-compatible Routing & Nearest Endpoints (Car & Foot)
# =============================================================================
def parse_coord_pair(coord_str: str) -> tuple[float, float]:
    parts = coord_str.split(",")
    if len(parts) != 2:
        raise HTTPException(status_code=400, detail="Tọa độ không hợp lệ (cần dạng lon,lat)")
    return float(parts[0]), float(parts[1])


@app.get("/route/{mode}/nearest/v1/{profile}/{coord}")
def osrm_nearest(mode: str, profile: str, coord: str):
    router = state.routers.get(mode)
    if router is None:
        raise HTTPException(status_code=503, detail=f"Đồ thị tìm đường '{mode}' chưa sẵn sàng")
    lon, lat = parse_coord_pair(coord)
    _, nlon, nlat, dist = router.nearest(lon, lat)
    return {
        "code": "Ok",
        "waypoints": [{"location": [nlon, nlat], "distance": round(dist, 1), "name": ""}],
    }


@app.get("/route/{mode}/route/v1/{profile}/{coords}")
def osrm_route(
    mode: str,
    profile: str,
    coords: str,
    alternatives: str = "true",
):
    router = state.routers.get(mode)
    if router is None:
        raise HTTPException(status_code=503, detail=f"Đồ thị tìm đường '{mode}' chưa sẵn sàng")

    raw_pts = coords.split(";")
    if len(raw_pts) < 2:
        raise HTTPException(status_code=400, detail="Cần ít nhất 2 điểm lon1,lat1;lon2,lat2")

    lon1, lat1 = parse_coord_pair(raw_pts[0])
    lon2, lat2 = parse_coord_pair(raw_pts[-1])

    start_v, slon, slat, _ = router.nearest(lon1, lat1)
    goal_v, glon, glat, _ = router.nearest(lon2, lat2)

    primary_edges = router.astar(start_v, goal_v)
    if primary_edges is None:
        return {"code": "NoRoute", "routes": []}

    routes = [router.build_osrm_route(primary_edges, (slon, slat))]

    # Tìm thêm tuyến thay thế bằng cách phạt nhẹ các cạnh ở phần giữa tuyến chính
    if alternatives.lower() in ("true", "1", "2") and len(primary_edges) >= 6:
        margin = max(1, len(primary_edges) // 8)
        penalized = {(u, e[0]) for u, e in primary_edges[margin : len(primary_edges) - margin]}
        alt_edges = router.astar(start_v, goal_v, penalized_edges=penalized)
        if alt_edges:
            alt_route = router.build_osrm_route(alt_edges, (slon, slat))
            # Chỉ hiển thị nếu tuyến thay thế khác biệt đáng kể và không quá vòng vèo (< 1.45x)
            same_sig = abs(alt_route["distance"] - routes[0]["distance"]) < 40 and abs(
                alt_route["duration"] - routes[0]["duration"]
            ) < 10
            if not same_sig and alt_route["duration"] <= routes[0]["duration"] * 1.45:
                routes.append(alt_route)

    return {
        "code": "Ok",
        "routes": routes,
        "waypoints": [
            {"location": [slon, slat], "name": ""},
            {"location": [glon, glat], "name": ""},
        ],
    }


# =============================================================================
# 4. Static Web UI (MapLibre GL JS offline)
# =============================================================================
@app.get("/")
def serve_index():
    return FileResponse(WEB_DIR / "index.html")


@app.get("/styles.css")
def serve_css():
    return FileResponse(WEB_DIR / "styles.css", media_type="text/css")


@app.get("/app.js")
def serve_js():
    return FileResponse(WEB_DIR / "app.js", media_type="application/javascript")


@app.get("/vendor/{filename}")
def serve_vendor(filename: str):
    if ".." in filename or "/" in filename or "\\" in filename:
        raise HTTPException(status_code=400, detail="Invalid filename")
    path = WEB_DIR / "vendor" / filename
    if not path.exists():
        raise HTTPException(status_code=404, detail="Not found")
    media = "application/javascript" if filename.endswith(".js") else "text/css"
    return FileResponse(path, media_type=media, headers={"Cache-Control": "public, max-age=604800"})
