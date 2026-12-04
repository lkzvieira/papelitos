import { useEffect, useState } from "react"
import type { Lang } from "../../../supabase/functions/_shared/engine"
import { useT } from "../i18n"
import { fetchRanking, onlineAvailable, rankingLocal } from "../net/client"
import { RankList, useRanking } from "../ui/Ranking"

/** Home > "Word ranking": the most played public words, by language, with search. */
export function RankingPage({ lang }: { lang: Lang }) {
  const L = useT()
  return (
    <div className="rank-page">
      <div className="rank-head">
        <a className="btn small" href="#/">‹ {L.back}</a>
        <h1>{L.rankingTitle}</h1>
      </div>
      <div className="rank-note">{L.rankingSub}</div>
      <RankingBrowser start={lang} limit={100} />
    </div>
  )
}

/** Language chips + search + the list. Used by the ranking page and by Admin > Ranking. */
export function RankingBrowser({ start, limit }: { start: Lang | null; limit: number }) {
  const L = useT()
  const [filter, setFilter] = useState<Lang | null>(start)
  const [typed, setTyped] = useState("")
  const [search, setSearch] = useState("")
  useEffect(() => {
    const t = setTimeout(() => setSearch(typed.trim()), 300)
    return () => clearTimeout(t)
  }, [typed])
  const rows = useRanking(onlineAvailable ? fetchRanking : async (o) => rankingLocal(o), { lang: filter, search, limit })
  const chip = (v: Lang | null, label: string) => (
    <button className={`chip ${filter === v ? "on" : ""}`} onClick={() => setFilter(v)}>{label}</button>
  )
  return (
    <>
      <div className="rank-tools">
        {chip("pt", "PT")}
        {chip("en", "EN")}
        {chip(null, L.allLangs)}
        <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={L.rankingSearch} aria-label={L.rankingSearch} />
      </div>
      <div className="rank-scroll">
        {rows === null && <p className="rank-note">{L.loadingDots}</p>}
        {rows === "error" && <p className="rank-note">{L.rankingError}</p>}
        {rows && rows !== "error" && (rows.length ? <RankList rows={rows} showLang={filter === null} /> : <p className="rank-note">{L.rankingEmpty}</p>)}
      </div>
    </>
  )
}
