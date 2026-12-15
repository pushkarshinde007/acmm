import React, { useCallback, useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { siteConfig } from '@/core/config/site.config'
import { useDampedStickyProgress } from '@/core/hooks/useDampedStickyProgress'
import './courage-footer.css'

const CURRENT_YEAR = 2026

export const CourageFooterSection: React.FC = () => {
  const sectionRef = useRef<HTMLElement>(null)
  const stickyRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const bannerRef = useRef<HTMLDivElement>(null)
  const leftHalfRef = useRef<HTMLDivElement>(null)
  const rightHalfRef = useRef<HTMLDivElement>(null)
  const crackSvgRef = useRef<SVGSVGElement>(null)
  const crackPathRef = useRef<SVGPathElement>(null)
  const crackGlowRef = useRef<SVGPathElement>(null)
  const footerBarRef = useRef<HTMLDivElement>(null)
  const timelineRef = useRef<gsap.core.Timeline | null>(null)

  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  )

  useEffect(() => {
    const mqMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setPrefersReducedMotion(mqMotion.matches)
    mqMotion.addEventListener('change', onChange)
    return () => mqMotion.removeEventListener('change', onChange)
  }, [])

  // Pre-warm and decode the reveal banner early so first scroll opens with zero pop-in
  useEffect(() => {
    const img = new Image()
    img.decoding = 'async'
    img.src = '/footer/acm_banner.png'
    img.onload = () => {
      if (typeof img.decode === 'function') {
        void img.decode().catch(() => {})
      }
    }
  }, [])

  // Smooth scroll click handler
  const handleToggleOpen = useCallback(() => {
    if (!sectionRef.current) return
    const rect = sectionRef.current.getBoundingClientRect()
    const totalScrollable = Math.max(rect.height - window.innerHeight, 0)
    const targetScroll = window.scrollY + rect.top + totalScrollable * 0.94
    window.scrollTo({
      top: targetScroll,
      behavior: 'smooth',
    })
  }, [])

  useEffect(() => {
    if (!sectionRef.current || !stickyRef.current || !bannerRef.current) return

    const ctx = gsap.context(() => {
      if (prefersReducedMotion) {
        if (crackSvgRef.current) {
          gsap.set(crackSvgRef.current, { visibility: 'hidden', opacity: 0 })
        }
        gsap.set(bannerRef.current, {
          clipPath: 'inset(0% 0% 0% 0% round 16px)',
          scale: 1,
          opacity: 1,
        })
        gsap.set([leftHalfRef.current, rightHalfRef.current], {
          opacity: 0,
          xPercent: 0,
          rotation: 0,
        })
        if (footerBarRef.current) {
          gsap.set(footerBarRef.current, { opacity: 1, y: 0 })
        }
        timelineRef.current = null
        return
      }

      // Path length for SVG crack animation
      const pathLength = crackPathRef.current?.getTotalLength() || 600

      // Initial setup: Crack line hidden, Banner masked tightly in center
      gsap.set([crackPathRef.current, crackGlowRef.current], {
        strokeDasharray: pathLength,
        strokeDashoffset: pathLength,
        opacity: 0,
      })

      if (crackSvgRef.current) {
        gsap.set(crackSvgRef.current, {
          visibility: 'hidden',
          opacity: 0,
        })
      }

      gsap.set(bannerRef.current, {
        clipPath: 'inset(0% 50% 0% 50% round 16px)',
        scale: 0.95,
        opacity: 0,
      })

      gsap.set([leftHalfRef.current, rightHalfRef.current], {
        xPercent: 0,
        y: 0,
        rotation: 0,
        opacity: 1,
      })

      if (footerBarRef.current) {
        gsap.set(footerBarRef.current, { opacity: 0, y: 12 })
      }

      const tl = gsap.timeline({ paused: true })

      // Step 1 (0.00 -> 0.16): COURAGE holds steady and intact
      tl.to({}, { duration: 0.16 }, 0)

      // Step 2 (0.16 -> 0.38): Single middle crack develops down the center
      if (crackSvgRef.current) {
        tl.set(crackSvgRef.current, { visibility: 'visible' }, 0.16)
        tl.to(
          crackSvgRef.current,
          { opacity: 1, duration: 0.04, ease: 'power1.in' },
          0.16
        )
      }

      tl.to(
        [crackPathRef.current, crackGlowRef.current],
        { opacity: 1, duration: 0.04, ease: 'power1.in' },
        0.16
      )

      tl.to(
        [crackPathRef.current, crackGlowRef.current],
        { strokeDashoffset: 0, duration: 0.2, ease: 'power2.inOut' },
        0.18
      )

      // Step 3 (0.38 -> 0.80): Left & Right halves part; Banner expands from center
      tl.to(
        leftHalfRef.current,
        {
          xPercent: -55,
          rotation: -3.5,
          opacity: 0.15,
          duration: 0.42,
          ease: 'power2.inOut',
        },
        0.38
      )

      tl.to(
        rightHalfRef.current,
        {
          xPercent: 55,
          rotation: 3.5,
          opacity: 0.15,
          duration: 0.42,
          ease: 'power2.inOut',
        },
        0.38
      )

      // Middle crack line fades out smoothly as word separates
      tl.to(
        [crackPathRef.current, crackGlowRef.current, crackSvgRef.current],
        {
          opacity: 0,
          duration: 0.1,
          ease: 'power1.out',
        },
        0.38
      )
      if (crackSvgRef.current) {
        tl.set(crackSvgRef.current, { visibility: 'hidden' }, 0.48)
      }

      // Banner reveal: expands progressively from center slit to full view
      tl.to(
        bannerRef.current,
        {
          opacity: 1,
          duration: 0.1,
          ease: 'power1.in',
        },
        0.38
      )

      tl.to(
        bannerRef.current,
        {
          clipPath: 'inset(0% 0% 0% 0% round 16px)',
          scale: 1.0,
          duration: 0.42,
          ease: 'power2.out',
        },
        0.38
      )

      // Step 4 (0.80 -> 0.96): COURAGE halves clear completely; Footer bar settles
      tl.to(
        [leftHalfRef.current, rightHalfRef.current],
        {
          opacity: 0,
          duration: 0.16,
          ease: 'power1.out',
        },
        0.8
      )

      if (footerBarRef.current) {
        tl.to(
          footerBarRef.current,
          {
            opacity: 1,
            y: 0,
            duration: 0.16,
            ease: 'power2.out',
          },
          0.8
        )
      }

      // Step 5 (0.96 -> 1.00): Clean end hold
      tl.to({}, { duration: 0.04 }, 0.96)

      timelineRef.current = tl
    }, sectionRef)

    return () => {
      timelineRef.current = null
      ctx.revert()
    }
  }, [prefersReducedMotion])

  // Drive Courage timeline via live damped sticky progress (immune to upstream layout shifts)
  useDampedStickyProgress({
    containerRef: sectionRef,
    disabled: prefersReducedMotion,
    damping: 14,
    onProgress: (p) => {
      timelineRef.current?.progress(p)
    },
  })

  return (
    <footer
      id="courage-footer"
      ref={sectionRef}
      className="courage-footer-section"
      aria-label="Final Footer Banner"
    >
      <div ref={stickyRef} className="courage-sticky-container">
        {/* Ambient atmospheric backdrop */}
        <div className="courage-bg-glow" />

        {/* Main Interactive Animation Stage */}
        <div
          ref={stageRef}
          className="courage-stage"
          onClick={handleToggleOpen}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') handleToggleOpen()
          }}
          aria-label="Click to reveal final banner"
        >
          {/* 1. Underlying Banner Layer (ACM Official Banner) */}
          <div ref={bannerRef} className="courage-banner-wrapper">
            <img
              src="/footer/acm_banner.png"
              alt="ACM NMIET Community Banner"
              width={3240}
              height={1440}
              className="courage-banner-img"
              loading="eager"
              decoding="async"
            />
          </div>

          {/* 2. COURAGE Typography Layer — Split Into Left and Right Halves */}
          <div className="courage-word-container">
            {/* Left Half ("COU" + Left edge of "R") */}
            <div ref={leftHalfRef} className="courage-half courage-half-left">
              <h2 className="courage-text">COURAGE</h2>
            </div>

            {/* Right Half (Right edge of "R" + "AGE") */}
            <div ref={rightHalfRef} className="courage-half courage-half-right">
              <h2 className="courage-text">COURAGE</h2>
            </div>
          </div>

          {/* 3. Central Fissure / Crack SVG Animation */}
          <svg
            ref={crackSvgRef}
            className="courage-crack-svg"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
          >
            {/* Outer Glow Path */}
            <path
              ref={crackGlowRef}
              className="courage-crack-glow"
              d="M 50 0 L 49.2 16 L 51.5 32 L 48.5 48 L 52 64 L 49 82 L 50.8 100"
              fill="none"
              vectorEffect="non-scaling-stroke"
            />
            {/* Core Bright Fracture Path */}
            <path
              ref={crackPathRef}
              className="courage-crack-line"
              d="M 50 0 L 49.2 16 L 51.5 32 L 48.5 48 L 52 64 L 49 82 L 50.8 100"
              fill="none"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        </div>

        {/* 4. Bottom Footer Bar */}
        <div ref={footerBarRef} className="courage-footer-bar">
          <div className="courage-footer-tagline">
            <img
              src="/assets/logo/acm_nmiet_logo.png"
              alt="ACM NMIET Logo"
              className="w-7 h-7 object-contain"
            />
            <span className="w-2 h-2 rounded-full bg-[#FF6B52] animate-pulse" />
            <span>{siteConfig.chapter.name} • {siteConfig.chapter.subname}</span>
          </div>

          <div className="courage-footer-scroll-hint">
            <span>Scroll to crack open • Reveal Banner</span>
          </div>

          <div className="text-right text-[11px] text-stone-400">
            © {CURRENT_YEAR} {siteConfig.chapter.name}. All rights reserved.
          </div>
        </div>
      </div>
    </footer>
  )
}
