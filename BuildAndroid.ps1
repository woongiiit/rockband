# Local debug APK. No Gradle, external packages or network downloads.
[CmdletBinding()]
param(
    [string]$Sdk = $env:ANDROID_HOME,
    [string]$Jdk = $env:JAVA_HOME,
    [string]$BuildTools = '36.0.0',
    [string]$WebRoot = (Join-Path $PSScriptRoot 'Web'),
    [string]$OutputDirectory = (Join-Path $PSScriptRoot 'Builds'),
    [string]$PatchBaseUrl = $(if ($env:ROCKBAND_PATCH_URL) { $env:ROCKBAND_PATCH_URL } else { 'https://woongiiit.github.io/rockband' }),
    [string]$PatchVersion = ''
)

$ErrorActionPreference = 'Stop'
if (-not $Sdk) { $Sdk = "$env:USERPROFILE\AppData\Local\Android\Sdk" }
if (-not $Jdk) { $Jdk = "$env:ProgramFiles\Android\Android Studio\jbr" }
$platform = "$Sdk\platforms\android-36\android.jar"
$tools = "$Sdk\build-tools\$BuildTools"
$java = "$Jdk\bin\java.exe"
$jar = "$Jdk\bin\jar.exe"
$aapt = "$tools\aapt2.exe"
$signer = "$tools\lib\apksigner.jar"
$android = Join-Path $PSScriptRoot 'Android'
$sources = Get-ChildItem -Path "$android\src\kr\riff\onemore" -Filter '*.java' | Select-Object -ExpandProperty FullName
$key = "$android\.debug\onemore-local.keystore"
$scratch = Join-Path $PSScriptRoot '.build'
$apk = Join-Path $OutputDirectory 'RockBand.apk'
$patchTool = Join-Path $PSScriptRoot 'Tools\build-patch.cjs'

foreach ($file in @($java, $jar, "$Jdk\bin\javac.exe", "$Jdk\bin\keytool.exe",
                    $platform, $aapt, $signer, "$tools\lib\d8.jar", "$tools\zipalign.exe",
                    "$WebRoot\index.html", "$android\AndroidManifest.xml", $patchTool)) {
    if (-not (Test-Path -LiteralPath $file -PathType Leaf)) { throw "Missing file: $file" }
}
if (-not $sources -or $sources.Count -eq 0) { throw "No Java sources found in $android\src\kr\riff\onemore" }

function Invoke-BandBuildTool {
    param([string]$Program)
    & $Program @args
    if ($LASTEXITCODE -ne 0) { throw "$Program exited with $LASTEXITCODE." }
}

$null = New-Item -ItemType Directory -Force -Path $scratch, "$android\.debug", $OutputDirectory
$scratch = (Resolve-Path -LiteralPath $scratch).Path
$work = Join-Path $scratch ([Guid]::NewGuid().ToString('N'))
$null = New-Item -ItemType Directory -Path $work, "$work\classes"
try {
    Invoke-BandBuildTool $aapt compile --dir "$android\res" -o "$work\res.zip"
    Invoke-BandBuildTool $aapt link -o "$work\game.apk" -I $platform --manifest "$android\AndroidManifest.xml" "$work\res.zip"
    Invoke-BandBuildTool "$Jdk\bin\javac.exe" -encoding UTF-8 '-Xlint:-options' --release 8 -cp $platform -d "$work\classes" @sources
    Invoke-BandBuildTool $jar cf "$work\game.jar" -C "$work\classes" .
    Invoke-BandBuildTool $java -cp "$tools\lib\d8.jar" com.android.tools.r8.D8 --min-api 26 --lib $platform --output $work "$work\game.jar"

    # jar preserves Android's forward-slash asset names on Windows.
    Copy-Item -LiteralPath $WebRoot -Destination "$work\assets" -Recurse

    # Embed baseline patch hashes & default HTTPS patch base URL for differential OTA updates.
    $metaArgs = @($patchTool, '--web', $WebRoot, '--meta-only', "$work\assets\patch-meta.json")
    if ($PatchVersion) { $metaArgs += @('--version', $PatchVersion) }
    Invoke-BandBuildTool 'node' @metaArgs

    $cleanUrl = if ($PatchBaseUrl) { $PatchBaseUrl.Trim().TrimEnd('/') } else { '' }
    $configJson = @{ patchBaseUrl = $cleanUrl } | ConvertTo-Json -Compress
    [System.IO.File]::WriteAllText("$work\assets\patch-config.json", $configJson, [System.Text.UTF8Encoding]::new($false))

    Invoke-BandBuildTool $jar uf "$work\game.apk" -C $work classes.dex -C $work assets
    Invoke-BandBuildTool "$tools\zipalign.exe" -f 4 "$work\game.apk" "$work\aligned.apk"

    # Persistent local test identity only. Never use this password for a store build.
    if (-not (Test-Path -LiteralPath $key)) {
        Invoke-BandBuildTool "$Jdk\bin\keytool.exe" -genkeypair -keystore $key -storetype PKCS12 -storepass android -alias debug -dname 'CN=OneMore Local Test' -keyalg RSA -keysize 2048 -validity 3650 -noprompt
    }
    Invoke-BandBuildTool $java -jar $signer sign --ks $key --ks-pass pass:android --ks-key-alias debug --v4-signing-enabled false --out "$work\signed.apk" "$work\aligned.apk"
    Invoke-BandBuildTool $java -jar $signer verify --verbose "$work\signed.apk"
    Invoke-BandBuildTool "$tools\zipalign.exe" -c 4 "$work\signed.apk"
    Copy-Item -LiteralPath "$work\signed.apk" -Destination $apk -Force
    Write-Output "Verified local test APK: $apk"
}
finally {
    $path = (Resolve-Path -LiteralPath $work).Path
    if ((Split-Path -Parent $path) -eq $scratch -and (Split-Path -Leaf $path) -match '^[0-9a-f]{32}$') {
        Remove-Item -LiteralPath $path -Recurse -Force
    }
}
