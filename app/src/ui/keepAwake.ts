import { useCallback, useEffect, useRef, useState } from "react"
import media from "./nosleepMedia"

export type AwakeStatus = "on" | "off"

/**
 * Keeps the TV screen from sleeping.
 * 1. Screen Wake Lock API, re-requested whenever the system drops it.
 * 2. Fallback: a tiny silent looping video (works where the API is missing or refused).
 * It retries every 20 s and on any tap, and reports whether it is currently holding.
 */
export function useKeepAwake(): { status: AwakeStatus; retry: () => void } {
  const [status, setStatus] = useState<AwakeStatus>("off")
  const lock = useRef<any>(null)
  const video = useRef<HTMLVideoElement | null>(null)

  const playVideo = useCallback(async () => {
    if (!video.current) {
      const v = document.createElement("video")
      v.muted = true
      v.loop = true
      v.playsInline = true
      v.setAttribute("playsinline", "")
      v.setAttribute("aria-hidden", "true")
      Object.assign(v.style, { position: "fixed", width: "1px", height: "1px", opacity: "0", pointerEvents: "none", bottom: "0", left: "0" })
      for (const [type, src] of [["webm", media.webm], ["mp4", media.mp4]] as const) {
        const s = document.createElement("source")
        s.src = src
        s.type = `video/${type}`
        v.appendChild(s)
      }
      document.body.appendChild(v)
      video.current = v
    }
    try {
      await video.current.play()
      return true
    } catch {
      return false // usually needs a tap first
    }
  }, [])

  const acquire = useCallback(async () => {
    if (document.visibilityState !== "visible") return
    const nav = navigator as any
    if (lock.current && !lock.current.released) {
      setStatus("on")
      return
    }
    if (nav.wakeLock?.request) {
      try {
        const l = await nav.wakeLock.request("screen")
        lock.current = l
        l.addEventListener?.("release", () => {
          lock.current = null
          setStatus("off")
          setTimeout(acquire, 1000)
        })
        setStatus("on")
        return
      } catch {
        /* refused (battery saver, not focused…): use the video */
      }
    }
    setStatus((await playVideo()) ? "on" : "off")
  }, [playVideo])

  useEffect(() => {
    acquire()
    const onVisible = () => acquire()
    const onGesture = () => acquire()
    document.addEventListener("visibilitychange", onVisible)
    document.addEventListener("pointerdown", onGesture)
    document.addEventListener("keydown", onGesture)
    const id = setInterval(() => {
      acquire()
      // Nudge the fallback video in case the browser paused it.
      if (video.current && video.current.paused) video.current.play().catch(() => {})
    }, 20_000)
    return () => {
      clearInterval(id)
      document.removeEventListener("visibilitychange", onVisible)
      document.removeEventListener("pointerdown", onGesture)
      document.removeEventListener("keydown", onGesture)
      lock.current?.release?.()
      lock.current = null
      video.current?.remove()
      video.current = null
    }
  }, [acquire])

  return { status, retry: acquire }
}
