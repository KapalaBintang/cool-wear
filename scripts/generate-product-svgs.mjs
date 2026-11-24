import fs from 'fs'
import path from 'path'

const publicDir = 'd:\\porto\\jpsco\\public\\images\\products'
if (!fs.existsSync(publicDir)) {
  fs.mkdirSync(publicDir, { recursive: true })
}

// 1. setelan-futsal-pro-dry (Emerald Green Futsal Jersey + Shorts)
const setelanFutsalProDrySvg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 750" width="100%" height="100%">
  <defs>
    <radialGradient id="bgG" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="100%" stop-color="#E8ECE9"/>
    </radialGradient>
    <filter id="shadow" x="-10%" y="-10%" width="120%" height="130%">
      <feDropShadow dx="0" dy="16" stdDeviation="16" flood-color="#0F2415" flood-opacity="0.14"/>
    </filter>
    <pattern id="hexGrid" width="24" height="41.56" patternUnits="userSpaceOnUse">
      <path d="M12 0 L24 6.93 L24 20.78 L12 27.71 L0 20.78 L0 6.93 Z" fill="none" stroke="#004D25" stroke-width="0.75" stroke-opacity="0.25"/>
      <path d="M12 27.71 L24 34.64 L24 41.56 L0 41.56 L0 34.64 Z" fill="none" stroke="#004D25" stroke-width="0.75" stroke-opacity="0.25"/>
    </pattern>
  </defs>

  <!-- Studio Background -->
  <rect width="600" height="750" fill="url(#bgG)"/>

  <!-- SHORTS (Positioned lower) -->
  <g filter="url(#shadow)" transform="translate(0, 360)">
    <!-- Shorts Body -->
    <path d="M 180 50 L 420 50 L 445 220 L 320 220 L 300 130 L 280 220 L 155 220 Z" fill="#0A3319"/>
    <!-- Waistband -->
    <rect x="180" y="45" width="240" height="20" rx="3" fill="#062210"/>
    <!-- Drawstring -->
    <path d="M 292 65 C 290 85 285 95 280 110" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" fill="none"/>
    <path d="M 308 65 C 310 85 315 95 320 110" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" fill="none"/>
    <!-- Side Stripes -->
    <path d="M 180 50 L 155 220 L 170 220 L 192 50 Z" fill="#10B981" opacity="0.8"/>
    <path d="M 420 50 L 445 220 L 430 220 L 408 50 Z" fill="#10B981" opacity="0.8"/>
    <!-- JPSCO logo on left leg -->
    <text x="200" y="195" font-family="system-ui, sans-serif" font-size="12" font-weight="900" fill="#FFFFFF" letter-spacing="2">JPSCO</text>
  </g>

  <!-- JERSEY (Positioned Upper) -->
  <g filter="url(#shadow)">
    <!-- Base Jersey Silhouette with Sleeves -->
    <path d="M 220 70 
             C 260 90 340 90 380 70 
             L 490 120 
             L 445 225 
             L 395 190 
             L 395 410 
             C 395 415 390 420 385 420 
             L 215 420 
             C 210 420 205 415 205 410 
             L 205 190 
             L 155 225 
             L 110 120 Z" 
          fill="#059669"/>

    <!-- Subtle Hexagon Pattern on Torso -->
    <path d="M 205 150 L 395 150 L 395 420 L 205 420 Z" fill="url(#hexGrid)"/>

    <!-- Dark Green Raglan Sleeves & Side Accents -->
    <path d="M 220 70 L 110 120 L 155 225 L 205 190 L 235 140 Z" fill="#047857"/>
    <path d="M 380 70 L 490 120 L 445 225 L 395 190 L 365 140 Z" fill="#047857"/>

    <!-- Sleeve Cuffs -->
    <polygon points="110,120 120,105 165,210 155,225" fill="#022C22"/>
    <polygon points="490,120 480,105 435,210 445,225" fill="#022C22"/>

    <!-- Ergonomic Side Ventilation Panels -->
    <path d="M 205 210 L 225 215 L 220 420 L 205 420 Z" fill="#064E3B"/>
    <path d="M 395 210 L 375 215 L 380 420 L 395 420 Z" fill="#064E3B"/>

    <!-- V-Neck Collar -->
    <path d="M 220 70 C 260 85 275 125 300 135 C 325 125 340 85 380 70 C 350 82 250 82 220 70 Z" fill="#022C22"/>
    <path d="M 285 110 L 300 135 L 315 110 Z" fill="#10B981"/>

    <!-- Inner Collar Brand Tape -->
    <path d="M 245 74 C 275 82 325 82 355 74 C 340 68 260 68 245 74 Z" fill="#064E3B"/>

    <!-- Right Chest: JPSCO Performance Badge -->
    <text x="240" y="180" font-family="system-ui, -apple-system, sans-serif" font-size="14" font-weight="900" fill="#FFFFFF" letter-spacing="2.5">JPSCO</text>

    <!-- Left Chest: Shield Crest -->
    <g transform="translate(340, 160)">
      <path d="M 0 0 L 28 0 C 28 18 14 30 14 34 C 14 30 0 18 0 0 Z" fill="#022C22" stroke="#10B981" stroke-width="2"/>
      <circle cx="14" cy="14" r="8" fill="#10B981"/>
      <path d="M 10 14 L 14 8 L 18 14 L 14 20 Z" fill="#FFFFFF"/>
    </g>

    <!-- Center Sponsor / Tech mark: PRO DRY -->
    <g transform="translate(300, 260)">
      <text text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="22" font-weight="900" fill="#FFFFFF" letter-spacing="6">PRO DRY</text>
      <text y="16" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="8" font-weight="700" fill="#A7F3D0" letter-spacing="3">FUTSAL APPAREL</text>
    </g>

    <!-- Hem Tag (Authentic Garment) -->
    <rect x="215" y="398" width="22" height="14" rx="1.5" fill="#022C22" stroke="#10B981" stroke-width="0.8"/>
    <text x="226" y="408" text-anchor="middle" font-family="monospace" font-size="5" font-weight="bold" fill="#34D399">OFFICIAL</text>
  </g>
