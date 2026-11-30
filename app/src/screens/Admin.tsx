import { useCallback, useEffect, useState } from "react"
import { onlineAvailable, supabase } from "../net/client"
import { Bowl } from "../ui/avatars"

/*
  Admin area (#/admin). Only for the owner: login with email + password, and the
  account must be listed in the `admins` table (added by hand). Everything here goes
  through admin_* database functions that check is_admin() on the server.
*/

type Stage = "loading" | "login" | "noAccess" | "admin"

interface Stats { games: number; words: number; words_pt: number; words_en: number; hidden: number; reported: number; last_game: string | null }
interface Word { id: number; display: string; norm: string; lang: "pt" | "en"; games_count: number; status: "public" | "hidden" | "reported"; reports: number; last_seen: string; total: number }
interface Game { id: number; room_code: string; game_number: number; lang: string; mode: string; letter: string | null; players: number; played_at: string; words: number }

const STATUS_LABEL: Record<Word["status"], string> = { public: "Pública", hidden: "Escondida", reported: "Denunciada" }
const PAGE = 50

export function Admin() {
  const [stage, setStage] = useState<Stage>("loading")
  const [email, setEmail] = useState<string | null>(null)

  const check = useCallback(async () => {
    const sb = supabase()
    const { data } = await sb.auth.getSession()
    const user = data.session?.user
    if (!user || user.is_anonymous) {
      setStage("login")
      return
    }
    setEmail(user.email ?? null)
    const { data: ok } = await sb.rpc("is_admin")
    setStage(ok ? "admin" : "noAccess")
  }, [])

  useEffect(() => {
    if (onlineAvailable) check()
  }, [check])

  const signOut = async () => {
    await supabase().auth.signOut()
    setStage("login")
  }

  if (!onlineAvailable) return <AdminShell><p>Supabase não configurado neste build.</p></AdminShell>
  if (stage === "loading") return <AdminShell><p>Carregando…</p></AdminShell>
  if (stage === "login") return <AdminShell><Login onDone={check} /></AdminShell>
  if (stage === "noAccess")
    return (
      <AdminShell>
        <div className="admin-card clay stack">
          <h2>Conta sem acesso de admin</h2>
          <p>Você entrou como <b>{email}</b>, mas essa conta ainda não foi liberada como admin.</p>
          <button className="btn clay" onClick={signOut}>Sair</button>
        </div>
      </AdminShell>
    )
  return <Dashboard email={email} onSignOut={signOut} />
}

function AdminShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="admin">
      <header className="admin-top">
        <Bowl size={44} />
        <b>Papelitos · Admin</b>
        <span className="spacer" />
        <a className="btn small" href="#/">Voltar ao jogo</a>
      </header>
      <main className="admin-main">{children}</main>
    </div>
  )
}

function Login({ onDone }: { onDone: () => void }) {
  const [mode, setMode] = useState<"in" | "up">("in")
  const [email, setEmail] = useState("")
  const [pass, setPass] = useState("")
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    const sb = supabase()
    // A game session on this browser is anonymous; replace it with the admin login.
    const { data: cur } = await sb.auth.getSession()
    if (cur.session?.user?.is_anonymous) await sb.auth.signOut()
    if (mode === "in") {
      const { error } = await sb.auth.signInWithPassword({ email, password: pass })
      setBusy(false)
      if (error) return setMsg(error.message.includes("confirm") ? "Confirme o email antes de entrar (veja sua caixa de entrada)." : "Email ou senha errados.")
      onDone()
    } else {
      if (pass.length < 8) {
        setBusy(false)
        return setMsg("A senha precisa ter pelo menos 8 caracteres.")
      }
      const { data, error } = await sb.auth.signUp({ email, password: pass, options: { emailRedirectTo: `${location.origin}${location.pathname}` } })
      setBusy(false)
      if (error) return setMsg(error.message)
      if (data.session) onDone()
      else setMsg("Conta criada. Confirme pelo link que chegou no seu email e depois entre aqui.")
    }
  }

  return (
    <form className="admin-card clay stack" onSubmit={submit}>
      <h2>{mode === "in" ? "Entrar" : "Criar conta de admin"}</h2>
      <input className="input clay" type="email" required placeholder="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <input className="input clay" type="password" required placeholder="senha" autoComplete={mode === "in" ? "current-password" : "new-password"} value={pass} onChange={(e) => setPass(e.target.value)} />
      <button className="btn clay primary" disabled={busy}>{mode === "in" ? "Entrar" : "Criar conta"}</button>
      {msg && <p className="admin-msg">{msg}</p>}
      <button type="button" className="btn small" onClick={() => { setMode(mode === "in" ? "up" : "in"); setMsg(null) }}>
        {mode === "in" ? "Primeira vez? Criar conta" : "Já tenho conta"}
      </button>
    </form>
  )
}

