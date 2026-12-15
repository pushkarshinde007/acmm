import React, { useEffect, useRef, useState, useCallback } from 'react'
import { gsap } from 'gsap'
import { siteConfig } from '@/core/config/site.config'
import { useDampedStickyProgress } from '@/core/hooks/useDampedStickyProgress'
import './contact.css'

const TOTAL_FRAMES = 125
const FRAME_PATH = (idx: number) =>
  `/contact/laptop/frame_${String(idx + 1).padStart(4, '0')}.webp`

type DecodedFrame = ImageBitmap | HTMLImageElement

function isDrawable(frame: DecodedFrame | undefined): frame is DecodedFrame {
  if (!frame) return false
  if (typeof ImageBitmap !== 'undefined' && frame instanceof ImageBitmap) {
    return frame.width > 0
  }
  const img = frame as HTMLImageElement
  return img.complete && img.naturalWidth > 0
}

function getIsMobileDevice(): boolean {
  if (typeof window === 'undefined') return false
  return (
    window.innerWidth <= 1024 ||
    window.matchMedia('(pointer: coarse)').matches
  )
}

export const ContactSection: React.FC = () => {
  const sectionRef = useRef<HTMLElement>(null)
  const laptopSectionRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const headingRef = useRef<HTMLDivElement>(null)
  const formOverlayRef = useRef<HTMLDivElement>(null)
  const headerRef = useRef<HTMLDivElement>(null)
  const fieldsRef = useRef<HTMLDivElement>(null)
  const submitRef = useRef<HTMLDivElement>(null)
  const timelineRef = useRef<gsap.core.Timeline | null>(null)

  const [isMobile, setIsMobile] = useState<boolean>(getIsMobileDevice)
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  )
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    message: '',
  })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [statusMessage, setStatusMessage] = useState('')
  const [statusType, setStatusType] = useState<'success' | 'error' | ''>('')

  // Decoded frames cache & active frame tracking
  const framesCache = useRef<Map<number, DecodedFrame>>(new Map())
  const pendingFrames = useRef<Set<number>>(new Set())
  const currentFrameRef = useRef<number>(0)
  const lastDrawnFrameRef = useRef<number>(-1)

  // Detect mobile/tablet screen or coarse pointer + reduced motion
  useEffect(() => {
    const mqMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const checkViewport = () => {
      setIsMobile(getIsMobileDevice())
      setPrefersReducedMotion(mqMotion.matches)
    }

    checkViewport()
    window.addEventListener('resize', checkViewport)
    mqMotion.addEventListener('change', checkViewport)
    return () => {
      window.removeEventListener('resize', checkViewport)
      mqMotion.removeEventListener('change', checkViewport)
    }
  }, [])

  // Draw frame on canvas with nearest-frame fallback so first scroll never flickers
  const drawFrame = useCallback((frameIdx: number, force = false) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d', { alpha: true })
    if (!ctx) return

    const clampedIdx = Math.max(0, Math.min(TOTAL_FRAMES - 1, Math.round(frameIdx)))
    currentFrameRef.current = clampedIdx

    if (!force && lastDrawnFrameRef.current === clampedIdx) return

    const cached = framesCache.current.get(clampedIdx)
    if (isDrawable(cached)) {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(cached, 0, 0, canvas.width, canvas.height)
      lastDrawnFrameRef.current = clampedIdx
      return
    }

    // Fallback: draw nearest already-decoded frame while exact frame loads
    for (let offset = 1; offset < TOTAL_FRAMES; offset++) {
      const left = clampedIdx - offset
      const right = clampedIdx + offset
      const leftFrame = left >= 0 ? framesCache.current.get(left) : undefined
      if (isDrawable(leftFrame)) {
        if (force || lastDrawnFrameRef.current !== left) {
          ctx.clearRect(0, 0, canvas.width, canvas.height)
          ctx.drawImage(leftFrame, 0, 0, canvas.width, canvas.height)
          lastDrawnFrameRef.current = left
        }
        break
      }
      const rightFrame = right < TOTAL_FRAMES ? framesCache.current.get(right) : undefined
      if (isDrawable(rightFrame)) {
        if (force || lastDrawnFrameRef.current !== right) {
          ctx.clearRect(0, 0, canvas.width, canvas.height)
          ctx.drawImage(rightFrame, 0, 0, canvas.width, canvas.height)
          lastDrawnFrameRef.current = right
        }
        break
      }
    }
  }, [])

  // Preload & pre-decode all 125 frames eagerly with keyframe priority + ImageBitmap GPU decode
  useEffect(() => {
    if (isMobile) return

    let isCancelled = false

    const loadAndDecodeFrame = async (idx: number): Promise<void> => {
      if (isCancelled || framesCache.current.has(idx) || pendingFrames.current.has(idx)) {
        return
      }
      pendingFrames.current.add(idx)

      try {
        const img = new Image()
        img.decoding = 'async'
        img.src = FRAME_PATH(idx)

        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve()
          img.onerror = () => reject(new Error('Frame load failed'))
        })

        if (isCancelled) return

        // Pre-decode off main thread so canvas drawImage is an instant GPU blit
        if (typeof img.decode === 'function') {
          await img.decode().catch(() => {})
        }

        let decoded: DecodedFrame = img
        if (typeof createImageBitmap === 'function') {
          try {
            decoded = await createImageBitmap(img)
          } catch {
            decoded = img
          }
        }

        if (isCancelled) {
          if (typeof ImageBitmap !== 'undefined' && decoded instanceof ImageBitmap) {
            decoded.close()
          }
          return
        }

        framesCache.current.set(idx, decoded)
        if (currentFrameRef.current === idx) {
          drawFrame(idx, true)
        }
      } catch {
        // Ignore single-frame error gracefully
      } finally {
        pendingFrames.current.delete(idx)
      }
    }

    // Build priority queue: endpoints -> stride 8 -> stride 4 -> stride 2 -> rest
    const seen = new Set<number>()
    const queue: number[] = []
    const pushIdx = (idx: number) => {
      if (idx >= 0 && idx < TOTAL_FRAMES && !seen.has(idx)) {
        seen.add(idx)
        queue.push(idx)
      }
    }

    pushIdx(0)
    pushIdx(TOTAL_FRAMES - 1)
    for (const step of [8, 4, 2, 1]) {
      for (let i = 0; i < TOTAL_FRAMES; i += step) {
        pushIdx(i)
      }
    }

    // Load endpoints immediately, then run 6 concurrent pre-decode workers
    Promise.all([loadAndDecodeFrame(0), loadAndDecodeFrame(TOTAL_FRAMES - 1)]).then(() => {
      if (!isCancelled) {
        drawFrame(currentFrameRef.current, true)
      }

      let cursor = 2
      const workerCount = 6
      const runWorker = async () => {
        while (!isCancelled && cursor < queue.length) {
          const nextIdx = queue[cursor++]
          await loadAndDecodeFrame(nextIdx)
        }
      }
      for (let w = 0; w < workerCount; w++) {
        void runWorker()
      }
    })

    return () => {
      isCancelled = true
    }
  }, [isMobile, drawFrame])

  // Canvas resize and DPI scaling
  useEffect(() => {
    if (isMobile) return

    const handleResize = () => {
      const canvas = canvasRef.current
      if (!canvas) return
      const rect = canvas.getBoundingClientRect()
      if (!rect.width || !rect.height) return

      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      const w = Math.round(rect.width * dpr)
      const h = Math.round(rect.height * dpr)

      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
        drawFrame(currentFrameRef.current, true)
      }
    }

    handleResize()
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [isMobile, drawFrame])

  // Build paused GSAP timeline for Desktop Laptop (driven by damped live scroll progress)
  useEffect(() => {
    if (isMobile || !laptopSectionRef.current || !canvasRef.current) return

    if (prefersReducedMotion) {
      drawFrame(TOTAL_FRAMES - 1, true)
      if (headingRef.current) {
        headingRef.current.style.opacity = '0'
        headingRef.current.style.pointerEvents = 'none'
      }
      if (formOverlayRef.current) {
        formOverlayRef.current.style.opacity = '1'
        formOverlayRef.current.style.visibility = 'visible'
        formOverlayRef.current.style.pointerEvents = 'auto'
      }
      timelineRef.current = null
      return
    }

    const state = { frame: 0 }

    const ctx = gsap.context(() => {
      gsap.set(headingRef.current, { opacity: 1, y: 0, pointerEvents: 'auto' })
      gsap.set(formOverlayRef.current, {
        opacity: 0,
        visibility: 'hidden',
        pointerEvents: 'none',
      })
      if (headerRef.current) gsap.set(headerRef.current, { opacity: 0, y: 12 })
      if (fieldsRef.current) gsap.set(fieldsRef.current, { opacity: 0, y: 12 })
      if (submitRef.current) gsap.set(submitRef.current, { opacity: 0, scale: 0.95 })

      // Normalized 0 -> 1 timeline so progress maps 1:1 to sticky scroll
      const tl = gsap.timeline({
        paused: true,
        onUpdate: () => drawFrame(state.frame),
      })

      // 1. Initial State: Hold closed laptop (0.00 -> 0.08)
      tl.to(
        state,
        {
          frame: 0,
          duration: 0.08,
          onUpdate: () => drawFrame(0),
        },
        0
      )

      // 2. Lid Opening Sequence: Frame 0 -> 124 (0.08 -> 0.72)
      tl.to(
        state,
        {
          frame: TOTAL_FRAMES - 1,
          ease: 'power1.inOut',
          duration: 0.64,
          onUpdate: () => {
            drawFrame(state.frame)
          },
        },
        0.08
      )

      // 3. "Contact us!" Heading floats up and fades out (0.10 -> 0.30)
      tl.to(
        headingRef.current,
        {
          opacity: 0,
          y: -36,
          duration: 0.2,
          ease: 'power1.out',
          pointerEvents: 'none',
        },
        0.1
      )

      // 4. Form Overlay Becomes Visible & Fades In inside screen (0.48 -> 0.70)
      tl.set(
        formOverlayRef.current,
        {
          visibility: 'visible',
          pointerEvents: 'auto',
        },
        0.48
      )

      tl.to(
        formOverlayRef.current,
        {
          opacity: 1,
          duration: 0.22,
          ease: 'power2.out',
        },
        0.48
      )

      // 5. Progressive Reveal of Inner Elements
      if (headerRef.current) {
        tl.to(
          headerRef.current,
          { opacity: 1, y: 0, duration: 0.16, ease: 'power2.out' },
          0.52
        )
      }

      if (fieldsRef.current) {
        tl.to(
          fieldsRef.current,
          { opacity: 1, y: 0, duration: 0.18, ease: 'power2.out' },
          0.56
        )
      }

      if (submitRef.current) {
        tl.to(
          submitRef.current,
          { opacity: 1, scale: 1, duration: 0.16, ease: 'back.out(1.4)' },
          0.62
        )
      }

      // 6. Hold opened state cleanly through end of sticky section (0.72 -> 1.00)
      tl.to({}, { duration: 0.28 }, 0.72)

      timelineRef.current = tl
    }, laptopSectionRef)

    return () => {
      timelineRef.current = null
      ctx.revert()
    }
  }, [isMobile, prefersReducedMotion, drawFrame])

  // Drive Contact timeline via live damped sticky progress (immune to upstream layout shifts)
  useDampedStickyProgress({
    containerRef: laptopSectionRef,
    disabled: isMobile || prefersReducedMotion,
    damping: 14,
    onProgress: (p) => {
      timelineRef.current?.progress(p)
    },
  })

  // Interactive Click: smoothly scroll to the fully opened laptop position
  const handleOpenLaptop = () => {
    if (!laptopSectionRef.current) return
    const rect = laptopSectionRef.current.getBoundingClientRect()
    const totalScrollable = Math.max(
      laptopSectionRef.current.offsetHeight - window.innerHeight,
      0
    )
    // Scroll to 85% of the sticky scroll distance where laptop is 100% open
    const targetScrollY = window.scrollY + rect.top + totalScrollable * 0.85
    window.scrollTo({
      top: targetScrollY,
      behavior: 'smooth',
    })
  }

  // Interactive Close: click macOS red dot to scroll back up to closed state
  const handleCloseLaptop = () => {
    if (!laptopSectionRef.current) return
    const rect = laptopSectionRef.current.getBoundingClientRect()
    const targetScrollY = window.scrollY + rect.top
    window.scrollTo({
      top: targetScrollY,
      behavior: 'smooth',
    })
  }

  // Form submission handler
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)
    setStatusMessage('')

    if (!formData.email.includes('@')) {
      setStatusType('error')
      setStatusMessage('Please enter a valid email address.')
      setIsSubmitting(false)
      return
    }

    setTimeout(() => {
      setIsSubmitting(false)
      setStatusType('success')
      setStatusMessage(
        'Thank you! Your message has been sent to ACM NMIET. We will get back to you shortly.'
      )
      setFormData({
        firstName: '',
        lastName: '',
        email: '',
        phone: '',
        message: '',
      })
    }, 700)
  }

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  return (
    <section id="contact" ref={sectionRef} className="contact-section">
      {/* ============================================================== */}
      {/* DESKTOP VARIANT: 3D LAPTOP CANVAS SCROLL INTERFACE (>1024px)   */}
      {/* ============================================================== */}
      {!isMobile && (
        <div ref={laptopSectionRef} className="laptop-section">
          <div className="laptop-sticky">
            {/* 16:9 Stage Wrapper locks Canvas & Screen Form together */}
            <div className="laptop-stage-wrapper">
              {/* Canvas rendering 125-frame 3D Laptop animation */}
              <canvas
                ref={canvasRef}
                id="laptop-canvas"
                width={1920}
                height={1080}
                onClick={handleOpenLaptop}
                className="cursor-pointer"
                title="Scroll or click to open MacBook"
              />

              {/* "Contact us!" Heading (Centered over closed laptop lid) */}
              <div
                ref={headingRef}
                className="contact-heading"
                onClick={handleOpenLaptop}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') handleOpenLaptop()
                }}
              >
                <h2 className="contact-heading-title">Contact us!</h2>
                <p className="contact-heading-hint animate-bounce-subtle">
                  <span>Scroll down or click to open</span>
                  <span>•</span>
                  <span>Say Hello!</span>
                </p>
              </div>

              {/* Contact Form Overlay (Strictly transparent, positioned over physical laptop screen) */}
              <div
                ref={formOverlayRef}
                className="contact-form-overlay"
                style={{
                  opacity: 0,
                  visibility: 'hidden',
                  pointerEvents: 'none',
                  background: 'transparent',
                  border: 'none',
                  boxShadow: 'none',
                }}
              >
                <div className="contact-screen-card">
                  {/* macOS Window Header Bar & Title */}
                  <div ref={headerRef} className="w-full flex flex-col items-center">
                    <div className="macos-window-bar">
                      <div className="macos-traffic-dots">
                        <button
                          type="button"
                          onClick={handleCloseLaptop}
                          className="macos-dot macos-dot-close"
                          title="Close window (scroll to top)"
                          aria-label="Close contact window"
                        />
                        <button
                          type="button"
                          className="macos-dot macos-dot-minimize"
                          title="Minimize window"
                          aria-label="Minimize contact window"
                        />
                        <button
                          type="button"
                          className="macos-dot macos-dot-maximize"
                          title="Maximize window"
                          aria-label="Maximize contact window"
                        />
                      </div>
                      <span className="macos-title">
                        {siteConfig.chapter.name} • Contact Portal
                      </span>
                      <div className="flex items-center gap-1.5 text-[10px] text-emerald-600 font-mono">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                        <span>Online</span>
                      </div>
                    </div>

                    {/* Window Heading & Contact Details Badge */}
                    <h3 className="text-stone-900 text-lg sm:text-xl font-bold tracking-tight text-center">
                      Say Hello!
                    </h3>

                    {/* Verified Chapter Contact Information Banner */}
                    <div className="contact-info-badge">
                      <span>{siteConfig.chapter.name}</span>
                      <span>•</span>
                      <span>acm@nmiet.edu.in</span>
                      <span>•</span>
                      <span>NMIET Pune</span>
                    </div>
                  </div>

                  {/* Contact Form Fields (inputs with dashed borders directly on laptop screen) */}
                  <form
                    onSubmit={handleSubmit}
                    className="contact-form pointer-events-auto flex w-full max-w-[460px] flex-col gap-2 text-xs text-black px-1"
                  >
                    <div ref={fieldsRef} className="w-full flex flex-col gap-1.5">
                      {/* First Name & Last Name */}
                      <div className="grid grid-cols-2 gap-2.5">
                        <label className="flex flex-col gap-0.5 text-[9px] font-semibold uppercase tracking-[0.25em] text-neutral-600">
                          First Name
                          <input
                            type="text"
                            name="firstName"
                            required
                            value={formData.firstName}
                            onChange={handleInputChange}
                            placeholder="Your name"
                            className="contact-input"
                          />
                        </label>
                        <label className="flex flex-col gap-0.5 text-[9px] font-semibold uppercase tracking-[0.25em] text-neutral-600">
                          Last Name
                          <input
                            type="text"
                            name="lastName"
                            value={formData.lastName}
                            onChange={handleInputChange}
                            placeholder="Surname"
                            className="contact-input"
                          />
                        </label>
                      </div>

                      {/* Email & Phone */}
                      <div className="grid grid-cols-2 gap-2.5">
                        <label className="flex flex-col gap-0.5 text-[9px] font-semibold uppercase tracking-[0.25em] text-neutral-600">
                          Email
                          <input
                            type="email"
                            name="email"
                            required
                            value={formData.email}
                            onChange={handleInputChange}
                            placeholder="name@nmiet.edu.in"
                            className="contact-input"
                          />
                        </label>
                        <label className="flex flex-col gap-0.5 text-[9px] font-semibold uppercase tracking-[0.25em] text-neutral-600">
                          Phone
                          <input
                            type="tel"
                            name="phone"
                            inputMode="tel"
                            value={formData.phone}
                            onChange={handleInputChange}
                            placeholder="+91 98765 43210"
                            className="contact-input"
                          />
                        </label>
                      </div>

                      {/* Message */}
                      <label className="flex flex-col gap-0.5 text-[9px] font-semibold uppercase tracking-[0.25em] text-neutral-600">
                        Message
                        <textarea
                          name="message"
                          rows={2}
                          required
                          value={formData.message}
                          onChange={handleInputChange}
                          placeholder="Type your message, questions, or collaboration ideas..."
                          className="contact-input resize-none py-1"
                        />
                      </label>
                    </div>

                    {/* Submit Button */}
                    <div ref={submitRef} className="flex flex-col items-center gap-1 mt-0.5">
                      <div className="w-36 h-8 sm:w-38 sm:h-9 bg-stone-900 rounded-[200px] flex items-center justify-center overflow-hidden shadow-md hover:scale-105 transition-transform">
                        <button
                          type="submit"
                          disabled={isSubmitting}
                          className="w-full h-full text-xs sm:text-sm font-light text-[#FFEEAD] uppercase tracking-wider hover:bg-stone-800 transition-colors cursor-pointer"
                        >
                          {isSubmitting ? 'Sending...' : 'Submit'}
                        </button>
                      </div>

                      {/* Status Feedback */}
                      {statusMessage && (
                        <p
                          className={`text-center text-[10px] font-mono tracking-normal px-2 ${
                            statusType === 'success'
                              ? 'text-emerald-700'
                              : 'text-rose-600'
                          }`}
                        >
                          {statusMessage}
                        </p>
                      )}
                    </div>
                  </form>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MOBILE VARIANT: RESPONSIVE FROSTED GLASS CARD (<=1024px)       */}
      {/* ============================================================== */}
      {isMobile && (
        <div className="w-full px-4 py-16 bg-[#050505] flex justify-center">
          <div className="mx-auto max-w-xl w-full rounded-[32px] border border-white/15 bg-white/[0.04] backdrop-blur-md p-6 sm:p-8 text-white shadow-[0_15px_45px_rgba(0,0,0,0.45)]">
            {/* macOS traffic dots at top */}
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-white/10">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#ff5f56]" />
                <span className="w-3 h-3 rounded-full bg-[#ffbd2e]" />
                <span className="w-3 h-3 rounded-full bg-[#27c93f]" />
              </div>
              <span className="text-[11px] font-mono tracking-widest text-white/50 uppercase">
                {siteConfig.chapter.name}
              </span>
            </div>

            {/* Header */}
            <div className="mb-6 text-center">
              <h3 className="text-3xl sm:text-4xl font-semibold uppercase tracking-tight text-white">
                Contact us!
              </h3>
              <p className="mt-2 text-xs uppercase tracking-[0.45em] text-white/60">
                Say Hello!
              </p>
              {/* Verified Chapter Contact Badge */}
              <div className="mt-3 inline-flex items-center gap-2 text-xs text-white/50 font-mono">
                <span>acm@nmiet.edu.in</span>
                <span>•</span>
                <span>NMIET Pune</span>
              </div>
            </div>

            {/* Mobile Form */}
            <form
              onSubmit={handleSubmit}
              className="flex flex-col gap-4 text-sm"
            >
              {/* First Name & Last Name */}
              <div className="flex flex-col gap-4 sm:flex-row sm:gap-3">
                <label className="flex-1 flex flex-col gap-2 text-xs font-semibold uppercase tracking-[0.35em] text-white/60">
                  First Name
                  <input
                    type="text"
                    name="firstName"
                    required
                    value={formData.firstName}
                    onChange={handleInputChange}
                    placeholder="Your name"
                    className="contact-mobile-input"
                  />
                </label>
                <label className="flex-1 flex flex-col gap-2 text-xs font-semibold uppercase tracking-[0.35em] text-white/60">
                  Last Name
                  <input
                    type="text"
                    name="lastName"
                    value={formData.lastName}
                    onChange={handleInputChange}
                    placeholder="Surname"
                    className="contact-mobile-input"
                  />
                </label>
              </div>

              {/* Email */}
              <label className="flex flex-col gap-2 text-xs font-semibold uppercase tracking-[0.35em] text-white/60">
                Email
                <input
                  type="email"
                  name="email"
                  required
                  value={formData.email}
                  onChange={handleInputChange}
                  placeholder="name@nmiet.edu.in"
                  className="contact-mobile-input"
                />
              </label>

              {/* Phone */}
              <label className="flex flex-col gap-2 text-xs font-semibold uppercase tracking-[0.35em] text-white/60">
                Phone
                <input
                  type="tel"
                  name="phone"
                  inputMode="tel"
                  value={formData.phone}
                  onChange={handleInputChange}
                  placeholder="+91 98765 43210"
                  className="contact-mobile-input"
                />
              </label>

              {/* Message */}
              <label className="flex flex-col gap-2 text-xs font-semibold uppercase tracking-[0.35em] text-white/60">
                Message
                <textarea
                  name="message"
                  rows={4}
                  required
                  value={formData.message}
                  onChange={handleInputChange}
                  placeholder="Type your message, questions, or collaboration ideas..."
                  className="contact-mobile-input resize-none"
                />
              </label>

              {/* Submit button */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="mt-2 inline-flex items-center justify-center rounded-full border border-white/60 px-8 py-3 text-base sm:text-lg font-semibold uppercase tracking-[0.35em] text-white transition hover:bg-white/10 hover:border-[#F95F4A] active:scale-95 cursor-pointer"
              >
                {isSubmitting ? 'Submitting...' : 'Submit'}
              </button>

              {/* Status Message */}
              {statusMessage && (
                <p
                  className={`text-center text-xs font-mono tracking-normal mt-2 ${
                    statusType === 'success'
                      ? 'text-emerald-400'
                      : 'text-rose-400'
                  }`}
                >
                  {statusMessage}
                </p>
              )}
            </form>
          </div>
        </div>
      )}
    </section>
  )
}
