import { useEffect, useState } from "react"
import type { Lang } from "../../supabase/functions/_shared/engine"
import { errorMessage, guessLang, LangContext, saveLang, useT } from "./i18n"
import { connectOnline, type GameConn } from "./net/client"
import { Admin, AdminShell } from "./screens/Admin"
import { ResetPassword, resetLink } from "./screens/AdminReset"
import { Demo } from "./screens/Demo"
import { Home } from "./screens/Home"
import { PhoneScreen } from "./screens/Phone"
import { TvScreen } from "./screens/Tv"
import { Bowl } from "./ui/avatars"
import { errorCode } from "./ui/common"
import { RankingPage } from "./screens/RankingPage"
import { Connecting } from "./ui/Connecting"
import { useAppSettings, type AppSettings } from "./net/settings"
import { useAppLock } from "./ui/appShell"
import { FeedbackPage } from "./screens/FeedbackPage"

function useHash() {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const on = () => setHash(location.hash)
    addEventListener("hashchange", on)
    return () => removeEventListener("hashchange", on)
  }, [])
  return hash
}

/** Wrong code: the Papelitos logo, what happened, and back to the start (where the code is typed) after 5 s. */
function NotFound({ code }: { code: string }) {
  const L = useT()
  const [left, setLeft] = useState(5)
  useEffect(() => {
    if (left <= 0) {
      location.hash = "#/"
      return
    }
    const t = setTimeout(() => setLeft((n) => n - 1), 1000)
    return () => clearTimeout(t)
  }, [left])
  return (
    <div className="not-found">
      <div className="nf-brand">
        <Bowl size={140} mood="lost" />
        <h1 className="title logo">Papelitos</h1>
      </div>
      <div className="nf-text">
        <h2>{L.notFoundTitle}</h2>
        <p>{L.notFoundHint(code)}</p>
        <p className="nf-check">{L.checkCode}</p>
      </div>
      <div className="nf-back">
        <p className="muted">{L.backIn(Math.max(left, 1))}</p>
        <a className="btn primary nf-btn" href="#/">{L.backHome}</a>
      </div>
    </div>
  )
}

/** Pages the admin can switch off (Admin > Área de teste): when off, back to the start. */
function Gate({ on, children }: { on: (s: AppSettings) => boolean; children: React.ReactNode }) {
  const settings = useAppSettings()
  const ok = settings ? on(settings) : null
  useEffect(() => {
    if (ok === false) location.hash = "#/"
  }, [ok])
  if (ok === null) return <div className="home"><Bowl mood="happy" /></div>
  return ok ? <>{children}</> : null
}

function Online({ code, kind, lang }: { code: string; kind: "tv" | "play"; lang: Lang }) {
  const L = useT()
  const [conn, setConn] = useState<GameConn | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    connectOnline(code).then(setConn).catch((e) => setError(errorCode(e)))
  }, [code])
  if (error === "room_not_found") return <NotFound code={code} />
  if (error)
    return (
      <div className="home">
        <Bowl mood="sleepy" />
        <p>{errorMessage(lang, error)}</p>
        <a className="btn clay" href="#/">{L.back}</a>
      </div>
    )
  if (!conn) return <Connecting code={code} />
  const joinUrl = `${location.origin}${location.pathname}#/play/${code}`
  return kind === "tv" ? (
    <TvScreen conn={conn} joinUrl={joinUrl} fallbackLang={lang} />
  ) : (
    <PhoneScreen conn={conn} fallbackLang={lang} />
  )
}

export default function App() {
  const hash = useHash()
  const [lang, setLangState] = useState<Lang>(guessLang)
  const setLang = (l: Lang) => {
    setLangState(l)
    saveLang(l)
  }
  const m = hash.match(/^#\/(tv|play)\/([A-Za-z]{4})/)
  const [resetting, setResetting] = useState(resetLink !== null)
  // The player's phone and the start page hold still; the demo too. The TV and the long pages (admin, ranking, feedback) don't need it.
  useAppLock(!resetting && (m ? m[1] === "play" : !/^#\/(admin|feedback|ranking)/.test(hash)))
  let page: React.ReactNode
  if (resetting) page = <AdminShell><ResetPassword onDone={() => { setResetting(false); location.hash = "#/admin" }} /></AdminShell>
  else if (m) page = <Online key={hash} kind={m[1] as "tv" | "play"} code={m[2].toUpperCase()} lang={lang} />
  else if (hash.startsWith("#/demo")) page = <Gate on={(s) => s.demoEnabled}><Demo lang={lang} /></Gate>
  else if (hash.startsWith("#/admin")) page = <Admin />
  else if (hash.startsWith("#/feedback")) page = <FeedbackPage lang={lang} />
  else if (hash.startsWith("#/ranking")) page = <Gate on={(s) => s.rankingEnabled}><RankingPage lang={lang} /></Gate>
  // #/criar (back from the TV's QR screen) always opens a fresh Home on the room setup.
  else page = <Home key={hash.startsWith("#/criar") ? "criar" : "home"} lang={lang} setLang={setLang} />
  // Inside a room, the screens switch to the room's language themselves.
  return <LangContext.Provider value={lang}>{page}</LangContext.Provider>
}
