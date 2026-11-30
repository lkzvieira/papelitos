import { useEffect, useState } from "react"
import media from "./nosleepMedia"

export type AwakeStatus = "on" | "off"

/*
  Keeps the TV screen from sleeping.
  TV browsers only start a video (and often only grant a wake lock) right after a click
  or remote-control key press. So this lives at module level and survives route changes:
  the "Create room on this screen" click primes it before the TV page even opens.
  1. Screen Wake Lock API, re-requested whenever the system drops it.
  2. A small looping video, always on. Some TV browsers pause hidden videos, so it is
     real-sized (but visually covered by the page corner) rather than 1px / opacity 0.
*/

let status: AwakeStatus = "off"
let lock: any = null
let video: HTMLVideoElement | null = null
let started = false
const listeners = new Set<(s: AwakeStatus) => void>()

function setStatus(s: AwakeStatus) {
  status = s
  listeners.forEach((f) => f(s))
}

function ensureVideo() {
  if (video) return video
  const v = document.createElement("video")
  v.muted = true
  v.loop = true
  v.playsInline = true
  v.setAttribute("playsinline", "")
  v.setAttribute("muted", "")
  v.setAttribute("aria-hidden", "true")
  Object.assign(v.style, {
    position: "fixed", width: "16px", height: "16px", bottom: "0", left: "0",
    opacity: "0.01", pointerEvents: "none", zIndex: "0",
  })
  for (const [type, src] of [["webm", media.webm], ["mp4", media.mp4]] as const) {
    const s = document.createElement("source")
    s.src = src
    s.type = `video/${type}`
    v.appendChild(s)
  }
  document.body.appendChild(v)
  video = v
  return v
}

async function playVideo() {
  try {
    await ensureVideo().play()
    return true
  } catch {
    return false // needs a click / key press first
  }
}

async function requestLock() {
  const nav = navigator as any
  if (lock && !lock.released) return true
  if (!nav.wakeLock?.request) return false
  try {
    lock = await nav.wakeLock.request("screen")
    lock.addEventListener?.("release", () => {
      lock = null
      setTimeout(acquire, 1000)
    })
    return true
  } catch {
    return false
  }
}

/** Try everything. Call it straight from a click / key handler when possible. */
export async function acquire() {
  if (document.visibilityState !== "visible") return
  // Start the video first, synchronously inside the gesture, then the lock.
  const v = playVideo()
  const l = requestLock()
  const [okV, okL] = await Promise.all([v, l])
  setStatus(okV || okL ? "on" : "off")
}

/** Call from the click that leads to the TV screen ("Create room on this screen"). */
export function primeKeepAwake() {
  acquire()
  start()
}

function start() {
  if (started) return
  started = true
  const onGesture = () => acquire()
  document.addEventListener("visibilitychange", onGesture)
  // Any click or remote key press anywhere on the page counts.
  document.addEventListener("pointerdown", onGesture, true)
  document.addEventListener("click", onGesture, true)
  document.addEventListener("keydown", onGesture, true)
  setInterval(() => {
    if (video && video.paused) video.play().catch(() => {})
    acquire()
  }, 15_000)
}

export function useKeepAwake(): { status: AwakeStatus; retry: () => void } {
  const [s, set] = useState(status)
  useEffect(() => {
    listeners.add(set)
    start()
    acquire()
    return () => { listeners.delete(set) }
  }, [])
  return { status: s, retry: () => { acquire() } }
}