</svg>
`

// 2. jersey-away-senja-junior (Vibrant Sunset Orange Soccer Jersey)
const jerseyAwaySenjaJuniorSvg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 750" width="100%" height="100%">
  <defs>
    <radialGradient id="bgSenja" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#FFFDF9"/>
      <stop offset="100%" stop-color="#ECE7E1"/>
    </radialGradient>
    <linearGradient id="sunsetGrad" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#EA580C"/>
      <stop offset="50%" stop-color="#F97316"/>
      <stop offset="100%" stop-color="#FB923C"/>
    </linearGradient>
    <filter id="shadow" x="-10%" y="-10%" width="120%" height="130%">
      <feDropShadow dx="0" dy="16" stdDeviation="16" flood-color="#2A1608" flood-opacity="0.14"/>
    </filter>
  </defs>

  <rect width="600" height="750" fill="url(#bgSenja)"/>

  <g filter="url(#shadow)" transform="translate(0, 60)">
    <!-- Base Silhouette -->
    <path d="M 220 70 
             C 260 92 340 92 380 70 
             L 500 125 
             L 455 240 
             L 400 200 
             L 400 490 
             C 400 496 395 500 390 500 
             L 210 500 
             C 205 500 200 496 200 490 
             L 200 200 
             L 145 240 
             L 100 125 Z" 
          fill="url(#sunsetGrad)"/>

    <!-- Chevron Geometric Texture Pattern -->
    <g opacity="0.18">
      <path d="M 200 240 L 300 290 L 400 240 L 400 270 L 300 320 L 200 270 Z" fill="#7C2D12"/>
      <path d="M 200 300 L 300 350 L 400 300 L 400 330 L 300 380 L 200 330 Z" fill="#7C2D12"/>
      <path d="M 200 360 L 300 410 L 400 360 L 400 390 L 300 440 L 200 390 Z" fill="#7C2D12"/>
    </g>

    <!-- Navy Blue Collar & Shoulder Trim -->
    <path d="M 220 70 C 260 92 340 92 380 70 C 355 86 245 86 220 70 Z" fill="#0F172A"/>
    <!-- Modern Split Crewneck -->
    <circle cx="300" cy="88" r="4" fill="#F97316"/>

    <!-- Navy Sleeve Cuffs with Gold Accent -->
    <polygon points="100,125 110,110 155,225 145,240" fill="#0F172A"/>
    <polygon points="145,240 148,235 152,238 149,243" fill="#FBBF24"/>
    <polygon points="500,125 490,110 445,225 455,240" fill="#0F172A"/>
    <polygon points="455,240 452,235 448,238 451,243" fill="#FBBF24"/>

    <!-- Navy Side Panels -->
    <path d="M 200 220 L 220 230 L 215 500 L 200 500 Z" fill="#0F172A"/>
    <path d="M 400 220 L 380 230 L 385 500 L 400 500 Z" fill="#0F172A"/>

    <!-- Crest (Left Chest) -->
    <g transform="translate(340, 175)">
      <circle cx="15" cy="15" r="16" fill="#0F172A" stroke="#FBBF24" stroke-width="1.5"/>
      <path d="M 15 5 L 24 22 L 6 22 Z" fill="#EA580C"/>
      <circle cx="15" cy="16" r="3" fill="#FBBF24"/>
    </g>

    <!-- Logo (Right Chest) -->
    <text x="240" y="195" font-family="system-ui, sans-serif" font-size="14" font-weight="900" fill="#0F172A" letter-spacing="2.5">JPSCO</text>

    <!-- Center Graphic: SENJA -->
    <g transform="translate(300, 310)">
      <text text-anchor="middle" font-family="system-ui, sans-serif" font-size="24" font-weight="900" fill="#0F172A" letter-spacing="8">SENJA</text>
      <text y="16" text-anchor="middle" font-family="system-ui, sans-serif" font-size="9" font-weight="700" fill="#FFFFFF" letter-spacing="3">JUNIOR AWAY KIT</text>
    </g>
  </g>
</svg>
`

