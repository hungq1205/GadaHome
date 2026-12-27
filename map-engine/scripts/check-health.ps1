<#
.SYNOPSIS
    Kiểm tra nhanh toàn bộ 4 dịch vụ của Local Map Stack (Tiles, Photon, OSRM Car, OSRM Foot).
.EXAMPLE
    .\scripts\check-health.ps1
#>

[CmdletBinding()]
param(
    [string]$BaseUrl = "http://localhost:8080"
)

$ErrorActionPreference = "Continue"

function Test-Endpoint {
    param(
        [string]$Name,
        [string]$Url,
        [scriptblock]$Inspect
    )
    Write-Host -NoNewline "Checking $Name ... "
    try {
        $resp = Invoke-RestMethod -Uri $Url -TimeoutSec 8
        $detail = & $Inspect $resp
        Write-Host "OK ($detail)" -ForegroundColor Green
        return $true
    } catch {
        Write-Host "FAIL ($($_.Exception.Message))" -ForegroundColor Red
        return $false
    }
}

Write-Host "=== Kiểm tra Local Map Stack tại $BaseUrl ===" -ForegroundColor Cyan

$ok = $true

$ok = (Test-Endpoint -Name "TileServer GL (Styles)" -Url "$BaseUrl/tiles/styles.json" -Inspect {
    param($r)
    $names = ($r | ForEach-Object { $_.id }) -join ", "
    "styles: $names"
}) -and $ok

$ok = (Test-Endpoint -Name "Photon Forward Geocode" -Url "$BaseUrl/geocode/api?q=Ho+Hoan+Kiem&lat=21.0285&lon=105.8542&limit=3" -Inspect {
    param($r)
    $cnt = if ($r.features) { $r.features.Count } else { 0 }
    $first = if ($cnt -gt 0) { $r.features[0].properties.name } else { "none" }
    "$cnt kết quả, đầu tiên: $first"
}) -and $ok

$ok = (Test-Endpoint -Name "Photon Reverse Geocode" -Url "$BaseUrl/geocode/reverse?lon=105.852224&lat=21.028511" -Inspect {
    param($r)
    if ($r.features -and $r.features.Count -gt 0) {
        $p = $r.features[0].properties
        "$($p.name) ($($p.city))"
    } else {
        "không có kết quả"
    }
}) -and $ok

$ok = (Test-Endpoint -Name "OSRM Car (Hoàn Kiếm -> Lăng Bác)" -Url "$BaseUrl/route/car/route/v1/driving/105.852224,21.028511;105.83469,21.03678?overview=false" -Inspect {
    param($r)
    $rt = $r.routes[0]
    $km = [math]::Round($rt.distance / 1000, 2)
    $min = [math]::Round($rt.duration / 60, 1)
    "$km km, ~$min phút"
}) -and $ok

$ok = (Test-Endpoint -Name "OSRM Foot (Hoàn Kiếm -> Lăng Bác)" -Url "$BaseUrl/route/foot/route/v1/foot/105.852224,21.028511;105.83469,21.03678?overview=false" -Inspect {
    param($r)
    $rt = $r.routes[0]
    $km = [math]::Round($rt.distance / 1000, 2)
    $min = [math]::Round($rt.duration / 60, 1)
    "$km km, ~$min phút đi bộ"
}) -and $ok

Write-Host ""
if ($ok) {
    Write-Host "Tất cả dịch vụ đều hoạt động bình thường! Mở trình duyệt tại: $BaseUrl" -ForegroundColor Green
    exit 0
} else {
    Write-Host "Một số dịch vụ chưa sẵn sàng. Nếu mới chạy lần đầu, Photon cần 2-5 phút để tải index Việt Nam." -ForegroundColor Yellow
    Write-Host "Xem log chi tiết: docker compose logs -f" -ForegroundColor Cyan
    exit 1
}
