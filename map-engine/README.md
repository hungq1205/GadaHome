# Local Map Stack — Hà Nội (Docker Compose)

Hệ thống bản đồ **chạy hoàn toàn cục bộ (local / self-hosted)** sử dụng dữ liệu OpenStreetMap, hỗ trợ đầy đủ **hiển thị bản đồ vector**, **tìm kiếm địa chỉ (Forward & Reverse Geocoding)** và **tìm đường đa phương tiện có chỉ dẫn rẽ tiếng Việt**.

## Kiến trúc hệ thống

```text
Trình duyệt / Ứng dụng của bạn (http://localhost:8080)
                        │
                        ▼
       ┌────────────────────────────────────┐
       │   Nginx Gateway + Web UI (:8080)   │  <-- MapLibre GL JS đóng gói sẵn (offline)
       │  /             -> Web App          │
       │  /tiles/*      -> TileServer GL    │
       │  /geocode/*    -> Photon           │
       │  /route/car/*  -> OSRM Car         │
       │  /route/foot/* -> OSRM Foot        │
       └───────┬──────────┬──────────┬──────┘
               │          │          │
    ┌──────────▼─┐   ┌────▼─────┐  ┌─▼──────────────┐
    │ TileServer │   │  Photon  │  │  OSRM Backend  │
    │     GL     │   │ Geocoder │  │  (Car + Foot)  │
    │  (:8081)   │   │ (:2322)  │  │ (:5000, :5001) │
    └────────────┘   └──────────┘  └────────────────┘
```

### Thành phần sử dụng
| Thành phần | Docker Image | Chức năng |
| :--- | :--- | :--- |
| **TileServer GL** | `maptiler/tileserver-gl:latest` | Phục vụ bản đồ vector (`.mbtiles`), style & font cục bộ |
| **Planetiler** *(build-time)* | `ghcr.io/onthegomap/planetiler:latest` | Chuyển đổi `.osm.pbf` sang `hanoi.mbtiles` tốc độ cao |
| **Photon** | `rtuszik/photon-docker:latest` | Tìm địa chỉ có gợi ý autocomplete & tra ngược tọa độ → địa chỉ |
| **OSRM** | `ghcr.io/project-osrm/osrm-backend:latest` | Tìm đường nhanh (thuật toán MLD) cho Ô tô/Xe máy & Đi bộ |
| **Web UI + Gateway** | `nginx:1.27-alpine` + **MapLibre GL JS** | Giao diện bản đồ tiếng Việt, đóng gói sẵn MapLibre offline, hợp nhất 1 origin |

---

## Yêu cầu hệ thống

* **Docker Desktop** (Windows/macOS) hoặc Docker Engine + Docker Compose v2 (Linux)
  * Tải Docker Desktop cho Windows: https://www.docker.com/products/docker-desktop/
* **RAM khả dụng:** Tối thiểu 4–6 GB cho Docker (khuyến nghị 8 GB nếu chạy cả 5 container cùng lúc).
* **Ổ cứng trống:** ~2–3 GB cho dữ liệu khu vực Hà Nội + index Photon Việt Nam + Docker images.
* **Internet cho lần cài đặt đầu tiên** (tải dữ liệu OSM, index Photon và Docker images). Sau đó có thể ngắt mạng chạy 100% offline.

---

## Cách chạy nhanh nhất (Python 3.12 — Không cần Docker)

Nếu máy bạn chưa cài Docker Desktop, bạn có thể chạy ngay toàn bộ hệ thống (bản đồ vector offline `.pmtiles` + tìm địa chỉ tiếng Việt SQLite FTS5 + tìm đường A* đa phương tiện) bằng **Python 3.12** tại đúng địa chỉ `http://localhost:8080`:

```powershell
.\scripts\run-local-python.ps1
```

Script sẽ tự động tạo `.venv`, cài thư viện, tải bản đồ vector Hà Nội (`data/tiles/hanoi.pmtiles`), font tiếng Việt, dữ liệu OSM Hà Nội, xây dựng database tìm kiếm/tìm đường và mở server trên **http://localhost:8080** (dùng chung giao diện MapLibre và chuẩn API Photon/OSRM giống hệt bản Docker).

---

## Hướng dẫn cài đặt & chạy bằng Docker Compose (Production)

Mở **PowerShell** tại thư mục `local-map-stack`:

