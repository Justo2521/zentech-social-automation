# Zentech Social Engine v2 — 3 Staggered Waves (Windows Task Scheduler)
# Wave 1: 08:30 EAT | Wave 2: 12:30 EAT | Wave 3: 19:30 EAT | Weekly KPI: Sun 20:00 EAT
# Note: Tasks respect social_ops/state/PAUSE automatically.

$WorkDir = "c:\Users\admin\Desktop\Zentech's Files\zentech-seo-automation"
$NodeExe = (Get-Command node).Source
$Settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -WakeToRun -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries

$Tasks = @(
  @{ Name = "Zentech-Social-Wave1-0830"; Time = "08:30"; Args = "scripts/social/run_daily.mjs --wave=wave1 --live" },
  @{ Name = "Zentech-Social-Wave2-1230"; Time = "12:30"; Args = "scripts/social/run_daily.mjs --wave=wave2 --skip-sync --live" },
  @{ Name = "Zentech-Social-Wave3-1930"; Time = "19:30"; Args = "scripts/social/run_daily.mjs --wave=wave3 --skip-sync --live" }
)

foreach ($t in $Tasks) {
  $Action = New-ScheduledTaskAction -Execute $NodeExe -Argument $t.Args -WorkingDirectory $WorkDir
  $Trigger = New-ScheduledTaskTrigger -Daily -At $t.Time
  Register-ScheduledTask -TaskName $t.Name -Action $Action -Trigger $Trigger -Settings $Settings -Force | Out-Null
  # Keep disabled until owner unpauses
  Disable-ScheduledTask -TaskName $t.Name | Out-Null
  Write-Host "Registered (Disabled until unpause): $($t.Name) at $($t.Time) EAT"
}
