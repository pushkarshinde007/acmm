import React, { useCallback, useEffect, useRef, useState } from 'react'
import { IntroSvgAnimation } from './IntroSvgAnimation'

interface VideoLoaderProps {
  onComplete?: () => void
  durationSeconds?: number
}

export const VideoLoader: React.FC<VideoLoaderProps> = ({
  onComplete,
  durationSeconds = 5,
}) => {
  // If user already saw the intro animation in this session or refreshed on a specific section (#events, #domains, etc.), don't block
  const alreadySeen =
    typeof window !== 'undefined' &&
    (sessionStorage.getItem('acm_video_intro_seen') === 'true' ||
      window.location.hash.length > 1)

  const [isVisible, setIsVisible] = useState(!alreadySeen)
  const [isFadingOut, setIsFadingOut] = useState(false)
  const completedRef = useRef(false)
  const fadeOutTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const finishTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const skipTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const completeOnce = useCallback(() => {
    if (completedRef.current) return
    completedRef.current = true
    setIsVisible(false)
    onComplete?.()
  }, [onComplete])

  const handleSkip = useCallback(() => {
    if (completedRef.current) return
    sessionStorage.setItem('acm_video_intro_seen', 'true')
    if (fadeOutTimerRef.current) clearTimeout(fadeOutTimerRef.current)
    if (finishTimerRef.current) clearTimeout(finishTimerRef.current)
    setIsFadingOut(true)
    skipTimerRef.current = setTimeout(() => {
      completeOnce()
    }, 400)
  }, [completeOnce])

  useEffect(() => {
    if (alreadySeen) {
      completeOnce()
      return
    }

    sessionStorage.setItem('acm_video_intro_seen', 'true')

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
        handleSkip()
      }
    }
    window.addEventListener('keydown', handleKeyDown)

    // Begin fade-out 700ms before total duration
    const fadeOutDelay = Math.max(durationSeconds * 1000 - 700, 1000)
    fadeOutTimerRef.current = setTimeout(() => {
      setIsFadingOut(true)
    }, fadeOutDelay)

    // Complete loader
    finishTimerRef.current = setTimeout(() => {
      completeOnce()
    }, durationSeconds * 1000)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      if (fadeOutTimerRef.current) clearTimeout(fadeOutTimerRef.current)
      if (finishTimerRef.current) clearTimeout(finishTimerRef.current)
      if (skipTimerRef.current) clearTimeout(skipTimerRef.current)
    }
  }, [alreadySeen, completeOnce, durationSeconds, handleSkip])

  if (!isVisible) return null

  return (
    <aside
      aria-label="Welcome Introduction Animation"
      className={`fixed inset-0 z-[9999] flex items-center justify-center bg-[#FAF7EF] overflow-hidden transition-all duration-700 ease-out select-none ${
        isFadingOut ? 'opacity-0 pointer-events-none scale-[1.02]' : 'opacity-100 scale-100'
      }`}
    >
      {/* 1. Fullscreen High-Precision Vector SVG Intro Animation */}
      <div className="relative w-full h-full flex items-center justify-center">
        <IntroSvgAnimation durationSeconds={durationSeconds} />

        {/* Soft edge ambient blend to ensure seamless ivory transition */}
        <div className="absolute inset-0 pointer-events-none bg-gradient-to-t from-[#FAF7EF]/25 via-transparent to-[#FAF7EF]/15" />
      </div>

      {/* 2. Minimal Subtle Skip Button (Accessible and non-intrusive) */}
      <button
        onClick={handleSkip}
        className="absolute top-6 right-6 z-20 px-3.5 py-1.5 rounded-full bg-[#FAF7EF]/85 hover:bg-[#FAF7EF] text-[#071B34] text-xs font-mono font-medium tracking-wider uppercase border border-[#071B34]/15 shadow-sm backdrop-blur-sm transition-all duration-300 hover:scale-105 active:scale-95"
        aria-label="Skip introductory vector animation"
      >
        Skip →
      </button>
    </aside>
  )
}
