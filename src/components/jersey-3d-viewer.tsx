'use client'

import React, { useEffect, useRef, useState, useTransition } from 'react'
import * as THREE from 'three'
import {
  RotateCcw,
  Sparkles,
  Maximize2,
  ShieldCheck,
  Zap,
  Layers,
  ArrowRight,
} from 'lucide-react'
import type { Product } from '@/modules/catalog/domain/types'
import { formatRupiah } from '@/shared/lib/money'

export interface JerseyTheme {
  id: string
  name: string
  subname: string
  productSlug: string
  primaryColor: string
  accentColor: string
  /** Path relative to /public for the real product photo */
  imagePath: string
  tagline: string
  badgeEmoji: string
}

const SUPABASE_IMG_BASE = `${process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://cgeyyrqpdfrlvkouuwzp.supabase.co'}/storage/v1/object/public/product-images`

export const JERSEY_THEMES: JerseyTheme[] = [
  {
    id: 'heavyweight-white',
    name: 'Kaus Heavyweight Putih',
    subname: 'Boxy 240 GSM Edition',
    productSlug: 'kaus-oversize-heavy-putih',
    primaryColor: '#F5F3EE',
    accentColor: '#C6F24A',
    imagePath: `${SUPABASE_IMG_BASE}/coolwear-kaus-oversize-heavy-putih.jpg`,
    tagline: 'Katun combed 20s 240 gsm dengan kerah rib tebal 2,5 cm.',
    badgeEmoji: '⚪',
  },
  {
    id: 'statement-black',
    name: 'Kaus Boxy Statement',
    subname: 'Charcoal Black Series',
    productSlug: 'kaus-boxy-statement-hitam',
    primaryColor: '#111318',
    accentColor: '#C6F24A',
    imagePath: `${SUPABASE_IMG_BASE}/coolwear-kaus-boxy-statement-hitam.jpg`,
    tagline: 'Kaus hitam pekat dengan sablon plastisol minimalis di dada.',
    badgeEmoji: '⚫',
  },
  {
    id: 'bomber-terracotta',
    name: 'Jaket Bomber Taktis',
    subname: 'Terracotta Windproof',
    productSlug: 'jaket-bomber-taktis-terracotta',
    primaryColor: '#B4654A',
    accentColor: '#C6F24A',
    imagePath: `${SUPABASE_IMG_BASE}/coolwear-jaket-bomber-taktis-terracotta.jpg`,
    tagline: 'Jaket bomber nilon taslan tahan angin dengan ritsleting logam.',
    badgeEmoji: '🟠',
  },
  {
    id: 'field-cargo-olive',
    name: 'Jaket Field Cargo',
    subname: 'Olive Ripstop Utility',
    productSlug: 'jaket-field-cargo-olive',
    primaryColor: '#556B2F',
    accentColor: '#C6F24A',
    imagePath: `${SUPABASE_IMG_BASE}/coolwear-jaket-field-cargo-olive.jpg`,
    tagline: 'Jaket lapangan empat saku kargo dari katun twill ripstop 310 gsm.',
    badgeEmoji: '🟢',
  },
]

function createBackPlateTexture(theme: JerseyTheme, index: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 640
  const ctx = canvas.getContext('2d')!

  // Dark slate/primary athletic backing
  ctx.fillStyle = theme.primaryColor === '#F8FAFC' ? '#0F172A' : theme.primaryColor
  ctx.fillRect(0, 0, 512, 640)

  // Subtle vertical mesh stripes
  ctx.strokeStyle = theme.accentColor
  ctx.lineWidth = 2
  ctx.globalAlpha = 0.14
  for (let x = 24; x < 512; x += 32) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, 640)
    ctx.stroke()
  }
  ctx.globalAlpha = 1

  // Brand name & drop edition number
  ctx.fillStyle = '#FFFFFF'
  ctx.font = '800 34px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('COOLWEAR DROP', 256, 175)

  const numbers = ['01', '02', '03', '04']
  ctx.fillStyle = theme.accentColor
  ctx.font = '900 185px sans-serif'
  ctx.fillText(numbers[index % numbers.length], 256, 390)

  ctx.fillStyle = 'rgba(255,255,255,0.65)'
  ctx.font = '700 16px sans-serif'
  ctx.fillText('HEAVYWEIGHT STREETWEAR · LIMITED EDITION', 256, 540)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

