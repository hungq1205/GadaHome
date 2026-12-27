<#
.SYNOPSIS
    Chuẩn bị toàn bộ dữ liệu bản đồ offline cho Local Map Stack (mặc định: Hà Nội).
.DESCRIPTION
    Script thực hiện tuần tự 4 bước:
      1. Tải dữ liệu OpenStreetMap Việt Nam (vietnam-latest.osm.pbf) từ Geofabrik.
      2. Cắt vùng Hà Nội (bbox 105.28,20.56,106.03,21.39) bằng Osmium trong Docker
         (bỏ qua nếu chọn -Region vietnam).
      3. Tạo file vector tiles (.mbtiles) bằng Planetiler trong Docker.
      4. Build đồ thị tìm đường OSRM (MLD) cho 2 chế độ: Ô tô/Xe máy (car) và Đi bộ (foot).

    Yêu cầu: Đã cài đặt và khởi chạy Docker Desktop.

.EXAMPLE
    .\scripts\prepare-data.ps1
.EXAMPLE
    .\scripts\prepare-data.ps1 -Region vietnam -MemoryGB 6
.EXAMPLE
    .\scripts\prepare-data.ps1 -SkipDownload -SkipTiles
#>

[CmdletBinding()]
param(
    [ValidateSet("hanoi", "vietnam")]
    [string]$Region = "hanoi",

    [int]$MemoryGB = 4,

    [switch]$SkipDownload,
    [switch]$SkipClip,
    [switch]$SkipTiles,
    [switch]$SkipOsrm
)

$ErrorActionPreference = "Stop"

# Khung tọa độ bao trọn Hà Nội (gồm cả Sân bay Nội Bài và các huyện ngoại thành)
$HanoiBbox = "105.28,20.56,106.03,21.39"
$GeofabrikUrl = "https://download.geofabrik.de/asia/vietnam-latest.osm.pbf"

$ProjectRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$DataDir     = Join-Path $ProjectRoot "data"
$OsmDir      = Join-Path $DataDir "osm"
$TilesDir    = Join-Path $DataDir "tiles"
$OsrmCarDir  = Join-Path $DataDir "osrm\car"
$OsrmFootDir = Join-Path $DataDir "osrm\foot"
$PhotonDir   = Join-Path $DataDir "photon"

function Write-Step {
    param([string]$Message)
    Write-Host ""
    Write-Host "============================================================" -ForegroundColor Cyan
    Write-Host "  $Message" -ForegroundColor Cyan
    Write-Host "============================================================" -ForegroundColor Cyan
}

function Invoke-Docker {
    param([string[]]$DockerArgs)
    Write-Host "> docker $($DockerArgs -join ' ')" -ForegroundColor DarkGray
    & docker @DockerArgs
    if ($LASTEXITCODE -ne 0) {
        throw "Lệnh Docker thất bại với mã lỗi $LASTEXITCODE."
    }
}

# 0. Kiểm tra Docker Desktop
Write-Step "Bước 0: Kiểm tra Docker Desktop"
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    Write-Host "LỖI: Chưa tìm thấy lệnh 'docker'." -ForegroundColor Red
    Write-Host "Hãy cài đặt Docker Desktop cho Windows tại: https://www.docker.com/products/docker-desktop/" -ForegroundColor Yellow
    exit 1
}

& docker info *> $null
if ($LASTEXITCODE -ne 0) {
    Write-Host "LỖI: Docker Desktop chưa khởi chạy. Hãy mở Docker Desktop và đợi trạng thái 'Engine running'." -ForegroundColor Red
    exit 1
}
Write-Host "Docker đã sẵn sàng." -ForegroundColor Green

# Tạo thư mục dữ liệu
foreach ($dir in @($OsmDir, $TilesDir, $OsrmCarDir, $OsrmFootDir, $PhotonDir)) {
    New-Item -ItemType Directory -Force -Path $dir | Out-Null
}

$VietnamPbf = Join-Path $OsmDir "vietnam-latest.osm.pbf"
$TargetPbf  = if ($Region -eq "hanoi") { Join-Path $OsmDir "hanoi.osm.pbf" } else { Join-Path $OsmDir "vietnam.osm.pbf" }

# 1. Tải dữ liệu OpenStreetMap Việt Nam
if (-not $SkipDownload) {
    Write-Step "Bước 1/4: Tải dữ liệu OpenStreetMap Việt Nam từ Geofabrik"
    if ((Test-Path $VietnamPbf) -and ((Get-Item $VietnamPbf).Length -gt 50MB)) {
        Write-Host "Đã có sẵn $VietnamPbf — bỏ qua bước tải (xóa file nếu muốn tải bản mới nhất)." -ForegroundColor Yellow
    } else {
        Write-Host "Đang tải từ $GeofabrikUrl (~250-300 MB)..." -ForegroundColor White
        if (Get-Command curl.exe -ErrorAction SilentlyContinue) {
            & curl.exe -L --fail --progress-bar -o $VietnamPbf $GeofabrikUrl
            if ($LASTEXITCODE -ne 0) { throw "Tải file OSM thất bại." }
        } else {
            Invoke-WebRequest -Uri $GeofabrikUrl -OutFile $VietnamPbf
        }
        $sizeMB = [math]::Round((Get-Item $VietnamPbf).Length / 1MB, 1)
        Write-Host "Tải hoàn tất: $VietnamPbf ($sizeMB MB)" -ForegroundColor Green
    }
}

