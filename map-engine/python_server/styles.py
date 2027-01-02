"""
MapLibre GL Vector Styles (Sáng & Tối) tương thích 100% với Protomaps v4 vector tiles
và hiển thị ưu tiên tên tiếng Việt (name:vi -> name) bằng bộ font Noto Sans cục bộ.
"""

from __future__ import annotations

VI_LABEL = ["coalesce", ["get", "name:vi"], ["get", "name"]]


def build_style(theme: str = "light", base_url: str = "") -> dict:
    is_dark = theme == "dark"

    c = (
        {
            "bg": "#111827",
            "earth": "#161f2e",
            "park": "#1b3329",
            "wood": "#172d23",
            "water": "#163554",
            "building": "#222e42",
            "building_line": "#2d3b52",
            "minor_road": "#2a364a",
            "minor_casing": "#1d2738",
            "major_road": "#3b4c68",
            "major_casing": "#253348",
            "primary_road": "#5b4a2b",
            "primary_casing": "#3b301b",
            "highway": "#7c4a2d",
            "highway_casing": "#4d2c19",
            "rail": "#3c4b64",
            "boundary": "#475569",
            "text": "#e2e8f0",
            "text_muted": "#94a3b8",
            "halo": "#111827",
            "water_text": "#7dd3fc",
        }
        if is_dark
        else {
            "bg": "#eef2f6",
            "earth": "#f5f4f0",
            "park": "#d8eed4",
            "wood": "#cce7c6",
            "water": "#aad3df",
            "building": "#e5e1d8",
            "building_line": "#d4cfc4",
            "minor_road": "#ffffff",
            "minor_casing": "#d8dde6",
            "major_road": "#fef9d7",
            "major_casing": "#e0d39a",
            "primary_road": "#fde49b",
            "primary_casing": "#dfb85c",
            "highway": "#f8b26a",
            "highway_casing": "#d98236",
            "rail": "#b4bcc8",
            "boundary": "#94a3b8",
            "text": "#1f2937",
            "text_muted": "#4b5563",
            "halo": "#ffffff",
            "water_text": "#2b6cb0",
        }
    )

    return {
        "version": 8,
        "name": "Hà Nội Tối (Offline)" if is_dark else "Hà Nội Sáng (Offline)",
        "sources": {
            "protomaps": {
                "type": "vector",
                "tiles": [f"{base_url}/tiles/data/hanoi/{{z}}/{{x}}/{{y}}.mvt"],
                "minzoom": 0,
                "maxzoom": 15,
                "bounds": [105.55, 20.80, 106.05, 21.30],
                "attribution": "© OpenStreetMap contributors • Local Vector Tiles",
            }
        },
        "glyphs": f"{base_url}/tiles/fonts/{{fontstack}}/{{range}}.pbf",
        "layers": [
            {
                "id": "background",
                "type": "background",
                "paint": {"background-color": c["bg"]},
            },
            {
                "id": "earth",
                "type": "fill",
                "source": "protomaps",
                "source-layer": "earth",
                "paint": {"fill-color": c["earth"]},
            },
            {
                "id": "landcover",
                "type": "fill",
                "source": "protomaps",
                "source-layer": "landcover",
                "paint": {
                    "fill-color": [
                        "match",
                        ["get", "kind"],
                        ["forest", "wood"],
                        c["wood"],
                        ["grass", "scrub", "farmland", "wetland"],
                        c["park"],
                        c["earth"],
                    ],
                    "fill-opacity": 0.65,
                },
            },
            {
                "id": "landuse-parks",
                "type": "fill",
                "source": "protomaps",
                "source-layer": "landuse",
                "filter": [
                    "in",
                    ["get", "kind"],
                    ["literal", ["park", "garden", "meadow", "forest", "grass", "recreation_ground", "playground", "golf_course", "nature_reserve", "cemetery"]],
                ],
                "paint": {"fill-color": c["park"], "fill-opacity": 0.85},
            },
            {
                "id": "water",
                "type": "fill",
                "source": "protomaps",
                "source-layer": "water",
                "filter": ["==", ["geometry-type"], "Polygon"],
                "paint": {"fill-color": c["water"]},
            },
            {
                "id": "water-streams",
                "type": "line",
                "source": "protomaps",
                "source-layer": "water",
                "filter": ["==", ["geometry-type"], "LineString"],
                "paint": {
                    "line-color": c["water"],
                    "line-width": ["interpolate", ["linear"], ["zoom"], 10, 1.2, 15, 4.5],
                },
            },
            {
                "id": "buildings",
                "type": "fill",
                "source": "protomaps",
                "source-layer": "buildings",
                "minzoom": 13,
                "filter": ["==", ["geometry-type"], "Polygon"],
                "paint": {
                    "fill-color": c["building"],
                    "fill-outline-color": c["building_line"],
                    "fill-opacity": ["interpolate", ["linear"], ["zoom"], 13, 0.35, 15, 0.92],
                },
            },
            {
                "id": "boundaries",
                "type": "line",
                "source": "protomaps",
                "source-layer": "boundaries",
                "paint": {
                    "line-color": c["boundary"],
                    "line-dasharray": [4, 2],
                    "line-width": 1.1,
                    "line-opacity": 0.6,
                },
            },
            {
                "id": "roads-rail",
                "type": "line",
                "source": "protomaps",
                "source-layer": "roads",
                "filter": ["==", ["get", "kind"], "rail"],
                "paint": {
                    "line-color": c["rail"],
                    "line-dasharray": [3, 3],
                    "line-width": ["interpolate", ["linear"], ["zoom"], 10, 0.8, 15, 2],
                },
            },
            # Đường nhỏ (ngõ, phố nội bộ)
            {
                "id": "roads-minor-casing",
                "type": "line",
                "source": "protomaps",
                "source-layer": "roads",
                "minzoom": 12,
                "filter": ["in", ["get", "kind"], ["literal", ["minor_road", "other", "path"]]],
                "layout": {"line-cap": "round", "line-join": "round"},
                "paint": {
                    "line-color": c["minor_casing"],
                    "line-width": ["interpolate", ["exponential", 1.6], ["zoom"], 12, 1.5, 15, 6.5, 18, 14],
                },
            },
            {
                "id": "roads-minor",
                "type": "line",
                "source": "protomaps",
                "source-layer": "roads",
                "minzoom": 12,
                "filter": ["in", ["get", "kind"], ["literal", ["minor_road", "other", "path"]]],
                "layout": {"line-cap": "round", "line-join": "round"},
                "paint": {
                    "line-color": c["minor_road"],
                    "line-width": ["interpolate", ["exponential", 1.6], ["zoom"], 12, 0.9, 15, 5, 18, 11.5],
                },
            },
            # Đường trung bình (medium / secondary / tertiary)
            {
                "id": "roads-medium-casing",
                "type": "line",
                "source": "protomaps",
                "source-layer": "roads",
                "minzoom": 10,
                "filter": ["==", ["get", "kind"], "medium_road"],
                "layout": {"line-cap": "round", "line-join": "round"},
                "paint": {
                    "line-color": c["major_casing"],
                    "line-width": ["interpolate", ["exponential", 1.6], ["zoom"], 10, 1.6, 14, 7, 17, 16],
                },
            },
            {
                "id": "roads-medium",
                "type": "line",
                "source": "protomaps",
                "source-layer": "roads",
                "minzoom": 10,
                "filter": ["==", ["get", "kind"], "medium_road"],
                "layout": {"line-cap": "round", "line-join": "round"},
                "paint": {
                    "line-color": c["major_road"],
                    "line-width": ["interpolate", ["exponential", 1.6], ["zoom"], 10, 1.0, 14, 5.2, 17, 13.5],
                },
            },
            # Đường lớn (major_road / primary / trunk)
            {
                "id": "roads-major-casing",
                "type": "line",
                "source": "protomaps",
                "source-layer": "roads",
                "filter": ["==", ["get", "kind"], "major_road"],
                "layout": {"line-cap": "round", "line-join": "round"},
                "paint": {
                    "line-color": c["primary_casing"],
                    "line-width": ["interpolate", ["exponential", 1.6], ["zoom"], 8, 1.5, 13, 6.5, 17, 19],
                },
            },
            {
                "id": "roads-major",
                "type": "line",
                "source": "protomaps",
                "source-layer": "roads",
                "filter": ["==", ["get", "kind"], "major_road"],
                "layout": {"line-cap": "round", "line-join": "round"},
                "paint": {
                    "line-color": c["primary_road"],
                    "line-width": ["interpolate", ["exponential", 1.6], ["zoom"], 8, 0.9, 13, 4.8, 17, 16],
                },
            },
            # Cao tốc (highway / motorway)
            {
                "id": "roads-highway-casing",
                "type": "line",
                "source": "protomaps",
                "source-layer": "roads",
                "filter": ["==", ["get", "kind"], "highway"],
                "layout": {"line-cap": "round", "line-join": "round"},
                "paint": {
                    "line-color": c["highway_casing"],
                    "line-width": ["interpolate", ["exponential", 1.6], ["zoom"], 7, 1.8, 13, 8, 17, 22],
                },
            },
            {
                "id": "roads-highway",
                "type": "line",
                "source": "protomaps",
                "source-layer": "roads",
                "filter": ["==", ["get", "kind"], "highway"],
                "layout": {"line-cap": "round", "line-join": "round"},
                "paint": {
                    "line-color": c["highway"],
                    "line-width": ["interpolate", ["exponential", 1.6], ["zoom"], 7, 1.1, 13, 6, 17, 19],
                },
            },
            # Nhãn tên đường phố tiếng Việt
            {
                "id": "roads-labels",
                "type": "symbol",
                "source": "protomaps",
                "source-layer": "roads",
                "minzoom": 13,
                "layout": {
                    "symbol-placement": "line",
                    "text-field": VI_LABEL,
                    "text-font": ["Noto Sans Regular"],
                    "text-size": ["interpolate", ["linear"], ["zoom"], 13, 10.5, 16, 13],
                    "text-max-angle": 30,
                },
                "paint": {
                    "text-color": c["text"],
                    "text-halo-color": c["halo"],
                    "text-halo-width": 1.6,
                },
            },
            # Nhãn sông / hồ
            {
                "id": "water-labels",
                "type": "symbol",
                "source": "protomaps",
                "source-layer": "water",
                "minzoom": 12,
                "layout": {
                    "text-field": VI_LABEL,
                    "text-font": ["Noto Sans Medium"],
                    "text-size": 12,
                },
                "paint": {
                    "text-color": c["water_text"],
                    "text-halo-color": c["halo"],
                    "text-halo-width": 1.4,
                },
            },
            # Nhãn POI nổi bật
            {
                "id": "pois-labels",
                "type": "symbol",
                "source": "protomaps",
                "source-layer": "pois",
                "minzoom": 14,
                "layout": {
                    "text-field": VI_LABEL,
                    "text-font": ["Noto Sans Regular"],
                    "text-size": 11,
                    "text-max-width": 9,
                    "text-offset": [0, 0.6],
                },
                "paint": {
                    "text-color": c["text_muted"],
                    "text-halo-color": c["halo"],
                    "text-halo-width": 1.3,
                },
            },
            # Nhãn phường / quận / khu vực
            {
                "id": "places-suburb",
                "type": "symbol",
                "source": "protomaps",
                "source-layer": "places",
                "minzoom": 11,
                "filter": ["in", ["get", "kind"], ["literal", ["neighbourhood", "macrohood", "locality"]]],
                "layout": {
                    "text-field": VI_LABEL,
                    "text-font": ["Noto Sans Medium"],
                    "text-size": ["interpolate", ["linear"], ["zoom"], 11, 11.5, 14, 14],
                    "text-max-width": 8,
                },
                "paint": {
                    "text-color": c["text"],
                    "text-halo-color": c["halo"],
                    "text-halo-width": 1.8,
                },
            },
            # Nhãn thành phố / tỉnh
            {
                "id": "places-city",
                "type": "symbol",
                "source": "protomaps",
                "source-layer": "places",
                "filter": ["in", ["get", "kind"], ["literal", ["city", "region", "country"]]],
                "layout": {
                    "text-field": VI_LABEL,
                    "text-font": ["Noto Sans Medium"],
                    "text-size": ["interpolate", ["linear"], ["zoom"], 8, 14, 13, 19],
                },
                "paint": {
                    "text-color": c["text"],
                    "text-halo-color": c["halo"],
                    "text-halo-width": 2.0,
                },
            },
        ],
    }
