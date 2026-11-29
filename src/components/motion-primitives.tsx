'use client'

import { useRef } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'

const EASE_EDITORIAL = [0.22, 1, 0.36, 1] as const

/**
 * Staggered hero entrance animation.
 * Plays once on load, never hides content under prefers-reduced-motion.
 */
export function HeroEntrance({
  children,
  delay = 0,
  className = '',
}: {
  children: React.ReactNode
  delay?: number
  className?: string
}) {
  const prefersReduced = useReducedMotion()

  if (prefersReduced) {
    return <div className={className}>{children}</div>
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.56, ease: EASE_EDITORIAL, delay }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

/**
 * Purposeful scroll-triggered reveal for editorial blocks.
 * Subtle vertical settle without excessive fade-sliding every card.
 */
export function EditorialReveal({
  children,
  delay = 0,
  className = '',
}: {
  children: React.ReactNode
  delay?: number
  className?: string
}) {
  const prefersReduced = useReducedMotion()

  if (prefersReduced) {
    return <div className={className}>{children}</div>
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.52, ease: EASE_EDITORIAL, delay }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

/**
 * Scroll-linked image parallax inside a masked container.
 * Uses subtle scale + y-translation so edges never expose empty ground.
 */
export function ParallaxFrame({
  src,
  alt,
  aspectClass = 'aspect-[4/3]',
  className = '',
  intensity = 32,
  priority = false,
}: {
  src: string
  alt: string
  aspectClass?: string
  className?: string
  intensity?: number
  priority?: boolean
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const prefersReduced = useReducedMotion()
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start end', 'end start'],
  })

  const y = useTransform(scrollYProgress, [0, 1], [-intensity, intensity])

  return (
    <div
      ref={containerRef}
      className={`relative overflow-hidden rounded-[20px] bg-surface ${aspectClass} ${className}`}
    >
      {prefersReduced ? (
        <img
          src={src}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          className="h-full w-full object-cover"
        />
      ) : (
        <motion.img
          src={src}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          style={{ y, scale: 1.1 }}
          className="h-full w-full object-cover will-change-transform"
        />
      )}
    </div>
  )
}
