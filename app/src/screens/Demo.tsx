import { rich } from "../ui/icons"
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"
import { extrasOf, firstLetter, LIMITS, type Lang } from "../../../supabase/functions/_shared/engine"
import { dict } from "../i18n"
import { LocalHub } from "../net/client"
import { Avatar, AVATAR_KEYS } from "../ui/avatars"
import { PhoneScreen } from "./Phone"
import { TvScreen } from "./Tv"
import { SUGGESTIONS } from "../data/suggestions"

const SAMPLE = [
  "Pelé", "Titanic", "Pão de queijo", "Carnaval", "Harry Potter", "Big Ben", "Xuxa", "Bossa nova",
  "Caipirinha", "Torre Eiffel", "Michael Jackson", "Fusca", "Galinha pintadinha", "Avatar", "Saudade",
  "Rei Leão", "Ivete Sangalo", "Chuveiro", "Pastel de feira", "Tubarão", "Copa do Mundo", "Jacaré",
  "Anitta", "Novela", "Ronaldinho", "Feijoada", "Cristo Redentor", "Bob Esponja", "Ovo de Páscoa", "Samba",
]
const SAMPLE_EN = [
  "Beyoncé", "Titanic", "Fish and chips", "Big Ben", "Harry Potter", "Elvis", "Mr Bean", "Pizza",
  "The Beatles", "Eiffel Tower", "Michael Jackson", "Double-decker bus", "Shrek", "Avatar", "Queen",
  "The Lion King", "Taylor Swift", "Shower", "Sunday roast", "Jaws", "World Cup", "Crocodile",
  "Spider-Man", "Netflix", "David Beckham", "Tea", "Stonehenge", "SpongeBob", "Easter egg", "Karaoke",
]
// Up to 20 players, the real game's maximum (LIMITS.maxPlayers).
const NAMES = [
  "Ana", "Bia", "Caio", "Duda", "Edu", "Fê", "Gabi", "Hugo", "Iara", "João",
  "Kauã", "Lia", "Malu", "Nico", "Otávio", "Paula", "Rafa", "Sofia", "Téo", "Vivi",
].slice(0, LIMITS.maxPlayers)

