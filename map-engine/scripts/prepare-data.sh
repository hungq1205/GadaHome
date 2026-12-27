#!/usr/bin/env bash
# ==============================================================================
# Chuẩn bị dữ liệu bản đồ offline cho Local Map Stack (Linux / macOS / WSL)
# Cách dùng:
#   ./scripts/prepare-data.sh                # Mặc định: Hà Nội
#   ./scripts/prepare-data.sh vietnam 6      # Toàn bộ Việt Nam, RAM 6GB
# ==============================================================================

set -euo pipefail

REGION="${1:-hanoi}"
MEMORY_GB="${2:-4}"

HANOI_BBOX="105.28,20.56,106.03,21.39"
GEOFABRIK_URL="https://download.geofabrik.de/asia/vietnam-latest.osm.pbf"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
DATA_DIR="${PROJECT_ROOT}/data"
OSM_DIR="${DATA_DIR}/osm"
TILES_DIR="${DATA_DIR}/tiles"
OSRM_CAR_DIR="${DATA_DIR}/osrm/car"
OSRM_FOOT_DIR="${DATA_DIR}/osrm/foot"
PHOTON_DIR="${DATA_DIR}/photon"

if [[ "${REGION}" != "hanoi" && "${REGION}" != "vietnam" ]]; then
  echo "Lỗi: REGION phải là 'hanoi' hoặc 'vietnam'." >&2
  exit 1
fi

echo "==> Kiểm tra Docker..."
if ! command -v docker >/dev/null 2>&1 || ! docker info >/dev/null 2>&1; then
  echo "Lỗi: Docker chưa được cài đặt hoặc chưa chạy." >&2
  exit 1
fi

mkdir -p "${OSM_DIR}" "${TILES_DIR}" "${OSRM_CAR_DIR}" "${OSRM_FOOT_DIR}" "${PHOTON_DIR}"

VIETNAM_PBF="${OSM_DIR}/vietnam-latest.osm.pbf"
TARGET_PBF="${OSM_DIR}/${REGION}.osm.pbf"

echo "==> Bước 1/4: Tải OpenStreetMap Việt Nam từ Geofabrik..."
if [[ ! -s "${VIETNAM_PBF}" ]]; then
  curl -L --fail --progress-bar -o "${VIETNAM_PBF}" "${GEOFABRIK_URL}"
else
  echo "Đã có sẵn ${VIETNAM_PBF}, bỏ qua tải lại."
fi

echo "==> Bước 2/4: Chuẩn bị vùng dữ liệu (${REGION})..."
if [[ "${REGION}" == "hanoi" ]]; then
  docker run --rm \
    --entrypoint osmium \
    -v "${OSM_DIR}:/data" \
    stefda/osmium-tool:latest \
    extract \
    --bbox="${HANOI_BBOX}" \
    --strategy=complete_ways \
    -O -o /data/hanoi.osm.pbf \
    /data/vietnam-latest.osm.pbf
else
  cp -f "${VIETNAM_PBF}" "${TARGET_PBF}"
fi

echo "==> Bước 3/4: Tạo Vector Tiles (${REGION}.mbtiles) bằng Planetiler..."
PLANETILER_EXTRA=()
if [[ "${REGION}" == "hanoi" ]]; then
  PLANETILER_EXTRA+=(--bounds="${HANOI_BBOX}")
fi

docker run --rm \
  -e "JAVA_TOOL_OPTIONS=-Xmx${MEMORY_GB}g" \
  -v "${DATA_DIR}:/data" \
  ghcr.io/onthegomap/planetiler:latest \
  --download \
  --osm-path="/data/osm/${REGION}.osm.pbf" \
  --output="/data/tiles/${REGION}.mbtiles" \
  --force \
  ${PLANETILER_EXTRA[@]+"${PLANETILER_EXTRA[@]}"}

echo "==> Bước 4/4: Build đồ thị tìm đường OSRM (car & foot)..."
for entry in "car:/opt/car.lua:${OSRM_CAR_DIR}" "foot:/opt/foot.lua:${OSRM_FOOT_DIR}"; do
  IFS=":" read -r profile lua_script profile_dir <<< "${entry}"
  echo "--> Đang build OSRM profile: ${profile}"
  cp -f "${TARGET_PBF}" "${profile_dir}/${REGION}.osm.pbf"
  docker run --rm -v "${profile_dir}:/data" ghcr.io/project-osrm/osrm-backend:latest \
    osrm-extract -p "${lua_script}" "/data/${REGION}.osm.pbf"
  docker run --rm -v "${profile_dir}:/data" ghcr.io/project-osrm/osrm-backend:latest \
    osrm-partition "/data/${REGION}.osrm"
  docker run --rm -v "${profile_dir}:/data" ghcr.io/project-osrm/osrm-backend:latest \
    osrm-customize "/data/${REGION}.osrm"
  rm -f "${profile_dir}/${REGION}.osm.pbf"
done

echo ""
echo "HOÀN TẤT CHUẨN BỊ DỮ LIỆU (${REGION})!"
echo "Khởi chạy hệ thống:  docker compose up -d --build"
echo "Mở giao diện web:    http://localhost:8080"