// 3. kit-kiper-tembok-muda (Neon Green Goalkeeper Jersey)
const kitKiperTembokMudaSvg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 750" width="100%" height="100%">
  <defs>
    <radialGradient id="bgKiper" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="100%" stop-color="#E5ECE5"/>
    </radialGradient>
    <filter id="shadow" x="-10%" y="-10%" width="120%" height="130%">
      <feDropShadow dx="0" dy="16" stdDeviation="16" flood-color="#000000" flood-opacity="0.16"/>
    </filter>
  </defs>

  <rect width="600" height="750" fill="url(#bgKiper)"/>

  <g filter="url(#shadow)" transform="translate(0, 50)">
    <!-- Main Long Sleeve Goalkeeper Jersey -->
    <path d="M 220 70 
             C 260 90 340 90 380 70 
             L 530 150 
             L 485 340 
             L 435 320 
             L 400 220 
             L 400 510 
             C 400 515 395 520 390 520 
             L 210 520 
             C 205 520 200 515 200 510 
             L 200 220 
             L 165 320 
             L 115 340 
             L 70 150 Z" 
          fill="#84CC16"/>

    <!-- Geometric Black & Lime Digital Camo on Upper Body -->
    <g fill="#14532D" opacity="0.85">
      <polygon points="200,120 240,100 260,140 220,160"/>
      <polygon points="360,100 400,120 380,160 340,140"/>
      <polygon points="280,130 320,130 310,165 290,165"/>
    </g>

    <!-- Ergonomic Padded Elbows (Honeycomb protective grid) -->
    <g stroke="#1A2E05" stroke-width="1.5" fill="#4D7C0F" opacity="0.9">
      <circle cx="140" cy="240" r="16"/>
      <circle cx="460" cy="240" r="16"/>
      <!-- Grid lines on elbows -->
      <line x1="124" y1="240" x2="156" y2="240"/>
      <line x1="140" y1="224" x2="140" y2="256"/>
      <line x1="444" y1="240" x2="476" y2="240"/>
      <line x1="460" y1="224" x2="460" y2="256"/>
    </g>

    <!-- Black Ribbed Collar -->
    <path d="M 220 70 C 260 92 340 92 380 70 C 350 82 250 82 220 70 Z" fill="#18181B"/>
    <!-- Wrist Cuffs -->
    <polygon points="115,340 120,325 150,335 145,350" fill="#18181B"/>
    <polygon points="485,340 480,325 450,335 455,350" fill="#18181B"/>

    <!-- Left Chest: Goalkeeper Wall Crest -->
    <g transform="translate(340, 185)">
      <rect x="0" y="0" width="30" height="34" rx="4" fill="#18181B" stroke="#CCFBF1" stroke-width="1.5"/>
      <!-- Brick / Wall pattern -->
      <line x1="0" y1="11" x2="30" y2="11" stroke="#84CC16" stroke-width="1.5"/>
      <line x1="0" y1="22" x2="30" y2="22" stroke="#84CC16" stroke-width="1.5"/>
      <line x1="15" y1="0" x2="15" y2="11" stroke="#84CC16" stroke-width="1.5"/>
      <line x1="8" y1="11" x2="8" y2="22" stroke="#84CC16" stroke-width="1.5"/>
      <line x1="22" y1="11" x2="22" y2="22" stroke="#84CC16" stroke-width="1.5"/>
    </g>

    <!-- Right Chest: Brandmark -->
    <text x="235" y="205" font-family="system-ui, sans-serif" font-size="14" font-weight="900" fill="#18181B" letter-spacing="2">JPSCO</text>

    <!-- Center Sponsor / Name: TEMBOK MUDA -->
    <g transform="translate(300, 330)">
      <text text-anchor="middle" font-family="system-ui, sans-serif" font-size="22" font-weight="900" fill="#18181B" letter-spacing="5">TEMBOK MUDA</text>
      <text y="16" text-anchor="middle" font-family="system-ui, sans-serif" font-size="9" font-weight="700" fill="#14532D" letter-spacing="3">GK PRO ARMOR</text>
    </g>
  </g>
