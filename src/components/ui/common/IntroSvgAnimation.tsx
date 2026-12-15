import React, { useId, useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import {
  ACM_GLYPHS,
  CHEVRON_PATH,
  CIRCUIT_NODES,
  CIRCUIT_TRACES,
  DIAMOND_BARS,
  NMIET_GLYPHS,
  SUBTITLE_GLYPHS,
  SUBTITLE_LINES,
} from './introLogoPaths'

interface IntroSvgAnimationProps {
  /** Total loader duration in seconds (animation finishes slightly before fade-out). */
  durationSeconds?: number
}

const AMBIENT_PARTICLES = [
  { x: 250, y: 210, size: 5, kind: 'square' as const, color: '#1457A6', opacity: 0.25 },
  { x: 1330, y: 240, size: 6, kind: 'square' as const, color: '#071B34', opacity: 0.16 },
  { x: 310, y: 690, size: 4, kind: 'circle' as const, color: '#69BCE8', opacity: 0.45 },
  { x: 1270, y: 660, size: 5, kind: 'square' as const, color: '#1457A6', opacity: 0.22 },
  { x: 430, y: 150, size: 3.5, kind: 'circle' as const, color: '#071B34', opacity: 0.2 },
  { x: 1170, y: 170, size: 4, kind: 'circle' as const, color: '#69BCE8', opacity: 0.4 },
  { x: 190, y: 470, size: 4, kind: 'square' as const, color: '#1457A6', opacity: 0.18 },
  { x: 1410, y: 440, size: 4.5, kind: 'circle' as const, color: '#1457A6', opacity: 0.24 },
]

export const IntroSvgAnimation: React.FC<IntroSvgAnimationProps> = ({
  durationSeconds = 5,
}) => {
  const rootRef = useRef<HTMLDivElement>(null)
  const uid = useId().replace(/:/g, '')

  const glowGradId = `acm-glow-${uid}`
  const haloGradId = `acm-halo-${uid}`
  const shadowGradId = `acm-shadow-${uid}`
  const blueBarGradId = `acm-blue-${uid}`
  const sheenGradId = `acm-sheen-${uid}`
  const barsClipId = `acm-bars-clip-${uid}`

  useLayoutEffect(() => {
    const container = rootRef.current
    if (!container) return

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const ctx = gsap.context(() => {
      const strokeDrawTargets = Array.from(
        container.querySelectorAll<SVGGeometryElement>('[data-draw]')
      )

      // Prepare exact stroke dash metrics for every vector path
      strokeDrawTargets.forEach((el) => {
        const len = typeof el.getTotalLength === 'function' ? el.getTotalLength() : 200
        el.dataset.len = String(len)
        gsap.set(el, {
          strokeDasharray: len,
          strokeDashoffset: prefersReducedMotion ? 0 : len,
        })
      })

      if (prefersReducedMotion) {
        gsap.set('[data-fill-target]', { fillOpacity: 1, strokeOpacity: 0 })
        gsap.set('[data-node]', { scale: 1, opacity: 1, transformOrigin: 'center center' })
        gsap.set('[data-subtitle-char]', { opacity: 1, y: 0 })
        gsap.set('[data-backdrop-ring], [data-glow], [data-shadow]', { opacity: 1, scale: 1 })
        return
      }

      // Leave ~700ms at the end for VideoLoader fade-out while holding the final crisp emblem
      const activeDuration = Math.max(durationSeconds - 0.75, 2.4)
      const timeScale = 3.85 / activeDuration

      const tl = gsap.timeline({
        defaults: { ease: 'power3.out' },
      })

      // 1. Ambient luminous backdrop & architectural guide rings
      tl.fromTo(
        '[data-glow]',
        { opacity: 0, scale: 0.72, transformOrigin: 'center center' },
        { opacity: 1, scale: 1, duration: 1.0, ease: 'power2.out' },
        0
      )
      tl.fromTo(
        '[data-backdrop-ring]',
        { opacity: 0, scale: 0.88, transformOrigin: 'center center' },
        { opacity: 1, scale: 1, duration: 1.2, stagger: 0.12, ease: 'power2.out' },
        0.05
      )
      tl.fromTo(
        '[data-guide-line]',
        { strokeDashoffset: (_i: number, el: SVGGeometryElement) => Number(el.dataset.len || 400), opacity: 0 },
        { strokeDashoffset: 0, opacity: 1, duration: 1.1, stagger: 0.08 },
        0.1
      )

      // 2. Ambient particles gentle drift
      tl.fromTo(
        '[data-particle]',
        { opacity: 0, scale: 0, transformOrigin: 'center center' },
        {
          opacity: (_i: number, el: Element) => Number((el as HTMLElement).dataset.opacity || 0.25),
          scale: 1,
          duration: 0.7,
          stagger: 0.06,
          ease: 'back.out(1.7)',
        },
        0.25
      )
      gsap.to('[data-particle]', {
        y: 'random(-14, 14)',
        x: 'random(-10, 10)',
        duration: 3.4,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
        stagger: 0.15,
      })

      // 3. PCB Circuit Traces draw outward from center spine
      tl.to(
        '[data-circuit-trace]',
        {
          strokeDashoffset: 0,
          duration: 1.05,
          stagger: 0.06,
          ease: 'power2.inOut',
        },
        0.18
      )

      // Traveling cobalt signal pulse right along the traces
      tl.fromTo(
        '[data-circuit-pulse]',
        {
          strokeDasharray: '22 500',
          strokeDashoffset: 30,
          opacity: 0,
        },
        {
          strokeDashoffset: -320,
          opacity: 0.95,
          duration: 1.15,
          stagger: 0.06,
          ease: 'power2.inOut',
        },
        0.28
      )
      tl.to('[data-circuit-pulse]', { opacity: 0, duration: 0.3 }, 1.25)

      // 4. Circuit terminal nodes pop in
      tl.fromTo(
        '[data-node]',
        { scale: 0, opacity: 0, transformOrigin: 'center center' },
        {
          scale: 1,
          opacity: 1,
          duration: 0.42,
          stagger: 0.055,
          ease: 'back.out(2.4)',
        },
        0.82
      )

      // 5. Right diamond blue bars & chevron blueprint outline draw -> solid fill
      tl.to(
        '[data-diamond-bar]',
        {
          strokeDashoffset: 0,
          duration: 0.85,
          stagger: 0.1,
          ease: 'power2.inOut',
        },
        0.45
      )
      tl.to(
        '[data-diamond-bar]',
        {
          fillOpacity: 1,
          strokeOpacity: 0,
          duration: 0.45,
          stagger: 0.08,
          ease: 'power2.out',
        },
        1.25
      )

      tl.to(
        '[data-chevron]',
        {
          strokeDashoffset: 0,
          duration: 0.9,
          ease: 'power2.inOut',
        },
        0.6
      )
      tl.to(
        '[data-chevron]',
        {
          fillOpacity: 1,
          strokeOpacity: 0,
          duration: 0.45,
          ease: 'power2.out',
        },
        1.4
      )

      // 6. Typography: "acm" and "NMIET" stroke draw -> fill transition
      tl.to(
        '[data-acm-glyph]',
        {
          strokeDashoffset: 0,
          duration: 0.95,
          stagger: 0.1,
          ease: 'power2.inOut',
        },
        0.42
      )
      tl.to(
        '[data-acm-glyph]',
        {
          fillOpacity: 1,
          strokeOpacity: 0,
          duration: 0.45,
          stagger: 0.08,
          ease: 'power2.out',
        },
        1.35
      )

      tl.to(
        '[data-nmiet-glyph]',
        {
          strokeDashoffset: 0,
          duration: 0.78,
          stagger: 0.065,
          ease: 'power2.inOut',
        },
        0.72
      )
      tl.to(
        '[data-nmiet-glyph]',
        {
          fillOpacity: 1,
          strokeOpacity: 0,
          duration: 0.42,
          stagger: 0.05,
          ease: 'power2.out',
        },
        1.48
      )

      // 7. Flanking blue lines & "STUDENT CHAPTER" subtitle reveal
      tl.to(
        '[data-subtitle-line]',
        {
          strokeDashoffset: 0,
          duration: 0.55,
          stagger: 0.05,
          ease: 'power2.out',
        },
        1.65
      )
      tl.fromTo(
        '[data-subtitle-char]',
        { opacity: 0, y: 5 },
        {
          opacity: 1,
          y: 0,
          duration: 0.36,
          stagger: 0.02,
          ease: 'power2.out',
        },
        1.72
      )

      // 8. Grounded shadow & crisp diagonal vector sheen sweep across emblem
      tl.fromTo(
        '[data-shadow]',
        { opacity: 0, scaleX: 0.65, transformOrigin: 'center center' },
        { opacity: 1, scaleX: 1, duration: 0.7, ease: 'power2.out' },
        1.5
      )
      tl.fromTo(
        '[data-sheen]',
        { x: -520, opacity: 0 },
        { x: 640, opacity: 0.85, duration: 0.95, ease: 'power2.inOut' },
        2.15
      )

      // Subtle breathing settle on the entire emblem
      tl.fromTo(
        '[data-emblem-group]',
        { scale: 0.97, transformOrigin: '343px 324px' },
        { scale: 1, duration: 1.4, ease: 'power1.out' },
        1.5
      )

      tl.timeScale(timeScale)
    }, rootRef)

    return () => ctx.revert()
  }, [durationSeconds])

  return (
    <div
      ref={rootRef}
      className="relative w-full h-full flex items-center justify-center bg-[#FAF7EF] overflow-hidden"
    >
      {/* 1. Full-Bleed Architectural Vector Backdrop (responsive across mobile & 4K) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1600 900"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 w-full h-full pointer-events-none"
      >
        <defs>
          <radialGradient id={glowGradId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.45" />
            <stop offset="82%" stopColor="#B9DDF2" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#FAF7EF" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Central luminous atmosphere */}
        <circle data-glow cx="800" cy="450" r="460" fill={`url(#${glowGradId})`} />

        {/* Subtle architectural concentric rings */}
        <circle
          data-backdrop-ring
          cx="800"
          cy="450"
          r="310"
          fill="none"
          stroke="#1457A6"
          strokeWidth="1"
          strokeOpacity="0.08"
          strokeDasharray="6 8"
        />
        <circle
          data-backdrop-ring
          cx="800"
          cy="450"
          r="430"
          fill="none"
          stroke="#071B34"
          strokeWidth="1"
          strokeOpacity="0.05"
        />

        {/* Subtle 45-degree architectural axis lines */}
        <line
          data-guide-line
          data-draw
          x1="340"
          y1="910"
          x2="1260"
          y2="-10"
          stroke="#1457A6"
          strokeWidth="1"
          strokeOpacity="0.06"
        />
        <line
          data-guide-line
          data-draw
          x1="340"
          y1="-10"
          x2="1260"
          y2="910"
          stroke="#1457A6"
          strokeWidth="1"
          strokeOpacity="0.06"
        />

        {/* Minimal corner registration ticks */}
        <g stroke="#071B34" strokeWidth="1.2" strokeOpacity="0.14" fill="none">
          <path d="M 48 64 L 48 48 L 64 48" />
          <path d="M 1536 48 L 1552 48 L 1552 64" />
          <path d="M 48 836 L 48 852 L 64 852" />
          <path d="M 1536 852 L 1552 852 L 1552 836" />
        </g>

        {/* Floating ambient geometric particles */}
        {AMBIENT_PARTICLES.map((p, idx) =>
          p.kind === 'square' ? (
            <rect
              key={idx}
              data-particle
              data-opacity={p.opacity}
              x={p.x - p.size / 2}
              y={p.y - p.size / 2}
              width={p.size}
              height={p.size}
              rx="1"
              fill={p.color}
              opacity={0}
            />
          ) : (
            <circle
              key={idx}
              data-particle
              data-opacity={p.opacity}
              cx={p.x}
              cy={p.y}
              r={p.size}
              fill={p.color}
              opacity={0}
            />
          )
        )}
      </svg>

      {/* 2. Centerpiece High-Precision Vector Emblem SVG */}
      <svg
        role="img"
        aria-label="ACM NMIET Student Chapter Logo Animation"
        viewBox="-24 -18 734 694"
        className="relative z-10 w-[min(86vw,480px)] sm:w-[min(78vw,540px)] md:w-[min(68vw,580px)] lg:w-[min(62vw,600px)] h-auto select-none"
      >
        <defs>
          {/* Soft crisp white disc halo behind diamond */}
          <radialGradient id={haloGradId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
            <stop offset="72%" stopColor="#FFFFFF" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#FAF7EF" stopOpacity="0" />
          </radialGradient>

          {/* Grounded shadow ellipse */}
          <radialGradient id={shadowGradId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#071B34" stopOpacity="0.13" />
            <stop offset="60%" stopColor="#071B34" stopOpacity="0.05" />
            <stop offset="100%" stopColor="#071B34" stopOpacity="0" />
          </radialGradient>

          {/* Official ACM cobalt blue bar gradient */}
          <linearGradient id={blueBarGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1457A6" />
            <stop offset="100%" stopColor="#0B3F85" />
          </linearGradient>

          {/* Diagonal light sheen gradient */}
          <linearGradient id={sheenGradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="45%" stopColor="#69BCE8" stopOpacity="0.35" />
            <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.7" />
            <stop offset="55%" stopColor="#69BCE8" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>

          {/* Clip path covering right blue bars + chevron for clean vector sheen */}
          <clipPath id={barsClipId}>
            {DIAMOND_BARS.map((d, i) => (
              <path key={i} d={d} />
            ))}
            <path d={CHEVRON_PATH} />
          </clipPath>
        </defs>

        {/* Soft luminous circular emblem backdrop */}
        <circle data-glow cx="343" cy="324" r="326" fill={`url(#${haloGradId})`} />

        {/* Grounded elliptical shadow */}
        <ellipse data-shadow cx="343" cy="656" rx="185" ry="12" fill={`url(#${shadowGradId})`} />

        {/* Main Animated Emblem Group */}
        <g data-emblem-group>
          {/* A. Left PCB Circuit Traces */}
          <g
            fill="none"
            stroke="#0A1424"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {CIRCUIT_TRACES.map((trace) => (
              <path key={trace.id} data-circuit-trace data-draw d={trace.d} />
            ))}
          </g>

          {/* Traveling electric blue pulse highlight along traces */}
          <g
            fill="none"
            stroke="#2D75C9"
            strokeWidth="3.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {CIRCUIT_TRACES.map((trace) => (
              <path
                key={`pulse-${trace.id}`}
                data-circuit-pulse
                d={trace.d}
                opacity={0}
              />
            ))}
          </g>

          {/* B. Terminal Circuit Nodes (hollow & solid) */}
          <g>
            {CIRCUIT_NODES.map((node, i) =>
              node.kind === 'solid' ? (
                <circle
                  key={i}
                  data-node
                  cx={node.cx}
                  cy={node.cy}
                  r={node.r}
                  fill="#0A1424"
                />
              ) : (
                <circle
                  key={i}
                  data-node
                  cx={node.cx}
                  cy={node.cy}
                  r={node.r}
                  fill="#FFFFFF"
                  stroke="#0A1424"
                  strokeWidth="2.8"
                />
              )
            )}
          </g>

          {/* C. Top & Bottom Right Cobalt Blue Diamond Bars */}
          <g>
            {DIAMOND_BARS.map((d, i) => (
              <path
                key={i}
                data-diamond-bar
                data-draw
                data-fill-target
                d={d}
                fill={`url(#${blueBarGradId})`}
                fillOpacity={0}
                stroke="#1457A6"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
            ))}
          </g>

          {/* D. Right Chevron (>) */}
          <path
            data-chevron
            data-draw
            data-fill-target
            d={CHEVRON_PATH}
            fill="#0A0D12"
            fillOpacity={0}
            stroke="#0A0D12"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />

          {/* Diagonal Vector Sheen Sweep clipped cleanly to bars + chevron */}
          <g clipPath={`url(#${barsClipId})`} pointerEvents="none">
            <polygon
              data-sheen
              points="-160,-40 -40,-40 120,680 0,680"
              fill={`url(#${sheenGradId})`}
              opacity={0}
            />
          </g>

          {/* E. "acm" Wordmark (Vector Glyph Paths) */}
          <g>
            {ACM_GLYPHS.map((g, i) => (
              <path
                key={`acm-${g.char}-${i}`}
                data-acm-glyph
                data-draw
                data-fill-target
                d={g.d}
                fill="#0A0D12"
                fillOpacity={0}
                stroke="#0A0D12"
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
            ))}
          </g>

          {/* F. "NMIET" Wordmark (Vector Glyph Paths) */}
          <g>
            {NMIET_GLYPHS.map((g, i) => (
              <path
                key={`nmiet-${g.char}-${i}`}
                data-nmiet-glyph
                data-draw
                data-fill-target
                d={g.d}
                fill="#0D4DA1"
                fillOpacity={0}
                stroke="#1457A6"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
            ))}
          </g>

          {/* G. Flanking Blue Horizontal Lines & "STUDENT CHAPTER" */}
          <g>
            {SUBTITLE_LINES.map((d, i) => (
              <path
                key={`subline-${i}`}
                data-subtitle-line
                data-draw
                d={d}
                fill="none"
                stroke="#0D4DA1"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
            ))}
            {SUBTITLE_GLYPHS.map((g, i) => (
              <path
                key={`sc-${g.char}-${i}`}
                data-subtitle-char
                d={g.d}
                fill="#0A0D12"
              />
            ))}
          </g>
        </g>
      </svg>
    </div>
  )
}
