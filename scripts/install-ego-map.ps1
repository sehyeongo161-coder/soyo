param([switch]$Uninstall)
$ErrorActionPreference = 'Stop'
$key = 'HKCU:\Software\Classes\soyo-naver'
$dir = Join-Path $env:LOCALAPPDATA 'Soyo'
$exe = Join-Path $dir 'MapLauncher.exe'
$command = '"' + $exe + '" "%1"'
if (Test-Path -LiteralPath $key) {
    if ((Get-Item -LiteralPath "$key\shell\open\command").GetValue('') -ne $command) {
        throw 'A different handler is already registered.'
    }
    if ($Uninstall) {
        Remove-Item -LiteralPath $key -Recurse
        Remove-Item -LiteralPath $exe
        return
    }
} elseif ($Uninstall) {
    return
} elseif (Test-Path -LiteralPath $exe) {
    throw 'Launcher path already exists.'
}
if (!(Test-Path -LiteralPath "$env:ProgramFiles\Citro Labs\ego lite\Application\ego.exe")) {
    throw 'ego lite is missing.'
}
New-Item -ItemType Directory -Path $dir -Force | Out-Null
& "$env:windir\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 "/out:$exe" "$PSScriptRoot\MapLauncher.cs"
if ($LASTEXITCODE -ne 0) { throw 'MapLauncher compilation failed.' }
New-Item -Path "$key\shell\open\command" -Force | Out-Null
Set-Item -LiteralPath "$key\shell\open\command" -Value $command
Set-Item -LiteralPath $key -Value 'URL:Soyo NAVER Map (ego lite)'
New-ItemProperty -LiteralPath $key -Name 'URL Protocol' -Value '' -PropertyType String -Force | Out-Null
