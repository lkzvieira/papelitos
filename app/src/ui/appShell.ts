import { useEffect } from "react"

/**
 * Makes the phone pages hold still, like an app: the page itself never scrolls, stretches or pulls to refresh.
 * What scrolls is #root, and only when a screen really doesn't fit (or the keyboard is open).
 * Styles: html.app-lock in clay.css.
 */
export function useAppLock(on: boolean) {
  useEffect(() => {
    if (!on || !matchMedia("(pointer: coarse)").matches) return
    const html = document.documentElement
    const vv = window.visualViewport
    html.classList.add("app-lock")

    // The keyboard only shrinks the visual viewport, so the page follows that height.
    const fit = () => {
      if (!vv || vv.scale > 1.01) return // zoomed in: leave the page alone
      html.style.setProperty("--app-h", `${Math.round(vv.height)}px`)
      scrollTo(0, 0) // iPhone slides the whole page up when the keyboard opens
      const el = document.activeElement
      if (el instanceof HTMLInputElement && innerHeight - vv.height > 120) {
        requestAnimationFrame(() => {
          el.scrollIntoView({ block: "center" })
          scrollTo(0, 0)
        })
      }
    }
    // iPhone still stretches a page with nothing to scroll: stop the drag unless it's inside a list that scrolls.
    const hold = (e: TouchEvent) => {
      if (e.touches.length > 1 || (vv && vv.scale > 1.01) || !e.cancelable) return
      for (let el = e.target as Element | null; el && el !== document.body; el = el.parentElement)
        if (
          (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) ||
          (el.scrollWidth > el.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(el).overflowX))
        ) return
      e.preventDefault()
    }
    // Turning the phone: start again from the top-left, so nothing stays shifted sideways.
    const turned = () => {
      fit()
      document.querySelectorAll<HTMLElement>("#root, .demo-stage").forEach((el) => { el.scrollLeft = 0 })
    }
    fit()
    vv?.addEventListener("resize", fit)
    addEventListener("orientationchange", turned)
    document.addEventListener("focusout", fit)
    document.addEventListener("touchmove", hold, { passive: false })
    return () => {
      vv?.removeEventListener("resize", fit)
      removeEventListener("orientationchange", turned)
      document.removeEventListener("focusout", fit)
      document.removeEventListener("touchmove", hold)
      html.classList.remove("app-lock")
      html.style.removeProperty("--app-h")
    }
  }, [on])
}

/** Android: hides the browser bars. Must run inside a tap. iPhones don't allow it, and the installed app has no bars. */
export function goFullscreen() {
  if (!/Android/i.test(navigator.userAgent) || !location.hash.startsWith("#/play")) return
  if (document.fullscreenElement || matchMedia("(display-mode: standalone)").matches) return
  document.documentElement.requestFullscreen?.({ navigationUI: "hide" }).catch(() => {})
}
