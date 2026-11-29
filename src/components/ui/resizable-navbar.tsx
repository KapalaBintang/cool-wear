'use client'

import React, { useRef, useState } from 'react'
import Link from 'next/link'
import { Menu, X } from 'lucide-react'
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useScroll,
} from 'framer-motion'
import { cn } from '@/lib/utils'

interface NavbarProps {
  children: React.ReactNode
  className?: string
}

interface NavBodyProps {
  children: React.ReactNode
  className?: string
  visible?: boolean
}

interface NavItemsProps {
  items: {
    key?: string
    name: string
    link: string
  }[]
  activeKey?: string
  className?: string
  onItemClick?: () => void
}

interface MobileNavProps {
  children: React.ReactNode
  className?: string
  visible?: boolean
}

interface MobileNavHeaderProps {
  children: React.ReactNode
  className?: string
}

interface MobileNavMenuProps {
  children: React.ReactNode
  className?: string
  isOpen: boolean
  onClose: () => void
}

export const Navbar = ({ children, className }: NavbarProps) => {
  const ref = useRef<HTMLDivElement>(null)
  const { scrollY } = useScroll()
  const [visible, setVisible] = useState<boolean>(false)

  useMotionValueEvent(scrollY, 'change', (latest) => {
    if (latest > 80) {
      setVisible(true)
    } else {
      setVisible(false)
    }
  })

  return (
    <motion.header
      ref={ref}
      className={cn(
        'fixed inset-x-0 top-0 z-50 w-full px-3 pt-2.5 sm:px-5 lg:px-6',
        className,
      )}
    >
      {React.Children.map(children, (child) =>
        // Only custom components accept `visible`; DOM elements (e.g. the skip link) must not receive it.
        React.isValidElement(child) && typeof child.type !== 'string'
          ? React.cloneElement(
            child as React.ReactElement<{ visible?: boolean }>,
            { visible },
          )
          : child,
      )}
    </motion.header>
  )
}

export const NavBody = ({ children, className, visible }: NavBodyProps) => {
  return (
    <motion.div
      animate={{
        backdropFilter: visible ? 'blur(14px)' : 'blur(6px)',
        boxShadow: visible
          ? '0 10px 30px -10px rgba(10, 10, 10, 0.14), 0 0 0 1px rgba(128, 128, 128, 0.16)'
          : 'none',
        width: visible ? '66%' : '100%',
        y: visible ? 8 : 0,
      }}
      transition={{
        type: 'spring',
        stiffness: 210,
        damping: 42,
      }}
      style={{
        minWidth: '720px',
      }}
      className={cn(
        'relative z-[60] mx-auto hidden w-full max-w-[1380px] flex-row items-center justify-between self-start rounded-full border border-[#282C35] bg-[#111318]/92 px-5 py-2 text-[#F5F3EE] transition-colors lg:flex',
        visible && 'border-[#85878C]/40 bg-[#111318]/96',
        className,
      )}
    >
      {children}
    </motion.div>
  )
}

export const NavItems = ({
  items,
  activeKey,
  className,
  onItemClick,
}: NavItemsProps) => {
  const [hovered, setHovered] = useState<number | null>(null)

  return (
    <nav
      aria-label="Navigasi utama"
      onMouseLeave={() => setHovered(null)}
      className={cn(
        'pointer-events-none absolute inset-0 hidden flex-1 flex-row items-center justify-center space-x-1 text-[15px] font-medium lg:flex',
        className,
      )}
    >
      {items.map((item, idx) => {
        const isActive = activeKey && item.key === activeKey
        return (
          <Link
            key={`link-${item.link}-${idx}`}
            href={item.link}
            onMouseEnter={() => setHovered(idx)}
            onClick={onItemClick}
            aria-current={isActive ? 'page' : undefined}
            className={cn(
              'pointer-events-auto relative rounded-full px-4 py-2 transition-colors',
              isActive
                ? 'font-semibold text-[#C6F24A]'
                : 'text-[#85878C] hover:text-[#F5F3EE]',
            )}
          >
            {hovered === idx && (
              <motion.span
                layoutId="coolwear-nav-hovered"
                transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                className="absolute inset-0 h-full w-full rounded-full bg-[#1C2029]"
              />
            )}
            <span className="relative z-20">{item.name}</span>
          </Link>
        )
      })}
    </nav>
  )
}