if (-not (Test-Path $VietnamPbf)) {
    throw "Không tìm thấy $VietnamPbf. Hãy chạy lại không có cờ -SkipDownload."
}

# 2. Cắt vùng Hà Nội (hoặc dùng toàn bộ Việt Nam)
if (-not $SkipClip) {
    if ($Region -eq "hanoi") {
        Write-Step "Bước 2/4: Cắt dữ liệu khu vực Hà Nội (bbox: $HanoiBbox)"
        Invoke-Docker @(
            "run", "--rm",
            "--entrypoint", "osmium",
            "-v", "${OsmDir}:/data",
            "stefda/osmium-tool:latest",
            "extract",
            "--bbox=$HanoiBbox",
            "--strategy=complete_ways",
            "-O",
            "-o", "/data/hanoi.osm.pbf",
            "/data/vietnam-latest.osm.pbf"
        )
        $sizeMB = [math]::Round((Get-Item $TargetPbf).Length / 1MB, 1)
        Write-Host "Đã tạo file vùng Hà Nội: $TargetPbf ($sizeMB MB)" -ForegroundColor Green
    } else {
        Write-Step "Bước 2/4: Sử dụng toàn bộ dữ liệu Việt Nam"
        Copy-Item -Force $VietnamPbf $TargetPbf
        Write-Host "Đã sao chép sang $TargetPbf" -ForegroundColor Green
    }
}

if (-not (Test-Path $TargetPbf)) {
    throw "Không tìm thấy file nguồn $TargetPbf."
}

# 3. Build Vector Tiles (.mbtiles) bằng Planetiler
if (-not $SkipTiles) {
    Write-Step "Bước 3/4: Tạo Vector Tiles ($Region.mbtiles) bằng Planetiler"
    $planetilerArgs = @(
        "run", "--rm",
        "-e", "JAVA_TOOL_OPTIONS=-Xmx${MemoryGB}g",
        "-v", "${DataDir}:/data",
        "ghcr.io/onthegomap/planetiler:latest",
        "--download",
        "--osm-path=/data/osm/$Region.osm.pbf",
        "--output=/data/tiles/$Region.mbtiles",
        "--force"
    )
    if ($Region -eq "hanoi") {
        $planetilerArgs += "--bounds=$HanoiBbox"
    }

    Invoke-Docker $planetilerArgs

    $mbtilesPath = Join-Path $TilesDir "$Region.mbtiles"
    $tileSizeMB = [math]::Round((Get-Item $mbtilesPath).Length / 1MB, 1)
    Write-Host "Đã tạo vector tiles: $mbtilesPath ($tileSizeMB MB)" -ForegroundColor Green
}

# 4. Build đồ thị tìm đường OSRM (Car & Foot)
if (-not $SkipOsrm) {
    Write-Step "Bước 4/4: Build đồ thị tìm đường OSRM (Car & Foot — thuật toán MLD)"
    $profiles = @(
        @{ Name = "car";  Lua = "/opt/car.lua";  Dir = $OsrmCarDir  },
        @{ Name = "foot"; Lua = "/opt/foot.lua"; Dir = $OsrmFootDir }
    )

    foreach ($p in $profiles) {
        Write-Host ""
        Write-Host "--> Đang xử lý profile: $($p.Name) ($($p.Lua))" -ForegroundColor Yellow

        $workingPbf = Join-Path $p.Dir "$Region.osm.pbf"
        Copy-Item -Force $TargetPbf $workingPbf

        try {
            Invoke-Docker @(
                "run", "--rm",
                "-v", "$($p.Dir):/data",
                "ghcr.io/project-osrm/osrm-backend:latest",
                "osrm-extract", "-p", $p.Lua, "/data/$Region.osm.pbf"
            )
            Invoke-Docker @(
                "run", "--rm",
                "-v", "$($p.Dir):/data",
                "ghcr.io/project-osrm/osrm-backend:latest",
                "osrm-partition", "/data/$Region.osrm"
            )
            Invoke-Docker @(
                "run", "--rm",
                "-v", "$($p.Dir):/data",
                "ghcr.io/project-osrm/osrm-backend:latest",
                "osrm-customize", "/data/$Region.osrm"
            )
        } finally {
            if (Test-Path $workingPbf) {
                Remove-Item -Force $workingPbf
            }
        }

        Write-Host "Hoàn tất profile OSRM '$($p.Name)'." -ForegroundColor Green
    }
}

Write-Host ""
Write-Host "============================================================" -ForegroundColor Green
Write-Host "  CHUẨN BỊ DỮ LIỆU HOÀN TẤT ($Region)!" -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Green
if ($Region -ne "hanoi") {
    Write-Host "LƯU Ý: Hãy đặt MAP_NAME=$Region trong file .env trước khi khởi chạy." -ForegroundColor Yellow
}
Write-Host "Bước tiếp theo:" -ForegroundColor White
Write-Host "  1. Khởi chạy toàn bộ hệ thống:   docker compose up -d --build" -ForegroundColor Cyan
Write-Host "  2. Theo dõi Photon tải index VN: docker compose logs -f photon" -ForegroundColor Cyan
Write-Host "  3. Mở bản đồ trên trình duyệt:   http://localhost:8080" -ForegroundColor Cyan
Write-Host "  4. Chạy kiểm tra tự động:        .\scripts\check-health.ps1" -ForegroundColor Cyan
