# Runs on GitHub's Windows machine after signing (tools/sign_files.py adds it): installs HighkeepSetup.exe silently on a
# clean Windows and writes down what happened. Never stops the signing.
$out = Join-Path (Get-Location) 'unsigned\install-test.txt'
"windows: $((Get-CimInstance Win32_OperatingSystem).Caption)" | Out-File $out -Encoding utf8
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
$keys = New-Object -ComObject WScript.Shell
function Shot($name) {
  try { $r = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $b = New-Object System.Drawing.Bitmap $r.Width, $r.Height
    [System.Drawing.Graphics]::FromImage($b).CopyFromScreen(0, 0, 0, 0, $b.Size); $b.Save((Join-Path (Get-Location) "unsigned\$name.png")) } catch { "no picture $name`: $_" | Out-File $out -Append -Encoding utf8 } }
function Windows { (Get-Process | Where-Object MainWindowTitle | ForEach-Object { "$($_.Name): $($_.MainWindowTitle)" }) -join ' | ' }
# 1. like a person: open it, Install, wait, Finish (which opens Highkeep)
$g = Start-Process unsigned\HighkeepSetup.exe -ArgumentList "/LOG=$PWD\gui.log" -PassThru
Start-Sleep 8; "windows after start: $(Windows)" | Out-File $out -Append -Encoding utf8; Shot 'shot1'
$null = $keys.AppActivate('Highkeep Setup'); Start-Sleep 1; $keys.SendKeys('{ENTER}'); Start-Sleep 6; Shot 'shot2'
for ($i = 0; $i -lt 60 -and -not ((Get-Content gui.log -ErrorAction SilentlyContinue) -match 'exit code'); $i++) { Start-Sleep 2 }
Start-Sleep 8; Shot 'shot3'
$null = $keys.AppActivate('Highkeep Setup'); Start-Sleep 1; $keys.SendKeys('{ENTER}'); $closed = $g.WaitForExit(30000); Start-Sleep 20; Shot 'shot4'
"by hand: closed $closed, exit code: $($g.ExitCode), windows: $(Windows)" | Out-File $out -Append -Encoding utf8
"by hand: installed $(Test-Path 'C:\Program Files\Highkeep\Highkeep.exe'), running $((Get-Process Highkeep -ErrorAction SilentlyContinue | Measure-Object).Count), setup folder left $(Test-Path 'C:\Program Files\Highkeep Setup')" | Out-File $out -Append -Encoding utf8
Get-Content gui.log -ErrorAction SilentlyContinue | Select-String 'exit code|error|fail|Exception' | Select-Object -First 12 | Out-File $out -Append -Encoding utf8
# 2. silently over it, like winget does
$p = Start-Process unsigned\HighkeepSetup.exe -ArgumentList '/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART', "/LOG=$PWD\silent.log" -PassThru
$done = $p.WaitForExit(240000)
"setup finished: $done, exit code: $($p.ExitCode)" | Out-File $out -Append -Encoding utf8
Get-Content silent.log -ErrorAction SilentlyContinue | Select-String 'exit code|error|fail|Exception' | Select-Object -First 12 | Out-File $out -Append -Encoding utf8
"--- session: $((Get-Process -Id $PID).SessionId), signed-in: $((query user 2>&1) -join ' | ')" | Out-File $out -Append -Encoding utf8
function Busy($when) {
  "[$((Get-Date).ToString('HH:mm:ss'))] $when" | Out-File $out -Append -Encoding utf8
  Get-Process | Sort-Object CPU -Descending | Select-Object -First 6 | ForEach-Object { "    $($_.Name) $($_.Id): $([int]$_.CPU) s, $([int]($_.WorkingSet64 / 1MB)) MB" | Out-File $out -Append -Encoding utf8 } }
Busy 'after setup'
Start-Sleep 45
Busy '45 s later'
$dir = 'C:\Program Files\Highkeep'
"installed: $(Test-Path "$dir\Highkeep.exe"), version: $(Get-Content "$dir\_internal\version.txt" -ErrorAction SilentlyContinue)" | Out-File $out -Append -Encoding utf8
$bad = @(); $n = 0
Get-ChildItem $dir -Recurse -File -ErrorAction SilentlyContinue | Where-Object { $_.Extension -in '.exe', '.dll', '.pyd' } | ForEach-Object {
  $n++; $s = Get-AuthenticodeSignature $_.FullName; if ($s.Status -ne 'Valid') { $bad += "$($_.Name) $($s.Status)" } }
"program files: $n, not validly signed: $($bad.Count) $($bad -join ', ')" | Out-File $out -Append -Encoding utf8
Busy 'signatures checked'
"running: $((Get-Process Highkeep -ErrorAction SilentlyContinue | Measure-Object).Count)" | Out-File $out -Append -Encoding utf8
"uninstall entry: $((Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*' -ErrorAction SilentlyContinue | Where-Object DisplayName -like 'Highkeep*').DisplayVersion)" | Out-File $out -Append -Encoding utf8
"tasks: $((Get-ScheduledTask -ErrorAction SilentlyContinue | Where-Object TaskName -like '*ighkeep*').TaskName -join ', ')" | Out-File $out -Append -Encoding utf8
"setup folder left: $(Test-Path 'C:\Program Files\Highkeep Setup')" | Out-File $out -Append -Encoding utf8
Busy 'tasks listed'
Get-ScheduledTask -ErrorAction SilentlyContinue | Where-Object TaskName -like '*ighkeep*' | ForEach-Object {
  $i = $_ | Get-ScheduledTaskInfo
  "task $($_.TaskName): state $($_.State), last run $($i.LastRunTime), result $($i.LastTaskResult), user $($_.Principal.UserId) $($_.Principal.GroupId) $($_.Principal.LogonType)" | Out-File $out -Append -Encoding utf8 }
# (a folder that isn't there would make PowerShell search all of Program Files for its name)
Get-ChildItem 'C:\Program Files\Highkeep\_internal\logs' -Recurse -File -Include *.log -ErrorAction SilentlyContinue | ForEach-Object {
  "--- $($_.Name)" | Out-File $out -Append -Encoding utf8; Get-Content $_.FullName -Tail 25 | Out-File $out -Append -Encoding utf8 }
if (Test-Path 'C:\Program Files\Highkeep Setup') { Get-ChildItem 'C:\Program Files\Highkeep Setup' -Recurse -ErrorAction SilentlyContinue | Select-Object -First 15 | ForEach-Object { "left: $($_.FullName)" | Out-File $out -Append -Encoding utf8 } }
Get-ChildItem 'C:\ProgramData\Highkeep' -Recurse -File -ErrorAction SilentlyContinue | Where-Object Name -like '*log*' | Select-Object -First 5 | ForEach-Object {
  "--- $($_.FullName)" | Out-File $out -Append -Encoding utf8; Get-Content $_.FullName -Tail 25 | ForEach-Object { $_.Substring(0, [Math]::Min(300, $_.Length)) } | Out-File $out -Append -Encoding utf8 }
Busy 'end'
exit 0