</svg>
`

// 4. jersey-futsal-garis-kota (Striped Urban Futsal Jersey)
const jerseyFutsalGarisKotaSvg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 750" width="100%" height="100%">
  <defs>
    <radialGradient id="bgGaris" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="100%" stop-color="#E2E8F0"/>
    </radialGradient>
    <filter id="shadow" x="-10%" y="-10%" width="120%" height="130%">
      <feDropShadow dx="0" dy="16" stdDeviation="16" flood-color="#022C22" flood-opacity="0.14"/>
    </filter>
  </defs>

  <rect width="600" height="750" fill="url(#bgGaris)"/>

  <g filter="url(#shadow)" transform="translate(0, 60)">
    <!-- Base Dark Forest Green Jersey -->
    <path d="M 220 70 
             C 260 90 340 90 380 70 
             L 500 125 
             L 455 240 
             L 400 200 
             L 400 490 
             C 400 496 395 500 390 500 
             L 210 500 
             C 205 500 200 496 200 490 
             L 200 200 
             L 145 240 
             L 100 125 Z" 
          fill="#064E3B"/>

    <!-- Vertical Mint Stripes (Garis Kota) -->
    <g fill="#10B981" opacity="0.85">
      <rect x="230" y="140" width="14" height="360"/>
      <rect x="260" y="140" width="14" height="360"/>
      <rect x="290" y="140" width="20" height="360" fill="#34D399"/>
      <rect x="326" y="140" width="14" height="360"/>
      <rect x="356" y="140" width="14" height="360"/>
    </g>

    <!-- Black Collar & Trim -->
    <path d="M 220 70 C 260 90 340 90 380 70 C 350 82 250 82 220 70 Z" fill="#022C22"/>
    <polygon points="100,125 110,110 155,225 145,240" fill="#022C22"/>
    <polygon points="500,125 490,110 445,225 455,240" fill="#022C22"/>

    <!-- Left Chest Crest -->
    <circle cx="355" cy="180" r="15" fill="#022C22" stroke="#34D399" stroke-width="1.5"/>
    <text x="355" y="184" text-anchor="middle" font-family="system-ui, sans-serif" font-size="10" font-weight="900" fill="#FFFFFF">GK</text>

    <!-- Right Chest Logo -->
    <text x="240" y="185" font-family="system-ui, sans-serif" font-size="14" font-weight="900" fill="#FFFFFF" letter-spacing="2">JPSCO</text>

    <!-- Center Typography -->
    <g transform="translate(300, 310)">
      <rect x="-85" y="-18" width="170" height="34" fill="#022C22" rx="4"/>
      <text y="5" text-anchor="middle" font-family="system-ui, sans-serif" font-size="18" font-weight="900" fill="#FFFFFF" letter-spacing="4">GARIS KOTA</text>
    </g>
  </g>
</svg>
`