export const MobileNav = ({ children, className, visible }: MobileNavProps) => {
  return (
    <motion.div
      animate={{
        backdropFilter: visible ? 'blur(14px)' : 'blur(8px)',
        boxShadow: visible
          ? '0 10px 28px -10px rgba(10, 10, 10, 0.25), 0 0 0 1px rgba(133, 135, 140, 0.22)'
          : 'none',
        width: visible ? '94%' : '100%',
        paddingRight: visible ? '14px' : '12px',
        paddingLeft: visible ? '14px' : '12px',
        borderRadius: visible ? '9999px' : '18px',
        y: visible ? 6 : 0,
      }}
      transition={{
        type: 'spring',
        stiffness: 210,
        damping: 42,
      }}
      className={cn(
        'relative z-50 mx-auto flex w-full flex-col items-center justify-between border border-[#282C35] bg-[#111318]/94 py-2 text-[#F5F3EE] lg:hidden',
        visible && 'border-[#85878C]/40 bg-[#111318]/98',
        className,
      )}
    >
      {children}
    </motion.div>
  )
}

export const MobileNavHeader = ({
  children,
  className,
}: MobileNavHeaderProps) => {
  return (
    <div
      className={cn(
        'flex w-full flex-row items-center justify-between gap-2',
        className,
      )}
    >
      {children}
    </div>
  )
}

export const MobileNavMenu = ({
  children,
  className,
  isOpen,
  onClose,
}: MobileNavMenuProps) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            aria-hidden="true"
            className="fixed inset-0 top-16 z-40 bg-black/20 backdrop-blur-[2px]"
          />
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              'absolute inset-x-0 top-15 z-50 flex w-full flex-col items-start justify-start gap-4 rounded-2xl border border-line bg-chalk px-5 py-6 shadow-xl',
              className,
            )}
          >
            {children}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}

export const MobileNavToggle = ({
  isOpen,
  onClick,
}: {
  isOpen: boolean
  onClick: () => void
}) => {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={isOpen}
      aria-label={isOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
      className="inline-flex size-10 items-center justify-center rounded-full border border-[#282C35] bg-[#191C23] text-[#F5F3EE] transition-colors hover:border-[#C6F24A]"
    >
      {isOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
    </button>
  )
}

export const NavbarLogo = ({ onClick }: { onClick?: () => void }) => {
  return (
    <Link
      href="/"
      onClick={onClick}
      className="relative z-20 inline-flex items-center gap-2.5 px-1.5 py-1 text-[18px] font-bold tracking-[-0.03em] text-[#F5F3EE] transition-opacity hover:opacity-85"
    >
      <span className="mark" data-mark="ring" aria-hidden="true" />
      <span>Coolwear</span>
    </Link>
  )
}

export const NavbarButton = ({
  href,
  as,
  children,
  className,
  variant = 'primary',
  onClick,
  ...props
}: {
  href?: string
  as?: React.ElementType
  children: React.ReactNode
  className?: string
  variant?: 'primary' | 'secondary' | 'outline' | 'dark'
  onClick?: () => void
} & Omit<React.ComponentPropsWithoutRef<'a'>, 'href' | 'onClick'>) => {
  const baseStyles =
    'relative z-20 inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-[14px] font-semibold transition-all duration-200 cursor-pointer hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-flare'

  const variantStyles = {
    primary: 'bg-[#C6F24A] text-[#111318] hover:bg-[#D4F76E] shadow-sm',
    secondary: 'bg-transparent text-[#F5F3EE] hover:bg-[#191C23]',
    outline: 'border border-[#282C35] bg-[#191C23] text-[#F5F3EE] hover:border-[#C6F24A]',
    dark: 'bg-[#111318] text-[#F5F3EE] hover:opacity-90 shadow-sm',
  }

  const classes = cn(baseStyles, variantStyles[variant], className)

  if (href && !as) {
    return (
      <Link href={href} onClick={onClick} className={classes} {...props}>
        {children}
      </Link>
    )
  }

  const Tag = as ?? 'button'
  return (
    <Tag href={href} onClick={onClick} className={classes} {...props}>
      {children}
    </Tag>
  )
}