export function Demo({ lang }: { lang: Lang }) {
  const L = dict(lang)
  const hub = useMemo(() => {
    const h = new LocalHub({ lang })
    NAMES.slice(0, 4).forEach((n, i) => h.dispatch(`p${i}`, { type: "join", name: n, avatar: AVATAR_KEYS[i] }))
    // Screenshot tests drive the demo build through this (never in the published site).
    if (import.meta.env.MODE === "demo") (window as any).__hub = h
    return h
  }, [])
  const version = useSyncExternalStore(
    (cb) => hub.conn("tv").subscribe(cb),
    () => hub.state.version
  )
  const [view, setView] = useState<string>("tv")
  // Switching between the TV and a player starts that screen from the top (on a phone the stage scrolls).
  const stageRef = useRef<HTMLDivElement>(null)
  useEffect(() => { stageRef.current?.scrollTo(0, 0) }, [view])
  const conns = useMemo(() => new Map<string, ReturnType<LocalHub["conn"]>>(), [])
  const connFor = (id: string) => {
    if (!conns.has(id)) conns.set(id, hub.conn(id))
    return conns.get(id)!
  }
  const s = hub.state
  void version

  const fillCards = () => {
    // The short sample lists first, then the "Me dá uma ideia" list, so 20 players × 10 papelitos never run out.
    const lang = s.settings.lang === "en" ? "en" : "pt"
    const shuffle = (a: string[]) => a.sort(() => Math.random() - 0.5)
    const sample = lang === "en" ? SAMPLE_EN : SAMPLE
    const more = SUGGESTIONS[lang].map((x) => x.text).filter((t) => !sample.includes(t))
    const pool = [...shuffle([...sample]), ...shuffle(more)]
    if (s.settings.mode === "letter" && s.settings.letter) {
      const l = s.settings.letter
      const own = pool.filter((w) => firstLetter(w) === l)
      const made = Array.from({ length: 40 }, (_, i) => `${l}${"aeiou"[i % 5]}papelito ${i + 1}`)
      pool.splice(0, pool.length, ...own, ...made)
    }
    for (const p of s.players) {
      const has = s.cards.some((c) => c.authorId === p.id)
      if (!has) hub.dispatch(p.id, { type: "submitCards", texts: pool.splice(0, s.settings.cardsPerPlayer) })
    }
  }
  const addPlayer = () => {
    const i = s.players.length
    if (i >= NAMES.length) return
    hub.dispatch(`p${i}`, { type: "join", name: NAMES[i], avatar: AVATAR_KEYS[i % AVATAR_KEYS.length] })
  }
  const fillRoom = () => {
    for (let i = s.players.length; i < NAMES.length; i++) {
      hub.dispatch(`p${i}`, { type: "join", name: NAMES[i], avatar: AVATAR_KEYS[i % AVATAR_KEYS.length] })
    }
  }
  const activeId = s.turn?.playerId

  // The phone frame is 390×800 px; on a short screen (a TV or laptop) it shrinks to fit the height.
  const phoneZoom = usePhoneZoom()
  return (
    <div className="demo">
      <div className="demo-bar">
        <span className="muted">{L.demoSeeAs}</span>
        <button className={`chip ${view === "tv" ? "on" : ""}`} onClick={() => setView("tv")}>📺 TV</button>
        {s.players.map((p) => (
          <button key={p.id} className={`chip ${view === p.id ? "on" : ""}`} onClick={() => setView(p.id)}>
            <Avatar id={p.avatar} size={22} /> {p.name}
            {p.id === activeId ? " 🎯" : ""}
          </button>
        ))}
        {s.phase === "lobby" && s.players.length < NAMES.length && (
          <>
            <button className="chip" onClick={addPlayer}>{L.addPlayer}</button>
            <button className="chip" onClick={fillRoom}>{L.fillRoom(NAMES.length)}</button>
          </>
        )}
        {s.phase === "lobby" && (
          <button className={`chip ${s.settings.mode === "letter" ? "on" : ""}`}
            onClick={() => hub.dispatch("tv", { type: "updateSettings", settings: s.settings.mode === "letter" ? { mode: "classic" } : { mode: "letter", letter: "?" } })}>
            {L.demoLetterMode}
          </button>
        )}
        {s.phase === "lobby" && (
          <button className={`chip ${s.settings.mode === "category" ? "on" : ""}`}
            onClick={() => hub.dispatch("tv", { type: "updateSettings", settings: { mode: s.settings.mode === "category" ? "classic" : "category" } })}>
            {L.demoCategoryMode}
          </button>
        )}
        {s.phase === "lobby" && (["steal", "golden", "curse"] as const).map((k) => {
          const x = extrasOf(s)
          return (
            <button key={k} className={`chip ${x[k] ? "on" : ""}`}
              onClick={() => hub.dispatch("tv", { type: "updateSettings", settings: { extras: { ...x, [k]: !x[k] } } })}>
              {rich(k === "steal" ? L.demoSteal : k === "golden" ? L.demoGolden : L.tagCurse)}
            </button>
          )
        })}
        {s.phase === "writing" && <button className="chip" onClick={fillCards}>{L.fillCards}</button>}
        {["turnReady", "ended"].includes(s.phase) && <button className="chip" onClick={() => hub.forceTie()}>{L.forceTie}</button>}
        <a className="chip" href="#/">{L.exit}</a>
      </div>
      <div ref={stageRef} className={`demo-stage ${view === "tv" ? "show-tv" : "show-phone"}`}>
        <div className="demo-tv">
          <TvScreen conn={connFor("tv")} joinUrl="" />
        </div>
        <div className="demo-phone" style={{ ["--dz" as string]: phoneZoom }}>
          <div className="device">
            {(() => {
              const id = view === "tv" ? activeId ?? s.hostId ?? "p0" : view
              return <PhoneScreen key={id} conn={connFor(id)} />
            })()}
          </div>
        </div>
      </div>
    </div>
  )
}

/** Scale for the demo's phone frame so it fits the window height (never bigger than 1). */
function usePhoneZoom() {
  const calc = () => Math.max(0.45, Math.min(1, (window.innerHeight - 48 - 32) / 800))
  const [z, setZ] = useState(calc)
  useEffect(() => {
    const on = () => setZ(calc())
    addEventListener("resize", on)
    return () => removeEventListener("resize", on)
  }, [])
  return z
}