// 5. training-top-junior-01 (Warm Beige / Cream Athletic Training Pullover)
const trainingTopJunior01Svg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 750" width="100%" height="100%">
  <defs>
    <radialGradient id="bgTop" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="100%" stop-color="#E5E4E0"/>
    </radialGradient>
    <filter id="shadow" x="-10%" y="-10%" width="120%" height="130%">
      <feDropShadow dx="0" dy="16" stdDeviation="16" flood-color="#2D281E" flood-opacity="0.14"/>
    </filter>
  </defs>

  <rect width="600" height="750" fill="url(#bgTop)"/>

  <g filter="url(#shadow)" transform="translate(0, 50)">
    <!-- Base Silhouette (Quarter Zip Training Top) -->
    <path d="M 230 65 
             L 370 65 
             L 520 145 
             L 475 330 
             L 430 310 
             L 400 215 
             L 400 500 
             C 400 506 395 510 390 510 
             L 210 510 
             C 205 510 200 506 200 500 
             L 200 215 
             L 170 310 
             L 125 330 
             L 80 145 Z" 
          fill="#E7E5E4"/>

    <!-- Black Contrast Sleeves -->
    <path d="M 230 65 L 80 145 L 125 330 L 170 310 L 200 215 L 225 140 Z" fill="#292524"/>
    <path d="M 370 65 L 520 145 L 475 330 L 430 310 L 400 215 L 375 140 Z" fill="#292524"/>

    <!-- High Mock Neck Collar -->
    <path d="M 235 45 L 365 45 L 360 85 L 240 85 Z" fill="#1C1917"/>
    <!-- Quarter Zip Line -->
    <line x1="300" y1="50" x2="300" y2="180" stroke="#78716C" stroke-width="3" stroke-linecap="round"/>
    <rect x="296" y="100" width="8" height="14" rx="2" fill="#D6D3D1"/>

    <!-- Chest Logo & Details -->
    <text x="240" y="210" font-family="system-ui, sans-serif" font-size="13" font-weight="900" fill="#1C1917" letter-spacing="2">JPSCO</text>
    <circle cx="360" cy="205" r="12" fill="#1C1917"/>
    <text x="360" y="209" text-anchor="middle" font-family="system-ui, sans-serif" font-size="9" font-weight="bold" fill="#E7E5E4">01</text>

    <!-- Subtle Training Graphic -->
    <g transform="translate(300, 330)">
      <text text-anchor="middle" font-family="system-ui, sans-serif" font-size="18" font-weight="800" fill="#44403C" letter-spacing="5">TRAINING TOP</text>
      <text y="18" text-anchor="middle" font-family="system-ui, sans-serif" font-size="10" font-weight="600" fill="#78716C" letter-spacing="3">SERIES 01 // DRY-FIT</text>
    </g>
  </g>
