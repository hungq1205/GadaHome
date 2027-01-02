"""
Tải các tài nguyên cục bộ 1 lần duy nhất cho chế độ chạy Python Native (không cần Docker):
  1. MapLibre GL JS + CSS -> web/vendor/
  2. Bộ font Noto Sans (đầy đủ dấu tiếng Việt) -> data/assets/fonts/
  3. Vector tiles Hà Nội (.pmtiles) từ Protomaps -> data/tiles/hanoi.pmtiles
  4. Dữ liệu OpenStreetMap Việt Nam -> data/osm/vietnam-latest.osm.pbf
"""

from __future__ import annotations

import json
import pathlib
import subprocess
import sys
import urllib.parse
import urllib.request
import zipfile

PROJECT_ROOT = pathlib.Path(__file__).resolve().parent.parent
WEB_VENDOR = PROJECT_ROOT / "web" / "vendor"
DATA_DIR = PROJECT_ROOT / "data"
OSM_DIR = DATA_DIR / "osm"
TILES_DIR = DATA_DIR / "tiles"
FONTS_DIR = DATA_DIR / "assets" / "fonts"
TOOLS_DIR = DATA_DIR / "tools"

# Bao trọn nội thành Hà Nội, Long Biên, Gia Lâm, Hà Đông, Đông Anh, Sân bay Nội Bài
HANOI_BBOX = "105.55,20.80,106.05,21.30"

MAPLIBRE_VERSION = "4.7.1"
PMTILES_CLI_VERSION = "1.31.2"
GEOFABRIK_VN_URL = "https://download.geofabrik.de/asia/vietnam-latest.osm.pbf"
PROTOMAPS_BUILDS_META = "https://build-metadata.protomaps.dev/builds.json"
PROTOMAPS_BASE_URL = "https://build.protomaps.com"
PROTOMAPS_FONTS_BASE = "https://protomaps.github.io/basemaps-assets/fonts"

# Các dải Unicode cần cho tiếng Việt (ASCII, Latin-1, Latin Ext A/B, Latin Ext Additional 7680-7935, Punctuation)
FONT_FAMILIES = ["Noto Sans Regular", "Noto Sans Medium"]
FONT_RANGES = [
    "0-255",
    "256-511",
    "512-767",
    "768-1023",
    "7680-7935",
    "8192-8447",
]


def download_file(url: str, dest: pathlib.Path, min_bytes: int = 100, label: str = "") -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists() and dest.stat().st_size >= min_bytes:
        print(f"  [OK] Da co san: {dest.relative_to(PROJECT_ROOT)} ({dest.stat().st_size / 1024:.1f} KB)")
        return

    tag = label or dest.name
    print(f"  [TAI] {tag} <- {url}")
    req = urllib.request.Request(url, headers={"User-Agent": "LocalMapStack/1.0"})
    tmp = dest.with_suffix(dest.suffix + ".part")
    try:
        with urllib.request.urlopen(req, timeout=120) as resp, open(tmp, "wb") as out:
            total = resp.headers.get("Content-Length")
            total_int = int(total) if total and total.isdigit() else 0
            downloaded = 0
            last_pct = -1
            while True:
                chunk = resp.read(256 * 1024)
                if not chunk:
                    break
                out.write(chunk)
                downloaded += len(chunk)
                if total_int > 5 * 1024 * 1024:
                    pct = int(downloaded * 100 / total_int)
                    if pct >= last_pct + 10:
                        last_pct = pct
                        print(
                            f"        ... {pct}% ({downloaded / (1024 * 1024):.1f} / {total_int / (1024 * 1024):.1f} MB)",
                            flush=True,
                        )
        tmp.replace(dest)
        print(f"  [XONG] {dest.relative_to(PROJECT_ROOT)} ({dest.stat().st_size / (1024 * 1024):.2f} MB)")
    except Exception:
        if tmp.exists():
            tmp.unlink(missing_ok=True)
        raise


def download_maplibre() -> None:
    print("\n=== 1/4: Tai MapLibre GL JS (chay offline) ===")
    download_file(
        f"https://unpkg.com/maplibre-gl@{MAPLIBRE_VERSION}/dist/maplibre-gl.js",
        WEB_VENDOR / "maplibre-gl.js",
        min_bytes=100_000,
    )
    download_file(
        f"https://unpkg.com/maplibre-gl@{MAPLIBRE_VERSION}/dist/maplibre-gl.css",
        WEB_VENDOR / "maplibre-gl.css",
        min_bytes=5_000,
    )


def download_fonts() -> None:
    print("\n=== 2/4: Tai font Noto Sans (day du dau tieng Viet) ===")
    for fam in FONT_FAMILIES:
        encoded_fam = urllib.parse.quote(fam)
        for rng in FONT_RANGES:
            url = f"{PROTOMAPS_FONTS_BASE}/{encoded_fam}/{rng}.pbf"
            dest = FONTS_DIR / fam / f"{rng}.pbf"
            download_file(url, dest, min_bytes=50, label=f"{fam}/{rng}.pbf")


