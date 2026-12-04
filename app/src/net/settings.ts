import { useEffect, useState } from "react"
import { onlineAvailable, supabase } from "./client"

/** App-wide switches the admin controls (Admin > Testes). */
export interface AppSettings {
  /** Show the demo ("Testar a demo") on the home screen and allow #/demo. */
  demoEnabled: boolean
}

let cache: Promise<AppSettings> | null = null

/**
 * Reads the switches once per page load. Without a server (local demo build) everything is on.
 * If the server can't be reached the demo stays hidden: the point of the switch is to keep it
 * away from testers, and without the server the game doesn't work anyway.
 */
export function loadAppSettings(): Promise<AppSettings> {
  if (!onlineAvailable) return Promise.resolve({ demoEnabled: true })
  cache ??= Promise.resolve(supabase().rpc("get_app_settings"))
    .then(({ data, error }) => {
      if (error) throw error
      const s = (data ?? {}) as Record<string, unknown>
      return { demoEnabled: s.demo_enabled !== false }
    })
    .catch(() => {
      cache = null
      return { demoEnabled: false }
    })
  return cache
}

/** null while loading. */
export function useAppSettings(): AppSettings | null {
  const [s, setS] = useState<AppSettings | null>(null)
  useEffect(() => {
    let alive = true
    loadAppSettings().then((v) => alive && setS(v))
    return () => { alive = false }
  }, [])
  return s
}

/** Admin only: changes a switch on the server; returns the new switches. */
export async function setAppSetting(key: "demo_enabled", value: boolean): Promise<AppSettings> {
  const { data, error } = await supabase().rpc("admin_set_setting", { p_key: key, p_value: value })
  if (error) throw error
  cache = null
  const s = (data ?? {}) as Record<string, unknown>
  return { demoEnabled: s.demo_enabled !== false }
}
