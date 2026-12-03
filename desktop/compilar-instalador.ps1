$ErrorActionPreference = 'Stop'

$raizVales = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$directorioLocalVales = if ($env:VALES_LOCAL_DIR) {
    [System.IO.Path]::GetFullPath($env:VALES_LOCAL_DIR, $raizVales)
} else {
    Join-Path $raizVales '.local'
}
$salidaVales = Join-Path $directorioLocalVales 'instaladores'
$cacheVales = Join-Path $directorioLocalVales 'compilacion-windows'
$publicacionVales = Join-Path $cacheVales 'publicacion'
$empaquetadoVales = Join-Path $cacheVales 'msi'

New-Item -ItemType Directory -Path $salidaVales, $cacheVales -Force | Out-Null
$env:DOTNET_CLI_HOME = Join-Path $cacheVales 'dotnet'
$env:NUGET_PACKAGES = Join-Path $cacheVales 'nuget'
$env:DOTNET_CLI_TELEMETRY_OPTOUT = '1'
$env:DOTNET_GENERATE_ASPNET_CERTIFICATE = 'false'

$proyectoVales = Join-Path $PSScriptRoot 'Vales.Windows/Vales.Windows.csproj'
$versionVales = ([xml](Get-Content -Raw -LiteralPath $proyectoVales)).Project.PropertyGroup.Version
dotnet publish $proyectoVales -c Release -r win-x64 --self-contained true -o $publicacionVales -p:DebugType=None
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$paqueteVales = Join-Path $PSScriptRoot 'Instalador/Vales.Instalador.wixproj'
dotnet build $paqueteVales -c Release -o $empaquetadoVales "-p:ValesPublicacion=$publicacionVales" "-p:ValesVersion=$versionVales"
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$nombreMsiVales = 'Vales-Windows-x64.msi'
$msiVales = Join-Path $salidaVales $nombreMsiVales
$copiaVales = "$msiVales.tmp"
Copy-Item -LiteralPath (Join-Path $empaquetadoVales $nombreMsiVales) -Destination $copiaVales -Force
[System.IO.File]::Move($copiaVales, $msiVales, $true)
$archivoVersionVales = Join-Path $salidaVales 'Vales-Windows-x64.version'
Set-Content -LiteralPath "$archivoVersionVales.tmp" -Value $versionVales -Encoding ascii
[System.IO.File]::Move("$archivoVersionVales.tmp", $archivoVersionVales, $true)
Get-Item -LiteralPath $msiVales | Select-Object FullName, Length
