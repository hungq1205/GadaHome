# Installs the Gada worker on Windows and starts it, in PowerShell:
#   $env:GADA_CODE='<code>'; irm __COORDINATOR__/install.ps1 | iex
# It puts files in %USERPROFILE%\.gada-worker and adds a task that starts when you sign in.
# To update a joined machine, run it again without a code.
& {
  $ErrorActionPreference = 'Stop'
  $dir = Join-Path $env:USERPROFILE '.gada-worker'
  if (-not $env:GADA_CODE -and -not (Test-Path (Join-Path $dir 'config.json'))) { throw 'Set the code from the Machines page first: $env:GADA_CODE=''...''' }
  $node = (Get-Command node -ErrorAction SilentlyContinue).Source
  if (-not $node -or [version](& $node -p 'process.versions.node') -lt [version]'22.18.0') { throw 'Node 22.18 or newer is needed. Install Node 24 from https://nodejs.org and run this again.' }
  $app = Join-Path $dir 'app'
  New-Item -ItemType Directory -Force $app | Out-Null
  foreach ($f in '__FILES__'.Split(' ')) { Invoke-WebRequest -UseBasicParsing "__COORDINATOR__/files/$f" -OutFile (Join-Path $app $f) }
  if ($env:GADA_CODE) {
    & $node (Join-Path $app 'cli.ts') join '__COORDINATOR__' $env:GADA_CODE --dir $dir
    if ($LASTEXITCODE -ne 0) { throw 'It did not join' }
    Remove-Item Env:GADA_CODE
  }

  Stop-ScheduledTask -TaskName 'Gada worker' -ErrorAction SilentlyContinue
  $run = "& '$node' '$(Join-Path $app 'cli.ts')' run --dir '$dir' *>> '$(Join-Path $dir 'worker.log')'"
  $action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument "-NoProfile -WindowStyle Hidden -Command `"$run`""
  $trigger = New-ScheduledTaskTrigger -AtLogOn -User "$env:USERDOMAIN\$env:USERNAME"
  # no time limit: Windows would otherwise end it after three days
  $settings = New-ScheduledTaskSettingsSet -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable
  Register-ScheduledTask -TaskName 'Gada worker' -Action $action -Trigger $trigger -Settings $settings -Force | Out-Null
  Start-ScheduledTask -TaskName 'Gada worker'
  Write-Host "The worker is running. Its log: $(Join-Path $dir 'worker.log')"
}