</svg>
`

// 6. jersey-home-klub-rantau (Classic Maroon Red Jersey with Gold Accents)
const jerseyHomeKlubRantauSvg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 750" width="100%" height="100%">
  <defs>
    <radialGradient id="bgRantau" cx="50%" cy="50%" r="50%">
      <stop offset="0%" fill="#FFFFFF"/>
      <stop offset="100%" fill="#ECE8E8"/>
    </radialGradient>
    <filter id="shadow" x="-10%" y="-10%" width="120%" height="130%">
      <feDropShadow dx="0" dy="16" stdDeviation="16" flood-color="#3B0710" flood-opacity="0.16"/>
    </filter>
  </defs>

  <rect width="600" height="750" fill="url(#bgRantau)"/>

  <g filter="url(#shadow)" transform="translate(0, 60)">
    <!-- Base Maroon Body -->
    <path d="M 220 70 
             C 260 90 340 90 380 70 
             L 500 125 
             L 455 240 
             L 400 200 
             L 400 490 
             C 400 496 395 500 390 500 
             L 210 500 
             C 205 500 200 496 200 490 
             L 200 200 
             L 145 240 
             L 100 125 Z" 
          fill="#831843"/>

    <!-- Subtle Jacquard Stripes -->
    <g fill="#9D174D" opacity="0.35">
      <rect x="230" y="100" width="20" height="400"/>
      <rect x="270" y="100" width="20" height="400"/>
      <rect x="310" y="100" width="20" height="400"/>
      <rect x="350" y="100" width="20" height="400"/>
    </g>

    <!-- Vintage Ribbed Collar with Gold & White Stripes -->
    <path d="M 220 70 C 260 92 340 92 380 70 C 350 82 250 82 220 70 Z" fill="#FBBF24"/>
    <path d="M 226 73 C 260 90 340 90 374 73 Z" fill="#FFFFFF"/>

    <!-- Gold Sleeve Cuffs -->
    <polygon points="100,125 110,110 155,225 145,240" fill="#FBBF24"/>
    <polygon points="500,125 490,110 445,225 455,240" fill="#FBBF24"/>

    <!-- Left Chest: Embroidered Gold Crest -->
    <g transform="translate(340, 170)">
      <path d="M 0 0 L 30 0 C 30 20 15 32 15 36 C 15 32 0 20 0 0 Z" fill="#500724" stroke="#FBBF24" stroke-width="2"/>
      <polygon points="15,6 18,14 26,14 20,19 22,27 15,22 8,27 10,19 4,14 12,14" fill="#FBBF24"/>
    </g>

    <!-- Right Chest Logo -->
    <text x="240" y="195" font-family="system-ui, sans-serif" font-size="14" font-weight="900" fill="#FBBF24" letter-spacing="2">JPSCO</text>

    <!-- Center Typography -->
    <g transform="translate(300, 310)">
      <text text-anchor="middle" font-family="system-ui, sans-serif" font-size="24" font-weight="900" fill="#FFFFFF" letter-spacing="6">KLUB RANTAU</text>
      <text y="18" text-anchor="middle" font-family="system-ui, sans-serif" font-size="10" font-weight="700" fill="#FDE047" letter-spacing="4">EDISI KANDANG</text>
    </g>
  </g>
</svg>
`

// 7. celana-futsal-gerak-bebas (Athletic Black Futsal Shorts)
const celanaFutsalGerakBebasSvg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 750" width="100%" height="100%">
  <defs>
    <radialGradient id="bgBebas" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="100%" stop-color="#E5E7EB"/>
    </radialGradient>
    <filter id="shadow" x="-10%" y="-10%" width="120%" height="130%">
      <feDropShadow dx="0" dy="16" stdDeviation="16" flood-color="#000000" flood-opacity="0.15"/>
    </filter>
  </defs>

  <rect width="600" height="750" fill="url(#bgBebas)"/>

  <g filter="url(#shadow)" transform="translate(0, 160)">
    <!-- Main Shorts Body -->
    <path d="M 140 30 L 460 30 L 490 320 L 330 320 L 300 180 L 270 320 L 110 320 Z" fill="#18181B"/>

    <!-- Elastic Waistband with Stitch details -->
    <rect x="140" y="20" width="320" height="35" rx="4" fill="#09090B"/>
    <line x1="140" y1="32" x2="460" y2="32" stroke="#27272A" stroke-width="1.5" stroke-dasharray="4 4"/>
    <line x1="140" y1="44" x2="460" y2="44" stroke="#27272A" stroke-width="1.5" stroke-dasharray="4 4"/>

    <!-- White Braided Drawstring -->
    <path d="M 290 55 C 285 85 275 110 265 130" stroke="#FFFFFF" stroke-width="3.5" stroke-linecap="round" fill="none"/>
    <path d="M 310 55 C 315 85 325 110 335 130" stroke="#FFFFFF" stroke-width="3.5" stroke-linecap="round" fill="none"/>

    <!-- White Side Piping / Accents -->
    <path d="M 140 30 L 110 320 L 122 320 L 150 30 Z" fill="#FFFFFF" opacity="0.9"/>
    <path d="M 460 30 L 490 320 L 478 320 L 450 30 Z" fill="#FFFFFF" opacity="0.9"/>

    <!-- Left Leg: JPSCO Performance Logo -->
    <text x="160" y="280" font-family="system-ui, sans-serif" font-size="16" font-weight="900" fill="#FFFFFF" letter-spacing="3">JPSCO</text>
    <text x="160" y="296" font-family="system-ui, sans-serif" font-size="8" font-weight="bold" fill="#71717A" letter-spacing="2">GERAK BEBAS</text>
  </g>
