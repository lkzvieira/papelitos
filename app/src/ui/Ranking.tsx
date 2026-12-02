import { useEffect, useState } from "react"
import { normalizeWord } from "../../../supabase/functions/_shared/engine"
import { useT } from "../i18n"
import type { RankRow, RankingOpts } from "../net/client"

const MEDAL = ["🥇", "🥈", "🥉"]

/** Loads a ranking; null while loading, "error" if it failed. */
export function useRanking(load: (o: RankingOpts) => Promise<RankRow[]>, opts: RankingOpts) {
  const [rows, setRows] = useState<RankRow[] | null | "error">(null)
  const key = JSON.stringify(opts)
  useEffect(() => {
    let alive = true
    setRows(null)
    load(opts).then((r) => alive && setRows(r)).catch(() => alive && setRows("error"))
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return rows
}

/** The ranking as a list: position (medals for the podium), word, games. Words in `mark` are highlighted. */
export function RankList({ rows, mark = [], showLang = false }: { rows: RankRow[]; mark?: string[]; showLang?: boolean }) {
  const L = useT()
  const marked = new Set(mark.map(normalizeWord))
  return (
    <ol className="rank-list">
      {rows.map((r) => (
        <li key={r.lang + r.norm} className={`rank-row ${marked.has(r.norm) ? "mine" : ""}`}>
          <span className="rank-pos">{r.rank <= 3 ? MEDAL[r.rank - 1] : `#${r.rank}`}</span>
          <span className="rank-word">{r.display}</span>
          {marked.has(r.norm) && <span className="rank-tag">{L.thisGame}</span>}
          {showLang && <span className="rank-lang">{r.lang.toUpperCase()}</span>}
          <span className="rank-games">{L.gamesN(r.games)}</span>
        </li>
      ))}
    </ol>
  )
}
