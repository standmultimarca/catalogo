[CmdletBinding()]
param(
    [string]$ProjectRoot = "C:\Users\User\Documents\Stand Multimarca\Catalogo",
    [string]$CsvPath     = "C:\Users\User\Documents\Stand Multimarca\Catalogo\precios.csv"
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$jsonPath = Join-Path $ProjectRoot "data\products.json"
if (-not (Test-Path -LiteralPath $CsvPath))  { throw "No se encontró: $CsvPath" }
if (-not (Test-Path -LiteralPath $jsonPath)) { throw "No se encontró: $jsonPath" }

$firstLine = Get-Content -LiteralPath $CsvPath -TotalCount 1 -Encoding UTF8
if ($null -eq $firstLine) { throw "El archivo CSV está vacío." }

$delimiter = if ($firstLine -match "`t") { "`t" }
             elseif ($firstLine -match ';') { ';' }
             else { ',' }

$rawRows = Import-Csv -LiteralPath $CsvPath -Delimiter $delimiter -Encoding UTF8
if (-not $rawRows -or $rawRows.Count -eq 0) { throw "No hay filas de datos en el CSV." }

# Normalizar encabezados (quitar espacios y minúsculas)
$rows = foreach ($r in $rawRows) {
    $obj = [ordered]@{}
    foreach ($prop in $r.PSObject.Properties) {
        $cleanName = $prop.Name.Trim().ToLower()
        $obj[$cleanName] = [string]$prop.Value
    }
    [PSCustomObject]$obj
}

function Norm-Path([string]$p) {
    if ([string]::IsNullOrWhiteSpace($p)) { return "" }
    return ($p.Trim().ToLower() -replace '\\', '/')
}

function Parse-Cop([string]$raw) {
    if ([string]::IsNullOrWhiteSpace($raw)) { return $null }
    $digits = ($raw -replace '[^\d]', '')
    if ([string]::IsNullOrWhiteSpace($digits)) { return $null }
    return [int]$digits
}

$byRoute = @{}
$byFile  = @{}
$byBase  = @{}

foreach ($row in $rows) {
    $price = Parse-Cop $row.precio
    if ($null -eq $price) { continue }

    $route = Norm-Path $row.ruta
    $prod  = Norm-Path $row.producto

    if ($route) { $byRoute[$route] = $price }

    $fileName = if ($prod) { [System.IO.Path]::GetFileName($prod) }
                elseif ($route) { [System.IO.Path]::GetFileName($route) }
                else { "" }

    if ($fileName) {
        $byFile[$fileName] = $price
        $base = [System.IO.Path]::GetFileNameWithoutExtension($fileName)
        if ($base -and -not $byBase.ContainsKey($base)) {
            $byBase[$base] = $price
        }
    }
}

$catalog = Get-Content -LiteralPath $jsonPath -Raw -Encoding UTF8 | ConvertFrom-Json

$updated = 0
$unmatched = New-Object System.Collections.Generic.List[string]

foreach ($p in $catalog.products) {
    $pRoute = Norm-Path ([string]$p.image)
    $pFile  = [System.IO.Path]::GetFileName($pRoute)
    $pBase  = [System.IO.Path]::GetFileNameWithoutExtension($pRoute)

    $matchedPrice = $null
    if ($pRoute -and $byRoute.ContainsKey($pRoute)) {
        $matchedPrice = $byRoute[$pRoute]
    } elseif ($pFile -and $byFile.ContainsKey($pFile)) {
        $matchedPrice = $byFile[$pFile]
    } elseif ($pBase -and $byBase.ContainsKey($pBase)) {
        $matchedPrice = $byBase[$pBase]
    }

    if ($null -ne $matchedPrice) {
        $p.price = $matchedPrice
        $updated++
    } else {
        $unmatched.Add($p.image)
    }
}

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$outJson = $catalog | ConvertTo-Json -Depth 6
[System.IO.File]::WriteAllText($jsonPath, $outJson, $utf8NoBom)

Write-Host "Precios actualizados: $updated de $($catalog.products.Count) productos."
if ($unmatched.Count -gt 0) {
    Write-Host "Sin coincidencia ($($unmatched.Count)):"
    $unmatched | Select-Object -First 20 | ForEach-Object { Write-Host "  - $_" }
}