</svg>
`

// 8. kit-home-bintang-timur (Golden-Yellow Soccer Kit with Royal Blue Shorts)
const kitHomeBintangTimurSvg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 750" width="100%" height="100%">
  <defs>
    <radialGradient id="bgTimur" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="100%" stop-color="#E8ECF0"/>
    </radialGradient>
    <filter id="shadow" x="-10%" y="-10%" width="120%" height="130%">
      <feDropShadow dx="0" dy="16" stdDeviation="16" flood-color="#1E3A8A" flood-opacity="0.14"/>
    </filter>
  </defs>

  <rect width="600" height="750" fill="url(#bgTimur)"/>

  <!-- SHORTS (Royal Blue) -->
  <g filter="url(#shadow)" transform="translate(0, 360)">
    <path d="M 180 50 L 420 50 L 445 220 L 320 220 L 300 130 L 280 220 L 155 220 Z" fill="#1E40AF"/>
    <rect x="180" y="45" width="240" height="20" rx="3" fill="#1E3A8A"/>
    <!-- Yellow Side Accent on Shorts -->
    <path d="M 180 50 L 155 220 L 170 220 L 192 50 Z" fill="#FBBF24"/>
    <path d="M 420 50 L 445 220 L 430 220 L 408 50 Z" fill="#FBBF24"/>
    <text x="200" y="195" font-family="system-ui, sans-serif" font-size="12" font-weight="900" fill="#FFFFFF" letter-spacing="2">JPSCO</text>
  </g>

  <!-- JERSEY (Golden Yellow) -->
  <g filter="url(#shadow)">
    <!-- Jersey Body -->
    <path d="M 220 70 
             C 260 90 340 90 380 70 
             L 490 120 
             L 445 225 
             L 395 190 
             L 395 410 
             C 395 415 390 420 385 420 
             L 215 420 
             C 210 420 205 415 205 410 
             L 205 190 
             L 155 225 
             L 110 120 Z" 
          fill="#F59E0B"/>

    <!-- Royal Blue Sleeves & Side Trim -->
    <path d="M 220 70 L 110 120 L 155 225 L 205 190 L 235 140 Z" fill="#1E40AF"/>
    <path d="M 380 70 L 490 120 L 445 225 L 395 190 L 365 140 Z" fill="#1E40AF"/>
    <polygon points="110,120 120,105 165,210 155,225" fill="#FCD34D"/>
    <polygon points="490,120 480,105 435,210 445,225" fill="#FCD34D"/>

    <!-- Collar -->
    <path d="M 220 70 C 260 92 340 92 380 70 C 350 82 250 82 220 70 Z" fill="#1E3A8A"/>

    <!-- Left Chest Crest (Bintang Timur Star) -->
    <g transform="translate(340, 165)">
      <polygon points="16,2 21,11 31,12 23,19 25,29 16,24 7,29 9,19 1,12 11,11" fill="#1E40AF" stroke="#FFFFFF" stroke-width="1.5"/>
    </g>

    <!-- Right Chest Logo -->
    <text x="240" y="185" font-family="system-ui, sans-serif" font-size="14" font-weight="900" fill="#1E3A8A" letter-spacing="2">JPSCO</text>

    <!-- Center Typography -->
    <g transform="translate(300, 275)">
      <text text-anchor="middle" font-family="system-ui, sans-serif" font-size="22" font-weight="900" fill="#1E3A8A" letter-spacing="5">BINTANG TIMUR</text>
      <text y="16" text-anchor="middle" font-family="system-ui, sans-serif" font-size="8" font-weight="700" fill="#78350F" letter-spacing="3">EDISI UTAMA</text>
    </g>
  </g>
</svg>
`

