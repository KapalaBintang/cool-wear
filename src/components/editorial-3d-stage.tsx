'use client'

import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'

/**
 * Editorial 3D Textile Showcase (Three.js)
 *
 * Displays the real hero jersey photograph mapped onto a gently billowing
 * sculptural 3D fabric plane that responds smoothly to pointer movement.
 * - Falls back seamlessly to the crisp still photograph if WebGL is unavailable,
 *   on narrow touch devices, or when prefers-reduced-motion is enabled.
 * - Never claims to be a fabricated 3D CAD model: it is an interactive editorial
 *   presentation of the real jersey photograph.
 */
export function Editorial3DStage({
  imageSrc = `${process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://cgeyyrqpdfrlvkouuwzp.supabase.co'}/storage/v1/object/public/product-images/coolwear-kaus-oversize-heavy-putih.jpg`,
  alt = 'Kaus Oversize Heavyweight Putih dari Coolwear',
}: {
  imageSrc?: string
  alt?: string
}) {
  const mountRef = useRef<HTMLDivElement>(null)
  const [webglReady, setWebglReady] = useState(false)
  const [fallbackOnly, setFallbackOnly] = useState(false)
  const pointerTarget = useRef({ x: 0, y: 0 })

  useEffect(() => {
    const container = mountRef.current
    if (!container) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const isSmallTouch = window.matchMedia('(max-width: 767px)').matches
    if (reducedMotion || isSmallTouch) {
      setFallbackOnly(true)
      return
    }

    let renderer: THREE.WebGLRenderer | null = null
    let frameId = 0
    let disposed = false

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      })
    } catch {
      setFallbackOnly(true)
      return
    }

    const width = container.clientWidth || 640
    const height = container.clientHeight || 560

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(width, height)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.06

    const canvas = renderer.domElement
    canvas.style.width = '100%'
    canvas.style.height = '100%'
    canvas.style.display = 'block'
    container.appendChild(canvas)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 50)
    camera.position.set(0, 0, 5.2)

    // Studio fashion lighting: soft key, crisp rim, gentle ambient fill
    const ambient = new THREE.AmbientLight(0xffffff, 1.35)
    scene.add(ambient)

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.15)
    keyLight.position.set(2.5, 3.2, 4.5)
    scene.add(keyLight)

    const rimLight = new THREE.DirectionalLight(0xffe8e5, 0.55)
    rimLight.position.set(-3.2, -1.5, 2.2)
    scene.add(rimLight)

    // Sculptural fabric plane (32x32 segments for smooth organic cloth wave)
    const geo = new THREE.PlaneGeometry(3.25, 3.25, 32, 32)
    const basePos = new Float32Array(geo.attributes.position.array)

    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.62,
      metalness: 0.04,
      side: THREE.DoubleSide,
    })

    const mesh = new THREE.Mesh(geo, mat)
    scene.add(mesh)

    const loader = new THREE.TextureLoader()
    loader.load(
      imageSrc,
      (texture) => {
        if (disposed) {
          texture.dispose()
          return
        }
        texture.colorSpace = THREE.SRGBColorSpace
        texture.anisotropy = Math.min(renderer?.capabilities.getMaxAnisotropy() ?? 4, 8)
        mat.map = texture
        mat.needsUpdate = true
        setWebglReady(true)
      },
      undefined,
      () => {
        if (!disposed) setFallbackOnly(true)
      },
    )

    const handleResize = () => {
      if (!container || !renderer) return
      const w = container.clientWidth || 640
      const h = container.clientHeight || 560
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
    }

    const ro = new ResizeObserver(handleResize)
    ro.observe(container)

    const startTime = performance.now()
    const animate = () => {
      if (disposed || !renderer) return
      frameId = window.requestAnimationFrame(animate)

      const elapsed = (performance.now() - startTime) * 0.001

      // Gentle editorial textile wave (calm, tactile, never erratic)
      const posAttr = geo.attributes.position
      for (let i = 0; i < posAttr.count; i++) {
        const ix = i * 3
        const bx = basePos[ix]
        const by = basePos[ix + 1]
        const wave =
          Math.sin(bx * 1.45 + elapsed * 1.15) * 0.07 +
          Math.cos(by * 1.2 + elapsed * 0.9) * 0.055
        posAttr.setZ(i, wave)
      }
      posAttr.needsUpdate = true
      geo.computeVertexNormals()

      // Smooth mouse-responsive rotation & subtle floating depth
      const targetRotY = pointerTarget.current.x * 0.24
      const targetRotX = -pointerTarget.current.y * 0.16
      mesh.rotation.y += (targetRotY - mesh.rotation.y) * 0.06
      mesh.rotation.x += (targetRotX - mesh.rotation.x) * 0.06
      mesh.position.y = Math.sin(elapsed * 0.8) * 0.04

      renderer.render(scene, camera)
    }

    animate()

    return () => {
      disposed = true
      window.cancelAnimationFrame(frameId)
      ro.disconnect()
      geo.dispose()
      mat.map?.dispose()
      mat.dispose()
      renderer?.dispose()
      if (canvas.parentNode === container) {
        container.removeChild(canvas)
      }
    }
  }, [imageSrc])

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1
    const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1
    pointerTarget.current = {
      x: Math.max(-1, Math.min(1, nx)),
      y: Math.max(-1, Math.min(1, ny)),
    }
  }

  const onPointerLeave = () => {
    pointerTarget.current = { x: 0, y: 0 }
  }

  return (
    <div
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      className="relative aspect-[4/4.3] w-full overflow-hidden rounded-[20px] border border-line bg-surface"
    >
      {/* Crisp real photograph always renders immediately as base / fallback */}
      <img
        src={imageSrc}
        alt={alt}
        fetchPriority="high"
        className={`h-full w-full object-cover transition-opacity duration-500 ${webglReady && !fallbackOnly ? 'opacity-0' : 'opacity-100'
          }`}
      />

      {/* Dedicated Three.js mount node (no React children inside) */}
      {!fallbackOnly ? (
        <div
          ref={mountRef}
          aria-hidden="true"
          className={`absolute inset-0 transition-opacity duration-500 ${webglReady ? 'opacity-100' : 'opacity-0'
            }`}
        />
      ) : null}
    </div>
  )
}
