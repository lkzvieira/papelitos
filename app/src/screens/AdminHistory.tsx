import { useEffect, useState } from "react"
import { supabase } from "../net/client"
import { Avatar } from "../ui/avatars"
import { rich } from "../ui/icons"

interface GameRow {
  id: number
  room_code: string
  game_number: number
  lang: string | null
  mode: string | null
  letter: string | null
  phase: string
  round_index: number | null
  host_name: string | null
  players: { name: string; avatar: string; team: 0 | 1 | null }[]
  words: { text: string; author: string | null }[]
  scores: [number, number] | null
  winner: 0 | 1 | null
  started_at: string
  updated_at: string
  ended_at: string | null
}

/** A game that stopped moving for this long without ending counts as abandoned. */
const ABANDONED_MS = 2 * 60 * 60 * 1000
const TEAM = [{ name: "Vermelho", color: "#e5484d" }, { name: "Verde", color: "#30a46c" }] as const

type Status = "ended" | "playing" | "lobby" | "abandoned"
function statusOf(g: GameRow): { kind: Status; label: string } {
  if (g.phase === "ended") return { kind: "ended", label: "✅ Terminada" }
  const stale = Date.now() - new Date(g.updated_at).getTime() > ABANDONED_MS
  const where = phaseLabel(g)
  if (stale) return { kind: "abandoned", label: `💤 Abandonada · parou em: ${where}` }
  if (g.phase === "lobby") return { kind: "lobby", label: "⏳ Esperando jogadores" }
  return { kind: "playing", label: `▶️ Em andamento · ${where}` }
}
function phaseLabel(g: GameRow): string {
  switch (g.phase) {
    case "lobby": return "entrando na sala"
    case "writing": return "escrevendo papelitos"
    case "teams": return "sorteio dos times"
    case "voting": return "votação"
    case "tiebreak": return "desempate"
    case "ended": return "fim"
    default: return `round ${(g.round_index ?? 0) + 1} de 4`
  }
}
const fmt = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })
function duration(a: string, b: string) {
  const m = Math.round((new Date(b).getTime() - new Date(a).getTime()) / 60000)
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}`
}

/** Admin > Histórico de partidas: every room that had at least one player, newest activity first. */
export function HistoryTab() {
  const [rows, setRows] = useState<GameRow[] | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [filter, setFilter] = useState<"all" | Status>("all")
  const load = () => {
    supabase().rpc("admin_game_history").then(({ data, error }) => {
      if (error) setErr(error.message)
      else setRows((data ?? []) as GameRow[])
    })
  }
  useEffect(load, [])
  const all = (rows ?? []).map((g) => ({ g, st: statusOf(g) }))
  const count = (k: Status) => all.filter((x) => x.st.kind === k).length
  const list = filter === "all" ? all : all.filter((x) => x.st.kind === filter)
  const FILTERS: { key: "all" | Status; label: string }[] = [
    { key: "all", label: `Todas (${all.length})` },
    { key: "ended", label: `✅ Terminadas (${count("ended")})` },
    { key: "playing", label: `▶️ Em andamento (${count("playing")})` },
    { key: "abandoned", label: `💤 Abandonadas (${count("abandoned")})` },
    { key: "lobby", label: `⏳ No lobby (${count("lobby")})` },
  ]
  return (
    <main className="admin-main fb-main">
      <section className="admin-card clay">
        <h2>{rich("📜 Histórico de partidas")}</h2>
        <p className="muted">
          Toda sala em que entrou pelo menos um jogador, da atividade mais recente para a mais antiga. "Jogar de novo" vira uma partida nova (#2, #3…).
          Uma partida parada há mais de 2 horas sem terminar conta como abandonada.
        </p>
        <div className="fb-tabs">
          {FILTERS.map((f) => (
            <button key={f.key} className={`chip ${filter === f.key ? "on" : ""}`} onClick={() => setFilter(f.key)}>{rich(f.label)}</button>
          ))}
          <button className="btn small" onClick={load} aria-label="Atualizar">{rich("🔄")}</button>
        </div>
        {err && <p className="admin-msg">{err}</p>}
        {!rows ? <p className="muted">Carregando…</p> : list.length === 0 ? <p className="muted">Nada por aqui.</p> : (
          <div className="fb-list">
            {list.map(({ g, st }) => (
              <article key={g.id} className={`gh-item ${st.kind}`}>
                <div className="gh-top">
                  <b className="gh-code">{g.room_code}{g.game_number > 1 && <span> #{g.game_number}</span>}</b>
                  <span className={`gh-status ${st.kind}`}>{rich(st.label)}</span>
                  <span className="muted gh-when">
                    {fmt(g.started_at)} · {duration(g.started_at, g.ended_at ?? g.updated_at)} · {g.lang?.toUpperCase()}
                    {g.mode === "letter" && g.letter ? ` · Letra ${g.letter}` : ""}
                  </span>
                </div>
                <div className="gh-meta">
                  <span>{rich("👑")} Criada por: <b>{g.host_name ?? "—"}</b></span>
                  {g.scores && g.phase !== "lobby" && g.phase !== "writing" && (
                    <span className="gh-score">
                      <b style={{ color: TEAM[0].color }}>{TEAM[0].name} {g.scores[0]}</b> × <b style={{ color: TEAM[1].color }}>{g.scores[1]} {TEAM[1].name}</b>
                      {g.phase === "ended" && <> · {rich(g.winner === null ? "🤝 Empate" : `🏆 ${TEAM[g.winner].name} venceu`)}</>}
                    </span>
                  )}
                </div>
                <div className="gh-players">
                  {g.players.map((p) => (
                    <span key={p.name} className="gh-player" style={{ borderColor: p.team === null ? "var(--ink)" : TEAM[p.team].color }}>
                      <Avatar id={p.avatar} size={22} /> {p.name}
                    </span>
                  ))}
                </div>
                {g.words.length > 0 && (
                  <details className="gh-words">
                    <summary>{rich("📝")} Palavras usadas ({g.words.length})</summary>
                    <ul>
                      {[...g.words].sort((a, b) => (a.author ?? "").localeCompare(b.author ?? "")).map((w, i) => (
                        <li key={i}><b>{w.text}</b> <span className="muted">— {w.author ?? "?"}</span></li>
                      ))}
                    </ul>
                  </details>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  )
}