// 9. jersey-latihan-skuad-12 (Minimalist White Training Jersey with Bold Number 12)
const jerseyLatihanSkuad12Svg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 750" width="100%" height="100%">
  <defs>
    <radialGradient id="bgSkuad" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="100%" stop-color="#E2E8F0"/>
    </radialGradient>
    <filter id="shadow" x="-10%" y="-10%" width="120%" height="130%">
      <feDropShadow dx="0" dy="16" stdDeviation="16" flood-color="#0F172A" flood-opacity="0.12"/>
    </filter>
  </defs>

  <rect width="600" height="750" fill="url(#bgSkuad)"/>

  <g filter="url(#shadow)" transform="translate(0, 60)">
    <!-- Base Crisp White Jersey Body -->
    <path d="M 220 70 
             C 260 90 340 90 380 70 
             L 500 125 
             L 455 240 
             L 400 200 
             L 400 490 
             C 400 496 395 500 390 500 
             L 210 500 
             C 205 500 200 496 200 490 
             L 200 200 
             L 145 240 
             L 100 125 Z" 
          fill="#F8FAFC"/>

    <!-- Black Collar & Sleeve Cuffs -->
    <path d="M 220 70 C 260 90 340 90 380 70 C 350 82 250 82 220 70 Z" fill="#0F172A"/>
    <polygon points="100,125 110,110 155,225 145,240" fill="#0F172A"/>
    <polygon points="500,125 490,110 445,225 455,240" fill="#0F172A"/>

    <!-- Sleek Side Stripe Accent -->
    <path d="M 200 220 L 210 230 L 208 490 L 200 490 Z" fill="#0F172A"/>
    <path d="M 400 220 L 390 230 L 392 490 L 400 490 Z" fill="#0F172A"/>

    <!-- Right Chest Brand -->
    <text x="240" y="175" font-family="system-ui, sans-serif" font-size="14" font-weight="900" fill="#0F172A" letter-spacing="2">JPSCO</text>

    <!-- Left Chest Shield with Star -->
    <g transform="translate(345, 155)">
      <circle cx="14" cy="14" r="14" fill="#0F172A"/>
      <text x="14" y="19" text-anchor="middle" font-family="system-ui, sans-serif" font-size="14" font-weight="bold" fill="#FFFFFF">★</text>
    </g>

    <!-- Iconic Bold Number 12 Centered on Chest -->
    <g transform="translate(300, 305)">
      <text text-anchor="middle" font-family="system-ui, sans-serif" font-size="96" font-weight="900" fill="#0F172A" letter-spacing="-2">12</text>
      <text y="55" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12" font-weight="800" fill="#64748B" letter-spacing="6">SKUAD LATIHAN</text>
    </g>
  </g>
</svg>
`

const files = [
  { name: 'setelan-futsal-pro-dry.svg', content: setelanFutsalProDrySvg },
  { name: 'jersey-away-senja-junior.svg', content: jerseyAwaySenjaJuniorSvg },
  { name: 'kit-kiper-tembok-muda.svg', content: kitKiperTembokMudaSvg },
  { name: 'jersey-futsal-garis-kota.svg', content: jerseyFutsalGarisKotaSvg },
  { name: 'training-top-junior-01.svg', content: trainingTopJunior01Svg },
  { name: 'jersey-home-klub-rantau.svg', content: jerseyHomeKlubRantauSvg },
  { name: 'celana-futsal-gerak-bebas.svg', content: celanaFutsalGerakBebasSvg },
  { name: 'kit-home-bintang-timur.svg', content: kitHomeBintangTimurSvg },
  { name: 'jersey-latihan-skuad-12.svg', content: jerseyLatihanSkuad12Svg },
]

for (const f of files) {
  const filePath = path.join(publicDir, f.name)
  fs.writeFileSync(filePath, f.content.trim())
  console.log('Saved SVG:', f.name)
}