def download_hanoi_pmtiles() -> None:
    print("\n=== 3/4: Cat ban do Vector Tiles Ha Noi (.pmtiles) tu Protomaps ===")
    pmtiles_out = TILES_DIR / "hanoi.pmtiles"
    if pmtiles_out.exists() and pmtiles_out.stat().st_size > 2 * 1024 * 1024:
        print(f"  [OK] Da co san: {pmtiles_out.relative_to(PROJECT_ROOT)} ({pmtiles_out.stat().st_size / (1024 * 1024):.1f} MB)")
        return

    pmtiles_exe = TOOLS_DIR / "pmtiles.exe"
    if not pmtiles_exe.exists():
        zip_path = TOOLS_DIR / f"go-pmtiles_{PMTILES_CLI_VERSION}_Windows_x86_64.zip"
        download_file(
            f"https://github.com/protomaps/go-pmtiles/releases/download/v{PMTILES_CLI_VERSION}/go-pmtiles_{PMTILES_CLI_VERSION}_Windows_x86_64.zip",
            zip_path,
            min_bytes=500_000,
            label="go-pmtiles CLI",
        )
        with zipfile.ZipFile(zip_path, "r") as zf:
            for member in zf.namelist():
                if member.endswith("pmtiles.exe"):
                    with zf.open(member) as src, open(pmtiles_exe, "wb") as dst:
                        dst.write(src.read())
                    break
        zip_path.unlink(missing_ok=True)
        if not pmtiles_exe.exists():
            raise RuntimeError("Khong tim thay pmtiles.exe trong goi tai ve.")

    print(f"  [META] Lay ban build Protomaps moi nhat tu {PROTOMAPS_BUILDS_META}...")
    req = urllib.request.Request(PROTOMAPS_BUILDS_META, headers={"User-Agent": "LocalMapStack/1.0"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        builds = json.loads(resp.read().decode("utf-8"))
    if not builds:
        raise RuntimeError("Danh sach Protomaps builds rong.")
    latest_key = builds[-1]["key"]
    remote_pmtiles = f"{PROTOMAPS_BASE_URL}/{latest_key}"
    print(f"  [EXTRACT] Cat vung Ha Noi (bbox={HANOI_BBOX}, maxzoom=15) tu {remote_pmtiles}...")

    TILES_DIR.mkdir(parents=True, exist_ok=True)
    cmd = [
        str(pmtiles_exe),
        "extract",
        remote_pmtiles,
        str(pmtiles_out),
        f"--bbox={HANOI_BBOX}",
        "--maxzoom=15",
    ]
    res = subprocess.run(cmd, check=False)
    if res.returncode != 0 or not pmtiles_out.exists():
        raise RuntimeError(f"pmtiles extract that bai (code={res.returncode}).")
    print(f"  [XONG] {pmtiles_out.relative_to(PROJECT_ROOT)} ({pmtiles_out.stat().st_size / (1024 * 1024):.2f} MB)")


def download_osm_vietnam() -> None:
    print("\n=== 4/4: Tai du lieu OpenStreetMap Viet Nam (Geofabrik) ===")
    dest = OSM_DIR / "vietnam-latest.osm.pbf"
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists() and dest.stat().st_size >= 50 * 1024 * 1024:
        print(f"  [OK] Da co san: {dest.relative_to(PROJECT_ROOT)} ({dest.stat().st_size / (1024 * 1024):.1f} MB)")
        return

    tmp = dest.with_suffix(".osm.pbf.part")
    print(f"  [TAI] vietnam-latest.osm.pbf <- {GEOFABRIK_VN_URL} (ho tro resume bang curl)")
    for attempt in range(1, 6):
        res = subprocess.run(
            [
                "curl.exe",
                "-L",
                "--fail",
                "--retry",
                "5",
                "--retry-delay",
                "3",
                "--speed-limit",
                "10000",
                "--speed-time",
                "25",
                "-C",
                "-",
                "-o",
                str(tmp),
                GEOFABRIK_VN_URL,
            ],
            check=False,
        )
        if res.returncode == 0 and tmp.exists() and tmp.stat().st_size >= 50 * 1024 * 1024:
            break
        print(f"  [THU LAI {attempt}/5] curl exit={res.returncode}, dang noi tiep tu byte da tai...")
    if res.returncode != 0 or not tmp.exists() or tmp.stat().st_size < 50 * 1024 * 1024:
        raise RuntimeError(f"Tai vietnam-latest.osm.pbf that bai (curl exit={res.returncode}).")
    tmp.replace(dest)
    print(f"  [XONG] {dest.relative_to(PROJECT_ROOT)} ({dest.stat().st_size / (1024 * 1024):.2f} MB)")


def main() -> None:
    download_maplibre()
    download_fonts()
    download_hanoi_pmtiles()
    download_osm_vietnam()
    print("\nTAT CA TAI NGUYEN DA SAN SANG!")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"\nLOI: {exc}", file=sys.stderr)
        sys.exit(1)
