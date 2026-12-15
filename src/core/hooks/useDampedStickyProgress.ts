import { useEffect, useRef } from 'react'

interface UseDampedStickyProgressOptions {
  /** Scroll container element whose height exceeds 100vh and wraps a position:sticky child */
  containerRef: React.RefObject<HTMLElement | null>
  /** Callback invoked whenever smoothed progress [0..1] updates */
  onProgress: (progress: number) => void
  /** Exponential damping speed (higher = snappier, lower = softer). Default: 14 */
  damping?: number
  /** Disable listener and animation loop */
  disabled?: boolean
}

/**
 * Computes live sticky scroll progress from `getBoundingClientRect()` (immune to
 * upstream lazy-image height shifts) and drives an exponentially damped RAF loop
 * so mouse-wheel steps and fast first-time scrolls scrub smoothly.
 */
export function useDampedStickyProgress({
  containerRef,
  onProgress,
  damping = 14,
  disabled = false,
}: UseDampedStickyProgressOptions) {
  const onProgressRef = useRef(onProgress)
  useEffect(() => {
    onProgressRef.current = onProgress
  }, [onProgress])

  useEffect(() => {
    const el = containerRef.current
    if (disabled || !el) return

    let rafId = 0
    let isRunning = false
    let current = 0
    let target = 0
    let lastTime = 0
    let lastEmitted = -1

    const measureTarget = () => {
      const rect = el.getBoundingClientRect()
      const totalScrollable = rect.height - window.innerHeight
      if (totalScrollable <= 0) return 0
      return Math.min(1, Math.max(0, -rect.top / totalScrollable))
    }

    const emit = (value: number, force = false) => {
      if (force || Math.abs(value - lastEmitted) > 0.00015 || value === 0 || value === 1) {
        lastEmitted = value
        onProgressRef.current(value)
      }
    }

    const tick = (now: number) => {
      const dt = lastTime ? Math.min((now - lastTime) / 1000, 0.05) : 1 / 60
      lastTime = now

      target = measureTarget()
      const diff = target - current

      if (Math.abs(diff) <= 0.0002) {
        current = target
        emit(current, true)
        isRunning = false
        lastTime = 0
        return
      }

      const alpha = 1 - Math.exp(-damping * dt)
      current += diff * alpha
      emit(current)
      rafId = requestAnimationFrame(tick)
    }

    const startLoop = () => {
      target = measureTarget()
      if (!isRunning) {
        isRunning = true
        lastTime = 0
        rafId = requestAnimationFrame(tick)
      }
    }

    // Immediate initial sync (no slow ease from 0 if page opens mid-section)
    target = measureTarget()
    current = target
    emit(current, true)

    const handleScroll = () => startLoop()
    const handleResize = () => {
      target = measureTarget()
      current = target
      emit(current, true)
    }

    window.addEventListener('scroll', handleScroll, { passive: true })
    window.addEventListener('resize', handleResize, { passive: true })

    let ro: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => startLoop())
      ro.observe(el)
    }

    return () => {
      window.removeEventListener('scroll', handleScroll)
      window.removeEventListener('resize', handleResize)
      ro?.disconnect()
      if (rafId) cancelAnimationFrame(rafId)
    }
  }, [containerRef, damping, disabled])
}
