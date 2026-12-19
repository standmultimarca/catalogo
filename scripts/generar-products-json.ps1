[CmdletBinding()]
param(
    [string]$ProjectRoot = "C:\Users\User\Documents\Stand Multimarca\Catalogo",
    [string]$WhatsappNumber = "573007120384"
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$productsRoot = Join-Path $ProjectRoot "assets\products"
$dataDir      = Join-Path $ProjectRoot "data"
$outputPath   = Join-Path $dataDir "products.json"

if (-not (Test-Path -LiteralPath $productsRoot)) {
    throw "No existe la carpeta de imágenes: $productsRoot"
}

if (-not (Test-Path -LiteralPath $dataDir)) {
    New-Item -ItemType Directory -Force -Path $dataDir | Out-Null
}

# Cargar precios/ediciones previas si ya existe products.json
$existingByImage = @{}
$existingById    = @{}

if (Test-Path -LiteralPath $outputPath) {
    $prev = Get-Content -LiteralPath $outputPath -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($prev.products) {
        foreach ($p in $prev.products) {
            if ($p.image) { $existingByImage[$p.image.ToLower()] = $p }
            if ($p.id)    { $existingById[$p.id] = $p }
        }
    }
}

$brandNames = @{
    "accesorios"         = "Accesorios"
    "ani-k"              = "Ani-K"
    "anyeluz"            = "Anyeluz"
    "biosophia"          = "Biosophia"
    "bloomshell"         = "Bloomshell"
    "brujeria"           = "Brujería"
    "click-hair"         = "Click Hair"
    "complementos"       = "Complementos"
    "electricos"         = "Eléctricos"
    "fruto-salvaje"      = "Fruto Salvaje"
    "girly"              = "Girly"
    "jelly"              = "Jelly"
    "kaba"               = "Kaba"
    "la-magia-de-avrill" = "La Magia de Avrill"
    "la-receta"          = "La Receta"
    "lamour"             = "Lamour"
    "lluvia-de-estrellas" = "Lluvia de Estrellas"
    "magia-natural"      = "Magia Natural"
    "mariana-zapata"     = "Mariana Zapata"
    "mawie"              = "Mawie"
    "miis-cosmetics"     = "Miis Cosmetics"
    "milagros"           = "Milagros"
    "montoc"             = "Montoc"
    "natural-sant"       = "Natural Sant"
    "ole"                = "Olé"
    "piel-de-oro"        = "Piel de Oro"
    "pocion"             = "La Poción"
    "prosa"              = "Prosa"
    "pyt"                = "PYT"
    "rayitos"            = "Rayitos"
    "ritual-botanico"    = "Ritual Botánico"
    "rocio-de-oro"       = "Rocío de Oro"
    "ruby-rose"          = "Ruby Rose"
    "schwarzkopf"        = "Schwarzkopf"
    "trendy"             = "Trendy"
    "vive-beuty"         = "Vive Beuty"
    "zamia"              = "Zamia"
}

$brandCategories = @{
    "accesorios"         = "accesorios"
    "complementos"       = "skin-care"
    "electricos"         = "accesorios"
    "ani-k"              = "maquillaje"
    "bloomshell"         = "maquillaje"
    "girly"              = "maquillaje"
    "jelly"              = "maquillaje"
    "lamour"             = "maquillaje"
    "prosa"              = "maquillaje"
    "zamia"              = "maquillaje"
    "montoc"             = "skin-care"
    "trendy"             = "skin-care"
    "lluvia-de-estrellas" = "corporal"
    "piel-de-oro"        = "corporal"
    "vive-beuty"         = "corporal"
    "miis-cosmetics"     = "facial"
    "ruby-rose"          = "facial"
}

function Format-TitleFromSlug([string]$text) {
    $clean = ($text -replace '[-_]+', ' ').Trim()
    if ([string]::IsNullOrWhiteSpace($clean)) { return "Producto" }
    return (Get-Culture).TextInfo.ToTitleCase($clean.ToLower())
}

$extensions = @(".jpg", ".jpeg", ".png", ".webp")
$files = Get-ChildItem -LiteralPath $productsRoot -Recurse -File |
    Where-Object { $extensions -contains $_.Extension.ToLower() } |
    Sort-Object FullName

$brandsMap = @{}
$products  = New-Object System.Collections.Generic.List[object]
$counters  = @{}

foreach ($file in $files) {
    $relFromProducts = $file.FullName.Substring($productsRoot.Length).TrimStart('\', '/') -replace '\\', '/'
    $parts = $relFromProducts.Split('/')

    $brandId = if ($parts.Length -gt 1) { $parts[0].ToLower() } else { "general" }
    $baseName = [System.IO.Path]::GetFileNameWithoutExtension($file.Name)
    $relImage = "assets/products/" + $relFromProducts

    if (-not $counters.ContainsKey($brandId)) { $counters[$brandId] = 0 }
    $counters[$brandId]++
    $prefix = ($brandId -replace '[^a-z0-9]', '').ToUpper()
    if ($prefix.Length -gt 3) { $prefix = $prefix.Substring(0, 3) }
    if ([string]::IsNullOrWhiteSpace($prefix)) { $prefix = "PRD" }
    $id = "{0}-{1:D3}" -f $prefix, $counters[$brandId]

    if (-not $brandsMap.ContainsKey($brandId)) {
        $label = if ($brandNames.ContainsKey($brandId)) { $brandNames[$brandId] } else { Format-TitleFromSlug $brandId }
        $brandsMap[$brandId] = [PSCustomObject]@{
            id   = $brandId
            name = $label
        }
    }

    $prevItem = $null
    if ($existingByImage.ContainsKey($relImage.ToLower())) {
        $prevItem = $existingByImage[$relImage.ToLower()]
    } elseif ($existingById.ContainsKey($id)) {
        $prevItem = $existingById[$id]
    }

    $brandLabel = $brandsMap[$brandId].name
    $defaultCategory = if ($brandCategories.ContainsKey($brandId)) { $brandCategories[$brandId] } else { "capilar" }
    $defaultName = "{0} {1}" -f (Format-TitleFromSlug $baseName), $brandLabel

    $products.Add([PSCustomObject]@{
        id         = if ($prevItem -and $prevItem.id) { $prevItem.id } else { $id }
        name       = if ($prevItem -and $prevItem.name -and $prevItem.name -notmatch '^Producto ') { $prevItem.name } else { $defaultName.Trim() }
        brandId    = $brandId
        categoryId = if ($prevItem -and $prevItem.categoryId) { $prevItem.categoryId } else { $defaultCategory }
        size       = if ($prevItem -and $null -ne $prevItem.size) { $prevItem.size } else { "" }
        price      = if ($prevItem -and $null -ne $prevItem.price) { [int]$prevItem.price } else { 0 }
        badge      = if ($prevItem -and $null -ne $prevItem.badge) { $prevItem.badge } else { "" }
        inStock    = if ($prevItem -and $null -ne $prevItem.inStock) { [bool]$prevItem.inStock } else { $true }
        image      = $relImage
    })
}

$catalog = [PSCustomObject]@{
    store = [PSCustomObject]@{
        name           = "Stand Multimarca"
        handle         = "@standmultimarca"
        sourceCatalogUrl = "https://tienda.treinta.co/standmultimarca"
        whatsappNumber = $WhatsappNumber
        email          = "standmultimarca@gmail.com"
        address        = "Cr 74 #109-17, Medellín, Colombia"
        currency       = "COP"
        loyaltyProgram = "Club Puntos Multimarca"
        promoRule      = [PSCustomObject]@{
            enabled     = $true
            minItems    = 4
            badgeText   = "Promo 4+ productos"
            description = "Por compras desde 4 productos elige obsequio: cosmetiquera, termo o llavero."
        }
        shippingNote   = "Envíos a todo el país, pago seguro y cambios y devoluciones."
        priceGuarantee = "Precios oficiales garantizados."
    }
    brands = @(
        $brandsMap.Values | Sort-Object name
    )
    categories = @(
        [PSCustomObject]@{ id = "capilar";    name = "Capilar" }
        [PSCustomObject]@{ id = "corporal";   name = "Corporal" }
        [PSCustomObject]@{ id = "facial";     name = "Facial" }
        [PSCustomObject]@{ id = "maquillaje"; name = "Maquillaje" }
        [PSCustomObject]@{ id = "skin-care";  name = "Skin Care" }
        [PSCustomObject]@{ id = "accesorios"; name = "Accesorios y Eléctricos" }
    )
    products = $products.ToArray()
}

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$json = $catalog | ConvertTo-Json -Depth 6
[System.IO.File]::WriteAllText($outputPath, $json, $utf8NoBom)

Write-Host "Generado $outputPath con $($products.Count) productos y $($brandsMap.Count) marcas."