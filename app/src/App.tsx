import { useEffect, useState } from "react"
import type { Lang } from "../../supabase/functions/_shared/engine"
import { errorMessage, guessLang, LangContext, saveLang, useT } from "./i18n"
import { connectOnline, type GameConn } from "./net/client"
import { Admin } from "./screens/Admin"
import { Demo } from "./screens/Demo"
import { Home } from "./screens/Home"
import { PhoneScreen } from "./screens/Phone"
import { TvScreen } from "./screens/Tv"
import { Bowl } from "./ui/avatars"
import { errorCode } from "./ui/common"
import { RankingPage } from "./screens/RankingPage"

function useHash() {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const on = () => setHash(location.hash)
    addEventListener("hashchange", on)
    return () => removeEventListener("hashchange", on)
  }, [])
  return hash
}

function Online({ code, kind, lang }: { code: string; kind: "tv" | "play"; lang: Lang }) {
  const L = useT()
  const [conn, setConn] = useState<GameConn | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    connectOnline(code).then(setConn).catch((e) => setError(errorCode(e)))
  }, [code])
  if (error)
    return (
      <div className="home">
        <Bowl mood="sleepy" />
        <p>{errorMessage(lang, error)}</p>
        <a className="btn clay" href="#/">{L.back}</a>
      </div>
    )
  if (!conn) return <div className="home"><Bowl mood="sleepy" /><p>{L.connecting}</p></div>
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
  let page: React.ReactNode
  if (m) page = <Online key={hash} kind={m[1] as "tv" | "play"} code={m[2].toUpperCase()} lang={lang} />
  else if (hash.startsWith("#/demo")) page = <Demo lang={lang} />
  else if (hash.startsWith("#/admin")) page = <Admin />
  else if (hash.startsWith("#/ranking")) page = <RankingPage lang={lang} />
  else page = <Home lang={lang} setLang={setLang} />
  // Inside a room, the screens switch to the room's language themselves.
  return <LangContext.Provider value={lang}>{page}</LangContext.Provider>
}