### Bước 1: Chuẩn bị dữ liệu bản đồ Hà Nội
```powershell
.\scripts\prepare-data.ps1
```
*(Trên Linux / macOS / WSL dùng `./scripts/prepare-data.sh`)*

Script sẽ tự động thực hiện 4 việc:
1. Tải `vietnam-latest.osm.pbf` (~250–300 MB) từ Geofabrik vào `data/osm/`.
2. Cắt vùng **Hà Nội** (`bbox: 105.28,20.56,106.03,21.39` — bao gồm cả sân bay Nội Bài) ra `data/osm/hanoi.osm.pbf`.
3. Tạo file vector tiles `data/tiles/hanoi.mbtiles` bằng **Planetiler**.
4. Build đồ thị tìm đường OSRM (`car` và `foot`) vào `data/osrm/car/` và `data/osrm/foot/`.

> **Mở rộng toàn quốc (tùy chọn):** Chạy `.\scripts\prepare-data.ps1 -Region vietnam -MemoryGB 6` và đổi `MAP_NAME=vietnam` trong file `.env`.

### Bước 2: Khởi chạy toàn bộ hệ thống Docker
```powershell
docker compose up -d --build
```

> **Lưu ý lần chạy đầu tiên:** Container `photon` sẽ tự động tải sẵn chỉ mục tìm kiếm địa chỉ Việt Nam vào thư mục `./data/photon` (mất khoảng 2–5 phút tùy tốc độ mạng). Bạn có thể theo dõi tiến độ bằng lệnh:
> ```powershell
> docker compose logs -f photon
> ```
> Khi thấy dòng báo server đang lắng nghe trên port `2322` là đã sẵn sàng.

### Bước 3: Kiểm tra & mở bản đồ
Chạy kiểm tra tự động toàn bộ API:
```powershell
.\scripts\check-health.ps1
```
Sau đó mở trình duyệt tại: **http://localhost:8080**

---

## Chuyển sang chế độ 100% Offline (Air-gapped)

Sau khi đã hoàn tất **Bước 1 & Bước 2** (tức là `./data/photon` đã tải xong index và image `gateway` đã build kèm MapLibre GL JS):

1. Mở file `.env` và đổi:
   ```env
   PHOTON_UPDATE_STRATEGY=DISABLED
   ```
2. Khởi động lại Photon:
   ```powershell
   docker compose up -d photon
   ```
Từ lúc này bạn có thể ngắt hoàn toàn Internet — toàn bộ bản đồ, font chữ, tìm địa chỉ và tìm đường đều chạy 100% trên máy local.

---

## Tài liệu API cục bộ (để tích hợp vào ứng dụng khác)

Bạn có thể gọi API trực tiếp từ Web/Mobile/Backend khác qua Gateway (`http://localhost:8080`):

### 1. Tìm kiếm địa chỉ (Forward Geocoding — Photon)
```http
GET http://localhost:8080/geocode/api?q=Ho+Hoan+Kiem&lat=21.0285&lon=105.8542&limit=5
```

### 2. Tra ngược tọa độ ra địa chỉ (Reverse Geocoding — Photon)
```http
GET http://localhost:8080/geocode/reverse?lon=105.852224&lat=21.028511
```

### 3. Tìm đường Ô tô / Xe máy (OSRM Car)
```http
GET http://localhost:8080/route/car/route/v1/driving/105.852224,21.028511;105.83469,21.03678?overview=full&geometries=geojson&steps=true&alternatives=true
```

### 4. Tìm đường Đi bộ (OSRM Foot)
```http
GET http://localhost:8080/route/foot/route/v1/foot/105.852224,21.028511;105.83469,21.03678?overview=full&geometries=geojson&steps=true
```

### 5. Vector Tiles & Map Style (TileServer GL)
* Danh sách style: `http://localhost:8080/tiles/styles.json`
* Style mặc định: `http://localhost:8080/tiles/styles/basic-preview/style.json`
* Bảng quản trị TileServer GL: `http://localhost:8080/tiles/`

---

## Các lệnh quản trị hay dùng

```powershell
# Xem trạng thái tất cả container
docker compose ps

# Xem log của từng service
docker compose logs -f tileserver
docker compose logs -f photon
docker compose logs -f osrm-car

# Dừng hệ thống (giữ nguyên dữ liệu)
docker compose down

# Dừng và bật lại sau khi sửa cấu hình .env hoặc nginx/default.conf
docker compose up -d --force-recreate
```
