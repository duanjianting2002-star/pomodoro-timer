$WS = New-Object -ComObject WScript.Shell
$projectDir = "E:\cursor_learn\pomodoro-timer"
$electronExe = Join-Path $projectDir "node_modules\electron\dist\electron.exe"
$iconPath = $electronExe

# Shortcut in project folder
$lnk1 = Join-Path $projectDir "pomodoro.lnk"
$sc1 = $WS.CreateShortcut($lnk1)
$sc1.TargetPath = $electronExe
$sc1.Arguments = "."
$sc1.WorkingDirectory = $projectDir
$sc1.Description = "Pomodoro Timer"
$sc1.IconLocation = $iconPath
$sc1.Save()
Write-Output "Created: $lnk1"

# Shortcut on Desktop
$desktop = [Environment]::GetFolderPath("Desktop")
$lnk2 = Join-Path $desktop "pomodoro.lnk"
$sc2 = $WS.CreateShortcut($lnk2)
$sc2.TargetPath = $electronExe
$sc2.Arguments = "."
$sc2.WorkingDirectory = $projectDir
$sc2.Description = "Pomodoro Timer"
$sc2.IconLocation = $iconPath
$sc2.Save()
Write-Output "Created: $lnk2"

Write-Output "Done!"