// ─────────────────────────────────────────────────────────
// Procedural fallback texture for themes without a real photo
// ─────────────────────────────────────────────────────────
function createFallbackTexture(theme: JerseyTheme): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 640
  const ctx = canvas.getContext('2d')!

  ctx.fillStyle = theme.primaryColor
  ctx.fillRect(0, 0, 512, 640)

  // Simple stripe pattern
  ctx.strokeStyle = theme.accentColor
  ctx.lineWidth = 2
  ctx.globalAlpha = 0.3
  for (let y = 0; y < 640; y += 24) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(512, y)
    ctx.stroke()
  }
  ctx.globalAlpha = 1

  // Brand label
  ctx.fillStyle = '#FFFFFF'
  ctx.font = '900 56px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('COOLWEAR', 256, 300)

  const tex = new THREE.CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

// ─────────────────────────────────────────────────────────
// Cloth Mesh — real photo mapped on curved PlaneGeometry + flutter + back plate
// ─────────────────────────────────────────────────────────
interface ClothMeshResult {
  group: THREE.Group
  updateCloth: (time: number) => void
  dispose: () => void
}

function createClothMesh(
  frontTexture: THREE.Texture,
  backTexture: THREE.Texture
): ClothMeshResult {
  const W_SEGS = 36
  const H_SEGS = 44

  const frontGeo = new THREE.PlaneGeometry(3.0, 3.8, W_SEGS, H_SEGS)
  const backGeo = new THREE.PlaneGeometry(3.0, 3.8, W_SEGS, H_SEGS)
  backGeo.rotateY(Math.PI)

  const originalFrontY = new Float32Array(frontGeo.attributes.position.count)
  const baseFrontZ = new Float32Array(frontGeo.attributes.position.count)
  for (let i = 0; i < frontGeo.attributes.position.count; i++) {
    const x = frontGeo.attributes.position.getX(i)
    originalFrontY[i] = frontGeo.attributes.position.getY(i)
    // Gentle anatomical torso drape curve
    baseFrontZ[i] = Math.cos((x / 1.5) * 0.85) * 0.22 - 0.14
  }

  const originalBackY = new Float32Array(backGeo.attributes.position.count)
  const baseBackZ = new Float32Array(backGeo.attributes.position.count)
  for (let i = 0; i < backGeo.attributes.position.count; i++) {
    const x = backGeo.attributes.position.getX(i)
    originalBackY[i] = backGeo.attributes.position.getY(i)
    baseBackZ[i] = -(Math.cos((x / 1.5) * 0.85) * 0.22 - 0.14) - 0.025
  }

  const frontMat = new THREE.MeshStandardMaterial({
    map: frontTexture,
    roughness: 0.68,
    metalness: 0.04,
    side: THREE.FrontSide,
  })

  const backMat = new THREE.MeshStandardMaterial({
    map: backTexture,
    roughness: 0.72,
    metalness: 0.05,
    side: THREE.FrontSide,
  })

  const frontMesh = new THREE.Mesh(frontGeo, frontMat)
  frontMesh.castShadow = true

  const backMesh = new THREE.Mesh(backGeo, backMat)
  backMesh.castShadow = true

  const group = new THREE.Group()
  group.add(frontMesh)
  group.add(backMesh)

  /**
   * Cloth flutter: sinusoidal vertex displacement on top of curved drape.
   */
  const updateCloth = (time: number) => {
    const totalHeight = 3.8
    const halfHeight = totalHeight / 2

    const applyFlutter = (
      geo: THREE.PlaneGeometry,
      origY: Float32Array,
      baseZ: Float32Array,
      zSign: number
    ) => {
      const pos = geo.attributes.position
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i)
        const y = origY[i]
        const tV = 1 - (y + halfHeight) / totalHeight
        const tH = Math.abs(x) / 1.5
        const verticalWeight = tV * tV
        const horizontalWeight = 1 - tH * 0.55

        const flutter =
          Math.sin(x * 1.4 + time * 1.2) * 0.032 * verticalWeight * horizontalWeight +
          Math.sin(x * 2.3 - time * 0.95 + 0.5) * 0.015 * verticalWeight +
          Math.sin(time * 0.75 + y * 0.5) * 0.02 * verticalWeight

        pos.setZ(i, baseZ[i] + flutter * zSign)
      }
      pos.needsUpdate = true
      geo.computeVertexNormals()
    }

    applyFlutter(frontGeo, originalFrontY, baseFrontZ, 1)
    applyFlutter(backGeo, originalBackY, baseBackZ, 1)
  }

  const dispose = () => {
    frontGeo.dispose()
    backGeo.dispose()
    frontMat.dispose()
    backMat.dispose()
    frontTexture.dispose()
    backTexture.dispose()
  }

  return { group, updateCloth, dispose }
}

