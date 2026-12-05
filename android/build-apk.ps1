[CmdletBinding()]
param(
    [ValidatePattern('^[A-Za-z0-9][A-Za-z0-9._-]*\.apk$')]
    [string]$OutputName = 'Sudoku-Android-1.8.apk',
    [string]$SdkRoot = (Join-Path $env:LOCALAPPDATA 'Android\Sdk'),
    [string]$JavaHome = (Join-Path $HOME '.jdks\corretto-17.0.18'),
    [string]$SigningKey = (Join-Path $env:LOCALAPPDATA 'SudokuTestSigning\debug.p12')
)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

function Invoke-Tool {
    param([string]$File, [string[]]$Arguments)
    & $File @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$(Split-Path -Leaf $File) exited with code $LASTEXITCODE." }
}

$project = Split-Path -Parent $PSScriptRoot
$build = Join-Path $PSScriptRoot 'build'
$destination = Join-Path $build $OutputName
if (Test-Path -LiteralPath $destination) { throw "APK already exists: $destination. Choose another -OutputName." }
foreach ($directory in @($PSScriptRoot, $build)) {
    if ((Test-Path -LiteralPath $directory) -and ((Get-Item -LiteralPath $directory -Force).Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        throw "Refusing to build through a linked directory: $directory"
    }
}

$tools = Join-Path $SdkRoot 'build-tools\36.0.0'
$androidJar = Join-Path $SdkRoot 'platforms\android-35\android.jar'
$aapt = Join-Path $tools 'aapt2.exe'
$d8 = Join-Path $tools 'd8.bat'
$aligner = Join-Path $tools 'zipalign.exe'
$signer = Join-Path $tools 'apksigner.bat'
$javac = Join-Path $JavaHome 'bin\javac.exe'
$manifest = Join-Path $PSScriptRoot 'AndroidManifest.xml'
$java = Join-Path $PSScriptRoot 'src\MainActivity.java'
$res = Join-Path $PSScriptRoot 'res'
$assets = @('index.html','style.css','app.js','game.js','stats.js')
foreach ($path in @($androidJar,$aapt,$d8,$aligner,$signer,$javac,$manifest,$java,$SigningKey) + @($assets | ForEach-Object {Join-Path $project $_})) {
    if (!(Test-Path -LiteralPath $path -PathType Leaf)) { throw "Required file not found: $path" }
}

$work = Join-Path $build ('work-' + [Guid]::NewGuid().ToString('N'))
$classes = Join-Path $work 'classes'
$dex = Join-Path $work 'dex'
New-Item -ItemType Directory -Force -Path $build | Out-Null
New-Item -ItemType Directory -Path $work,$classes,$dex | Out-Null
$compiled = Join-Path $work 'resources.zip'
$raw = Join-Path $work 'raw.apk'
$aligned = Join-Path $work 'aligned.apk'
$signed = Join-Path $work 'signed.apk'
$oldJavaHome = $env:JAVA_HOME
$env:JAVA_HOME = $JavaHome
try {
    Invoke-Tool $aapt @('compile','--dir',$res,'-o',$compiled)
    Invoke-Tool $aapt @('link','-o',$raw,'-I',$androidJar,'--manifest',$manifest,$compiled)
    Invoke-Tool $javac @('--release','8','-classpath',$androidJar,'-d',$classes,$java)
    $classFiles = @(Get-ChildItem -LiteralPath $classes -File -Recurse -Filter '*.class' | Select-Object -ExpandProperty FullName)
    if (!$classFiles.Count) { throw 'Java compilation produced no classes.' }
    Invoke-Tool $d8 (@('--release','--min-api','26','--lib',$androidJar,'--output',$dex) + $classFiles)

    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $zip = [IO.Compression.ZipFile]::Open($raw,[IO.Compression.ZipArchiveMode]::Update)
    try {
        $dexFiles = @(Get-ChildItem -LiteralPath $dex -File -Filter 'classes*.dex')
        if (!$dexFiles.Count) { throw 'D8 produced no classes.dex.' }
        foreach ($file in $dexFiles) {
            [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,$file.FullName,$file.Name)
        }
        foreach ($asset in $assets) {
            [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,(Join-Path $project $asset),"assets/sudoku/$asset")
        }
    } finally { $zip.Dispose() }

    Invoke-Tool $aligner @('-P','16','4',$raw,$aligned)
    Invoke-Tool $signer @('sign','--ks',$SigningKey,'--ks-type','PKCS12','--ks-key-alias','sudoku-debug','--ks-pass','pass:android','--key-pass','pass:android','--out',$signed,$aligned)
    Invoke-Tool $aligner @('-c','-P','16','4',$signed)
    Invoke-Tool $signer @('verify','--verbose',$signed)
    $badging = @(Invoke-Tool $aapt @('dump','badging',$signed))
    if (!($badging -match "^package: name='fi\.elissei\.sudoku' versionCode='9' versionName='1\.8'")) {
        throw 'APK does not contain the expected Sudoku package and version.'
    }

    $zip = [IO.Compression.ZipFile]::OpenRead($signed)
    try {
        $expectedEntries = @($assets | ForEach-Object { "assets/sudoku/$_" })
        $actualEntries = @($zip.Entries | Where-Object { $_.FullName -match '^assets[\\/]sudoku[\\/]' } | ForEach-Object { $_.FullName })
        if ($actualEntries.Count -ne $expectedEntries.Count -or (Compare-Object -ReferenceObject $expectedEntries -DifferenceObject $actualEntries -CaseSensitive)) {
            throw 'Unexpected APK web asset names.'
        }
        foreach ($asset in $assets) {
            $entry = $zip.GetEntry("assets/sudoku/$asset")
            $stream = $entry.Open()
            try { $actual = (Get-FileHash -InputStream $stream -Algorithm SHA256).Hash }
            finally { $stream.Dispose() }
            $expected = (Get-FileHash -LiteralPath (Join-Path $project $asset) -Algorithm SHA256).Hash
            if ($actual -ne $expected) { throw "Packaged asset does not match the source file: $asset" }
        }
        if ($null -eq $zip.GetEntry('classes.dex')) { throw 'Missing classes.dex in the signed APK.' }
    } finally { $zip.Dispose() }

    [IO.File]::Copy($signed,$destination,$false)
    Write-Output "APK: $destination"
    Get-FileHash -LiteralPath $destination -Algorithm SHA256
} finally { $env:JAVA_HOME = $oldJavaHome }
