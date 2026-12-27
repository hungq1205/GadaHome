<#
.SYNOPSIS
    Chạy Local Map Stack bằng Python 3.12 trực tiếp trên http://localhost:8080 (không cần Docker).
.EXAMPLE
    .\scripts\run-local-python.ps1
#>

[CmdletBinding()]
param(
    [int]$Port = 8080,
    [string]$HostAddr = "127.0.0.1"
)

$ErrorActionPreference = "Stop"
$ProjectRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$VenvPython  = Join-Path $ProjectRoot ".venv\Scripts\python.exe"
$ServerDir   = Join-Path $ProjectRoot "python_server"

if (-not (Test-Path $VenvPython)) {
    Write-Host "Đang tạo môi trường ảo Python (.venv) và cài thư viện..." -ForegroundColor Cyan
    & python -m venv (Join-Path $ProjectRoot ".venv")
    & (Join-Path $ProjectRoot ".venv\Scripts\pip.exe") install -r (Join-Path $ServerDir "requirements.txt")
}

$RequiredFiles = @(
    (Join-Path $ProjectRoot "web\vendor\maplibre-gl.js"),
    (Join-Path $ProjectRoot "data\tiles\hanoi.pmtiles"),
    (Join-Path $ProjectRoot "data\osm\vietnam-latest.osm.pbf")
)
if ($RequiredFiles | Where-Object { -not (Test-Path $_) }) {
    Write-Host "Đang tải tài nguyên bản đồ Hà Nội..." -ForegroundColor Cyan
    & $VenvPython (Join-Path $ServerDir "download_assets.py")
    if ($LASTEXITCODE -ne 0) { throw "Tải tài nguyên thất bại." }
}

$BuiltFiles = @(
    (Join-Path $ProjectRoot "data\geocoder\hanoi_geocoder.db"),
    (Join-Path $ProjectRoot "data\routing\hanoi_graph.pkl")
)
if ($BuiltFiles | Where-Object { -not (Test-Path $_) }) {
    Write-Host "Đang xây dựng dữ liệu tìm địa chỉ & tìm đường Hà Nội..." -ForegroundColor Cyan
    & $VenvPython (Join-Path $ServerDir "build_hanoi_data.py")
    if ($LASTEXITCODE -ne 0) { throw "Xây dựng dữ liệu thất bại." }
}

Write-Host "Khởi chạy Local Map Server tại http://${HostAddr}:${Port} (Ctrl+C để dừng)..." -ForegroundColor Green
& $VenvPython -m uvicorn server:app --app-dir $ServerDir --host $HostAddr --port $Port