interface Jersey3DViewerProps {
  products?: Product[]
  onSelectProduct?: (slug: string) => void
}

export function Jersey3DViewer({ products = [], onSelectProduct }: Jersey3DViewerProps) {
  const mountRef = useRef<HTMLDivElement>(null)
  const [activeThemeIndex, setActiveThemeIndex] = useState(0)
  const [autoRotate, setAutoRotate] = useState(true)
  const [isDragging, setIsDragging] = useState(false)
  const [imageLoaded, setImageLoaded] = useState(false)
  const [isMounted, setIsMounted] = useState(false)
  const [, startTransition] = useTransition()

  useEffect(() => {
    setIsMounted(true)
  }, [])

  const currentTheme = JERSEY_THEMES[activeThemeIndex]
  const matchedProduct = products.find((p) => p.slug === currentTheme.productSlug)

  const sceneRef = useRef<THREE.Scene | null>(null)
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null)
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null)
  const clothGroupRef = useRef<THREE.Group | null>(null)
  const glowMatRef = useRef<THREE.MeshBasicMaterial | null>(null)
  const rimLightRef = useRef<THREE.PointLight | null>(null)
  const clothUpdaterRef = useRef<((t: number) => void) | null>(null)
  const clothDisposerRef = useRef<(() => void) | null>(null)
  const rotationVelocityRef = useRef({ x: 0, y: 0 })
  const pointerPosRef = useRef({ x: 0, y: 0 })
  const isPointerDownRef = useRef(false)
  const autoRotateRef = useRef(autoRotate)
  const animFrameIdRef = useRef<number | null>(null)
  const startTimeRef = useRef<number>(0)

  useEffect(() => {
    autoRotateRef.current = autoRotate
  }, [autoRotate])

  // ── Initialize Three.js scene (once)
  useEffect(() => {
    const container = mountRef.current
    if (!container) return
    startTimeRef.current = performance.now()

    const width = container.clientWidth
    const height = container.clientHeight

    const scene = new THREE.Scene()
    sceneRef.current = scene

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100)
    camera.position.set(0, 0, 5.8)
    cameraRef.current = camera

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
    renderer.setSize(width, height)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFShadowMap
    rendererRef.current = renderer

    container.replaceChildren(renderer.domElement)

    // Lighting — studio photography setup
    scene.add(new THREE.AmbientLight(0xffffff, 1.65))

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.7)
    keyLight.position.set(3, 4, 5)
    keyLight.castShadow = true
    scene.add(keyLight)

    const fillLight = new THREE.DirectionalLight(0xe8f4ff, 1.0)
    fillLight.position.set(-4, 2, -2)
    scene.add(fillLight)

    const rimLight = new THREE.PointLight(JERSEY_THEMES[0].accentColor, 2.6, 14)
    rimLight.position.set(0, -2, 2)
    scene.add(rimLight)
    rimLightRef.current = rimLight

    // Ground glow ring
    const glowGeo = new THREE.RingGeometry(0.1, 2.0, 32)
    const glowMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(JERSEY_THEMES[0].primaryColor),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.16,
    })
    glowMatRef.current = glowMat
    const glow = new THREE.Mesh(glowGeo, glowMat)
    glow.rotateX(-Math.PI / 2)
    glow.position.y = -2.0
    scene.add(glow)

    // Jersey cloth group (content added per theme)
    const group = new THREE.Group()
    scene.add(group)
    clothGroupRef.current = group

    // Resize
    const handleResize = () => {
      if (!container || !renderer || !camera) return
      const w = container.clientWidth
      const h = container.clientHeight
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
    }
    window.addEventListener('resize', handleResize)

    // Render loop
    const render = () => {
      animFrameIdRef.current = requestAnimationFrame(render)
      const time = (performance.now() - startTimeRef.current) / 1000

      if (clothGroupRef.current) {
        if (autoRotateRef.current && !isPointerDownRef.current) {
          clothGroupRef.current.rotation.y += 0.0045
        }
        if (!isPointerDownRef.current) {
          clothGroupRef.current.rotation.y += rotationVelocityRef.current.y
          clothGroupRef.current.rotation.x += rotationVelocityRef.current.x
          rotationVelocityRef.current.y *= 0.92
          rotationVelocityRef.current.x *= 0.92
          clothGroupRef.current.rotation.x = Math.max(-0.3, Math.min(0.3, clothGroupRef.current.rotation.x))
        }
        // Floating hover
        clothGroupRef.current.position.y = Math.sin(time * 0.9) * 0.055
      }

      // Cloth flutter
      clothUpdaterRef.current?.(time)

      renderer.render(scene, camera)
    }
    render()

    return () => {
      window.removeEventListener('resize', handleResize)
      if (animFrameIdRef.current) cancelAnimationFrame(animFrameIdRef.current)
      clothDisposerRef.current?.()
      glowGeo.dispose()
      glowMat.dispose()
      renderer.dispose()
      if (container.contains(renderer.domElement)) container.removeChild(renderer.domElement)
    }
  }, [])

  // ── Load texture + rebuild cloth when theme changes
  useEffect(() => {
    if (!sceneRef.current || !clothGroupRef.current) return
    let cancelled = false

    setImageLoaded(false)

    // Update glow & rim accent to match active jersey
    if (glowMatRef.current) {
      glowMatRef.current.color.set(currentTheme.primaryColor)
    }
    if (rimLightRef.current) {
      rimLightRef.current.color.set(currentTheme.accentColor)
    }

    // Remove old cloth mesh
    clothDisposerRef.current?.()
    while (clothGroupRef.current.children.length) {
      clothGroupRef.current.remove(clothGroupRef.current.children[0])
    }
    clothUpdaterRef.current = null
    clothDisposerRef.current = null

    const loader = new THREE.TextureLoader()
    const imageSrc = matchedProduct?.images[0] || currentTheme.imagePath

    const buildMesh = (tex: THREE.Texture) => {
      if (cancelled || !clothGroupRef.current) {
        tex.dispose()
        return
      }
      tex.colorSpace = THREE.SRGBColorSpace
      tex.anisotropy = rendererRef.current?.capabilities.getMaxAnisotropy() ?? 4

      const backTex = createBackPlateTexture(currentTheme, activeThemeIndex)
      const { group, updateCloth, dispose } = createClothMesh(tex, backTex)
      clothGroupRef.current.add(group)
      clothUpdaterRef.current = updateCloth
      clothDisposerRef.current = dispose
      setImageLoaded(true)
    }

    // Try loading real photo; fall back to procedural texture on error
    loader.load(
      imageSrc,
      buildMesh,
      undefined,
      () => {
        const fallback = createFallbackTexture(currentTheme)
        buildMesh(fallback)
      }
    )

    return () => {
      cancelled = true
    }
  }, [activeThemeIndex, currentTheme, matchedProduct])

  // ── Pointer controls
  const handlePointerDown = (e: React.PointerEvent) => {
    isPointerDownRef.current = true
    setIsDragging(true)
    pointerPosRef.current = { x: e.clientX, y: e.clientY }
  }

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isPointerDownRef.current || !clothGroupRef.current) return
    const dx = e.clientX - pointerPosRef.current.x
    const dy = e.clientY - pointerPosRef.current.y
    pointerPosRef.current = { x: e.clientX, y: e.clientY }
    const speed = 0.007
    clothGroupRef.current.rotation.y += dx * speed
    clothGroupRef.current.rotation.x += dy * speed * 0.5
    rotationVelocityRef.current = { x: dy * speed * 0.3, y: dx * speed * 0.5 }
  }

  const handlePointerUp = () => {
    isPointerDownRef.current = false
    setIsDragging(false)
  }

  const resetCamera = () => {
    if (clothGroupRef.current) {
      clothGroupRef.current.rotation.set(0, 0, 0)
      rotationVelocityRef.current = { x: 0, y: 0 }
    }
  }

  return (
    <div className="relative flex h-full min-h-[480px] w-full flex-col justify-between overflow-hidden bg-gradient-to-br from-pitch via-[#083020] to-[#041a11] text-chalk sm:min-h-[560px] lg:min-h-[640px]">
      {/* Top Header Control Bar */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-b border-chalk/15 bg-black/25 px-5 py-3.5 backdrop-blur-md sm:px-8">
        <div className="flex items-center gap-2">
          <span className="flex size-2 animate-ping rounded-full bg-flare" />
          <span className="inline-flex items-center gap-1.5 rounded-full border border-chalk/20 bg-chalk/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[.18em] text-chalk">
            <Sparkles size={11} className="text-flare" /> Interactive 3D Cloth
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAutoRotate(!autoRotate)}
            className={`inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider transition-all ${autoRotate
                ? 'border-flare bg-flare/20 text-chalk'
                : 'border-chalk/20 bg-black/30 text-chalk/60 hover:border-chalk/40'
              }`}
            title="Nyalakan/matikan rotasi otomatis"
          >
            <RotateCcw size={12} className={autoRotate ? 'animate-spin' : ''} />
            <span>{autoRotate ? '360° Auto' : 'Pause'}</span>
          </button>

          <button
            type="button"
            onClick={resetCamera}
            className="inline-flex items-center rounded-sm border border-chalk/20 bg-black/30 p-1.5 text-chalk/70 transition-colors hover:border-chalk/40 hover:text-chalk"
            title="Reset Sudut Pandang"
          >
            <Maximize2 size={12} />
          </button>
        </div>
      </div>

      {/* Main 3D Canvas */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        className={`relative flex-1 select-none ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        style={{ touchAction: 'none' }}
      >
        {/* Dedicated Three.js mount container (no React children inside) */}
        <div ref={mountRef} className="absolute inset-0" />

        {/* Loading indicator */}
        {isMounted && !imageLoaded && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="size-8 animate-spin rounded-full border-2 border-chalk/20 border-t-flare" />
          </div>
        )}

        {/* Drag hint */}
        <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full border border-chalk/20 bg-black/50 px-3.5 py-1 text-[10px] font-medium uppercase tracking-[.14em] text-chalk/80 backdrop-blur-md">
          Geser atau drag untuk melihat 360°
        </div>

        {/* Floating Spec Badges */}
        <div className="pointer-events-none absolute left-5 top-5 hidden flex-col gap-2.5 sm:flex">
          <div className="flex items-center gap-2 rounded border border-chalk/10 bg-black/40 px-3 py-1.5 backdrop-blur-md">
            <Zap size={13} className="text-flare" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-chalk">Katun Heavyweight 240 GSM</span>
          </div>
          <div className="flex items-center gap-2 rounded border border-chalk/10 bg-black/40 px-3 py-1.5 backdrop-blur-md">
            <ShieldCheck size={13} className="text-emerald-400" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-chalk">Potongan Boxy Drop-Shoulder</span>
          </div>
          <div className="flex items-center gap-2 rounded border border-chalk/10 bg-black/40 px-3 py-1.5 backdrop-blur-md">
            <Layers size={13} className="text-cyan-400" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-chalk">Jahitan Rantai Ganda</span>
          </div>
        </div>
      </div>

      {/* Bottom Selector & Buy Bar */}
      <div className="relative z-10 border-t border-chalk/15 bg-black/50 p-4 backdrop-blur-xl sm:p-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-[.16em] text-chalk/60">Pilih Artikel Coolwear:</span>
          <span className="text-[10px] font-medium text-chalk/60">
            {activeThemeIndex + 1} dari {JERSEY_THEMES.length}
          </span>
        </div>

        {/* Theme Selector Pills */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {JERSEY_THEMES.map((theme, idx) => (
            <button
              key={theme.id}
              type="button"
              onClick={() => {
                startTransition(() => {
                  setActiveThemeIndex(idx)
                  if (onSelectProduct) onSelectProduct(theme.productSlug)
                })
              }}
              className={`flex items-center gap-2.5 rounded border p-2 text-left transition-all ${activeThemeIndex === idx
                  ? 'border-flare bg-flare/15 shadow-[0_0_15px_rgba(228,71,42,0.25)]'
                  : 'border-chalk/15 bg-white/5 hover:border-chalk/35 hover:bg-white/10'
                }`}
            >
              <span className="text-base">{theme.badgeEmoji}</span>
              <div className="min-w-0">
                <p className="truncate text-[11px] font-bold leading-tight text-chalk">{theme.name}</p>
                <p className="truncate text-[9px] text-chalk/60">{theme.subname}</p>
              </div>
            </button>
          ))}
        </div>

        {/* Active Product Quick Info & CTA */}
        {matchedProduct && (
          <div className="mt-4 flex flex-col items-start justify-between gap-3 border-t border-chalk/15 pt-3 sm:flex-row sm:items-center">
            <div>
              <div className="flex items-baseline gap-2">
                <span className="font-display text-xl font-bold tracking-tight text-chalk">
                  {formatRupiah(matchedProduct.price)}
                </span>
                {matchedProduct.comparePrice && (
                  <span className="text-xs text-chalk/50 line-through">
                    {formatRupiah(matchedProduct.comparePrice)}
                  </span>
                )}
                <span className="rounded bg-flare/90 px-1.5 py-0.5 text-[9px] font-bold uppercase text-surface">
                  Siap Kirim
                </span>
              </div>
              <p className="mt-0.5 max-w-sm text-[11px] text-chalk/70">{currentTheme.tagline}</p>
            </div>

            <a
              href={`/produk/${matchedProduct.slug}`}
              className="inline-flex min-h-10 w-full items-center justify-center gap-2 border border-chalk bg-chalk px-5 text-xs font-bold uppercase tracking-[.14em] text-ink transition-colors hover:bg-flare hover:border-flare hover:text-surface sm:w-auto"
            >
              <span>Lihat Ukuran &amp; Beli</span>
              <ArrowRight size={14} />
            </a>
          </div>
        )}
      </div>
    </div>
  )
}