function Dashboard({ email, onSignOut }: { email: string | null; onSignOut: () => void }) {
  const [stats, setStats] = useState<Stats | null>(null)
  const [games, setGames] = useState<Game[]>([])
  const [words, setWords] = useState<Word[]>([])
  const [total, setTotal] = useState(0)
  const [search, setSearch] = useState("")
  const [lang, setLang] = useState<"" | "pt" | "en">("")
  const [status, setStatus] = useState<"" | Word["status"]>("")
  const [error, setError] = useState<string | null>(null)

  const loadStats = useCallback(async () => {
    const sb = supabase()
    const [s, g] = await Promise.all([sb.rpc("admin_stats"), sb.rpc("admin_games", { p_limit: 10 })])
    if (s.error || g.error) return setError((s.error ?? g.error)!.message)
    setStats(s.data as Stats)
    setGames((g.data ?? []) as Game[])
  }, [])

  const loadWords = useCallback(async (offset = 0) => {
    const { data, error } = await supabase().rpc("admin_words", {
      p_search: search, p_lang: lang || null, p_status: status || null, p_limit: PAGE, p_offset: offset,
    })
    if (error) return setError(error.message)
    const rows = (data ?? []) as Word[]
    setWords((prev) => (offset === 0 ? rows : prev.concat(rows)))
    setTotal(rows[0]?.total ?? (offset === 0 ? 0 : total))
  }, [search, lang, status, total])

  useEffect(() => { loadStats() }, [loadStats])
  useEffect(() => {
    const t = setTimeout(() => loadWords(0), 250)
    return () => clearTimeout(t)
  }, [search, lang, status]) // eslint-disable-line react-hooks/exhaustive-deps

  const setWordStatus = async (w: Word, s: Word["status"]) => {
    const { error } = await supabase().rpc("admin_set_word_status", { p_id: w.id, p_status: s })
    if (error) return setError(error.message)
    setWords((ws) => ws.map((x) => (x.id === w.id ? { ...x, status: s, reports: s === "public" ? 0 : x.reports } : x)))
    loadStats()
  }

  return (
    <div className="admin">
      <header className="admin-top">
        <Bowl size={44} />
        <b>Papelitos · Admin</b>
        <span className="spacer" />
        <span className="admin-email">{email}</span>
        <a className="btn small" href="#/">Voltar ao jogo</a>
        <button className="btn small" onClick={onSignOut}>Sair</button>
      </header>
      <main className="admin-main wide">
        {error && <p className="admin-msg">{error}</p>}

        <section className="admin-stats">
          <Stat label="Partidas" value={stats?.games} />
          <Stat label="Palavras" value={stats?.words} />
          <Stat label="🇧🇷 Português" value={stats?.words_pt} />
          <Stat label="🇬🇧 Inglês" value={stats?.words_en} />
          <Stat label="Escondidas" value={stats?.hidden} />
          <Stat label="Denunciadas" value={stats?.reported} />
        </section>

        <div className="admin-cols">
          <section className="admin-card clay">
            <h2>Banco de palavras</h2>
            <div className="admin-filters">
              <input className="input clay" placeholder="Buscar palavra" value={search} onChange={(e) => setSearch(e.target.value)} />
              <select className="admin-select" value={lang} onChange={(e) => setLang(e.target.value as typeof lang)}>
                <option value="">Todos idiomas</option>
                <option value="pt">Português</option>
                <option value="en">Inglês</option>
              </select>
              <select className="admin-select" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
                <option value="">Todos status</option>
                <option value="public">Públicas</option>
                <option value="hidden">Escondidas</option>
                <option value="reported">Denunciadas</option>
              </select>
            </div>
            <p className="admin-sub">{total} palavra{total === 1 ? "" : "s"}. Ordenadas por número de partidas.</p>
            {words.length === 0 ? (
              <p className="admin-empty">Nenhuma palavra ainda. Elas entram aqui quando uma partida online começa.</p>
            ) : (
              <table className="admin-table">
                <thead>
                  <tr><th>Palavra</th><th>Idioma</th><th>Partidas</th><th>Status</th><th /></tr>
                </thead>
                <tbody>
                  {words.map((w) => (
                    <tr key={w.id} className={w.status !== "public" ? "off" : ""}>
                      <td>{w.display}</td>
                      <td>{w.lang === "pt" ? "🇧🇷" : "🇬🇧"}</td>
                      <td>{w.games_count}</td>
                      <td>{STATUS_LABEL[w.status]}{w.reports > 0 ? ` (${w.reports})` : ""}</td>
                      <td>
                        {w.status === "public" ? (
                          <button className="btn small" onClick={() => setWordStatus(w, "hidden")}>Esconder</button>
                        ) : (
                          <button className="btn small" onClick={() => setWordStatus(w, "public")}>Liberar</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {words.length < total && <button className="btn small" onClick={() => loadWords(words.length)}>Carregar mais</button>}
          </section>

          <section className="admin-card clay">
            <h2>Últimas partidas</h2>
            {games.length === 0 ? (
              <p className="admin-empty">Nenhuma partida registrada ainda.</p>
            ) : (
              <ul className="admin-games">
                {games.map((g) => (
                  <li key={g.id}>
                    <b>{g.room_code}</b>{g.game_number > 1 ? ` #${g.game_number}` : ""} · {g.lang === "pt" ? "🇧🇷" : "🇬🇧"} · {g.players} jogadores · {g.words} palavras
                    {g.mode === "letter" ? ` · letra ${g.letter}` : ""}
                    <span className="admin-date">{new Date(g.played_at).toLocaleString("pt-BR")}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </main>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: number | undefined }) {
  return (
    <div className="admin-stat clay">
      <span className="admin-stat-num">{value ?? "–"}</span>
      <span>{label}</span>
    </div>
  )
}
