import { useEffect, useState } from "react"
import { connectOnline, type GameConn } from "./net/client"
import { Demo } from "./screens/Demo"
import { Home } from "./screens/Home"
import { PhoneScreen } from "./screens/Phone"
import { TvScreen } from "./screens/Tv"
import { Bowl } from "./ui/avatars"
import { errorText } from "./ui/common"

function useHash() {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const on = () => setHash(location.hash)
    addEventListener("hashchange", on)
    return () => removeEventListener("hashchange", on)
  }, [])
  return hash
}

function Online({ code, kind }: { code: string; kind: "tv" | "play" }) {
  const [conn, setConn] = useState<GameConn | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    connectOnline(code).then(setConn).catch((e) => setError(errorText(e)))
  }, [code])
  if (error)
    return (
      <div className="home">
        <Bowl mood="sleepy" />
        <p>{error}</p>
        <a className="btn clay" href="#/">Voltar</a>
      </div>
    )
  if (!conn) return <div className="home"><Bowl mood="sleepy" /><p>Conectando…</p></div>
  const joinUrl = `${location.origin}${location.pathname}#/play/${code}`
  return kind === "tv" ? <TvScreen conn={conn} joinUrl={joinUrl} /> : <PhoneScreen conn={conn} />
}

export default function App() {
  const hash = useHash()
  const m = hash.match(/^#\/(tv|play)\/([A-Za-z]{4})/)
  if (m) return <Online key={hash} kind={m[1] as "tv" | "play"} code={m[2].toUpperCase()} />
  if (hash.startsWith("#/demo")) return <Demo />
  return <Home />
}
