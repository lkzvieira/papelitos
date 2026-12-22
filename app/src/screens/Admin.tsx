import { useCallback, useEffect, useState, type ReactNode } from "react"
import { onlineAvailable, supabase } from "../net/client"
import { RankingBrowser } from "./RankingPage"
import { HistoryTab } from "./AdminHistory"
import { FilterTab } from "./AdminFilter"
import { ForgotPassword } from "./AdminReset"
import { CodeStep, TwoStepCard } from "./AdminTwoStep"
import { adminFeedback, adminFeedbackDelete, adminFeedbackUpdate, type FeedbackRow } from "../net/feedback"
import { getAppSettingsFresh, setAppSetting, type AppSettings, type SettingKey } from "../net/settings"
import { Bowl } from "../ui/avatars"
import { rich } from "../ui/icons"
import { Flag } from "../i18n"

/*
  Admin area (#/admin). Only for the owner: login with email + password, and the
  account must be listed in the `admins` table (added by hand). Everything here goes
  through admin_* database functions that check is_admin() on the server.
*/

type Stage = "loading" | "login" | "code" | "noAccess" | "admin"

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
    const { data: level } = await sb.auth.mfa.getAuthenticatorAssuranceLevel()
    if (level?.nextLevel === "aal2" && level.currentLevel !== "aal2") return setStage("code")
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
  if (stage === "code") return <AdminShell><CodeStep onDone={check} onCancel={signOut} /></AdminShell>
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

export function AdminShell({ children }: { children: React.ReactNode }) {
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
  const [email, setEmail] = useState("")
  const [pass, setPass] = useState("")
  const [forgot, setForgot] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  // Sign-in only: new accounts can't be created here (the database refuses them too).
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    const sb = supabase()
    // A game session on this browser is anonymous; replace it with the admin login.
    const { data: cur } = await sb.auth.getSession()
    if (cur.session?.user?.is_anonymous) await sb.auth.signOut()
    const { error } = await sb.auth.signInWithPassword({ email, password: pass })
    setBusy(false)
    if (error) return setMsg(error.message.toLowerCase().includes("confirm") ? "Confirme o email antes de entrar."
      : error.code === "invalid_credentials" ? "Email ou senha errados."
      : error.status === 429 ? "Muitas tentativas. Espere alguns minutos."
      : "Não deu pra entrar agora. Confira a internet e tente de novo.")
    onDone()
  }

  if (forgot) return <ForgotPassword email={email} onBack={() => setForgot(false)} />
  return (
    <form className="admin-card clay stack" onSubmit={submit}>
      <h2>Entrar</h2>
      <input className="input clay" type="email" required placeholder="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <input className="input clay" type="password" required placeholder="senha" autoComplete="current-password" value={pass} onChange={(e) => setPass(e.target.value)} />
      <button className="btn clay primary" disabled={busy}>Entrar</button>
      <button type="button" className="btn small" onClick={() => setForgot(true)}>Esqueci a senha</button>
      {msg && <p className="admin-msg">{msg}</p>}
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
  const [tab, setTab] = useState<"words" | "filter" | "history" | "ideas" | "ranking" | "feedback" | "tests" | "admins">("words")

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
      <nav className="admin-tabs">
        <button className={tab === "words" ? "on" : ""} onClick={() => setTab("words")}>{rich("📚 Palavras")}</button>
        <button className={tab === "filter" ? "on" : ""} onClick={() => setTab("filter")}>{rich("🛡️ Filtro")}</button>
        <button className={tab === "history" ? "on" : ""} onClick={() => setTab("history")}>{rich("📜 Histórico")}</button>
        <button className={tab === "ideas" ? "on" : ""} onClick={() => setTab("ideas")}>{rich("💡 Sugestões")}</button>
        <button className={tab === "ranking" ? "on" : ""} onClick={() => setTab("ranking")}>{rich("🏆 Ranking")}</button>
        <button className={tab === "feedback" ? "on" : ""} onClick={() => setTab("feedback")}>{rich("🎫 Bug / feedback")}</button>
        <button className={tab === "tests" ? "on" : ""} onClick={() => setTab("tests")}>{rich("🧪 Área de teste")}</button>
        <button className={tab === "admins" ? "on" : ""} onClick={() => setTab("admins")}>{rich("🔑 Admins")}</button>
      </nav>
      {tab === "admins" ? <AdminsTab /> : tab === "filter" ? <FilterTab /> : tab === "tests" ? <TestsTab /> : tab === "ranking" ? <RankingTab /> : tab === "history" ? <HistoryTab /> : tab === "feedback" ? <FeedbackTab /> : tab === "ideas" ? <IdeasTab /> : (
      <main className="admin-main wide">
        {error && <p className="admin-msg">{error}</p>}

        <section className="admin-stats">
          <Stat label="Partidas" value={stats?.games} />
          <Stat label="Palavras" value={stats?.words} />
          <Stat label={<><Flag lang="pt" size={18} /> Português</>} value={stats?.words_pt} />
          <Stat label={<><Flag lang="en" size={18} /> Inglês</>} value={stats?.words_en} />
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
                      <td><Flag lang={w.lang === "pt" ? "pt" : "en"} size={20} /></td>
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
                    <b>{g.room_code}</b>{g.game_number > 1 ? ` #${g.game_number}` : ""} · <Flag lang={g.lang === "pt" ? "pt" : "en"} size={20} /> · {g.players} jogadores · {g.words} palavras
                    {g.mode === "letter" ? ` · letra ${g.letter}` : ""}
                    <span className="admin-date">{new Date(g.played_at).toLocaleString("pt-BR")}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </main>
      )}
    </div>
  )
}

interface IdeaRow { id: number; text: string; lang: "pt" | "en"; category: string; active: boolean }

function IdeasTab() {
  const [rows, setRows] = useState<IdeaRow[]>([])
  const [search, setSearch] = useState("")
  const [lang, setLang] = useState<"" | "pt" | "en">("pt")
  const [onlyOff, setOnlyOff] = useState(false)
  const [text, setText] = useState("")
  const [cat, setCat] = useState("")
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const load = useCallback(async () => {
    const { data, error } = await supabase().rpc("admin_suggestions", { p_search: search, p_lang: lang || null })
    if (error) return setMsg({ ok: false, text: error.message })
    setRows((data ?? []) as IdeaRow[])
  }, [search, lang])
  useEffect(() => {
    const t = setTimeout(load, 250)
    return () => clearTimeout(t)
  }, [load])

  const toggle = async (r: IdeaRow) => {
    const { error } = await supabase().rpc("admin_suggestion_set", { p_id: r.id, p_active: !r.active })
    if (error) return setMsg({ ok: false, text: error.message })
    setRows((rs) => rs.map((x) => (x.id === r.id ? { ...x, active: !r.active } : x)))
  }

  const add = async (e: React.FormEvent) => {
    e.preventDefault()
    const { error } = await supabase().rpc("admin_suggestion_add", { p_text: text, p_lang: lang || "pt", p_category: cat })
    if (error) return setMsg({ ok: false, text: error.message })
    setMsg({ ok: true, text: `"${text}" adicionada.` })
    setText("")
    load()
  }

  const shown = onlyOff ? rows.filter((r) => !r.active) : rows
  const cats = Array.from(new Set(rows.map((r) => r.category)))
  return (
    <main className="admin-main wide">
      {msg && <p className={msg.ok ? "admin-ok" : "admin-msg"}>{msg.text}</p>}
      <div className="admin-cols">
        <section className="admin-card clay">
          <h2>Lista do "Me dá uma ideia"</h2>
          <p className="admin-sub">
            O botão sorteia daqui e também das palavras públicas do banco que já apareceram em 2 partidas ou mais.
            Nunca sugere uma palavra que já está na sala.
          </p>
          <div className="admin-filters">
            <input className="input clay" placeholder="Buscar" value={search} onChange={(e) => setSearch(e.target.value)} />
            <select className="admin-select" value={lang} onChange={(e) => setLang(e.target.value as typeof lang)}>
              <option value="pt">Português</option>
              <option value="en">Inglês</option>
              <option value="">Todos idiomas</option>
            </select>
            <label className="admin-check"><input type="checkbox" checked={onlyOff} onChange={(e) => setOnlyOff(e.target.checked)} /> Só desligadas</label>
          </div>
          <p className="admin-sub">{shown.length} sugest{shown.length === 1 ? "ão" : "ões"} ({rows.filter((r) => r.active).length} ligadas)</p>
          <table className="admin-table">
            <thead><tr><th>Sugestão</th><th>Categoria</th><th>Idioma</th><th /></tr></thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id} className={r.active ? "" : "off"}>
                  <td>{r.text}</td>
                  <td>{r.category}</td>
                  <td><Flag lang={r.lang === "pt" ? "pt" : "en"} size={20} /></td>
                  <td><button className="btn small" onClick={() => toggle(r)}>{r.active ? "Desligar" : "Ligar"}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <form className="admin-card clay" onSubmit={add}>
          <h2>Nova sugestão</h2>
          <p className="admin-sub">Entra no idioma selecionado ao lado ({lang === "en" ? "inglês" : "português"}).</p>
          <input className="input clay" required placeholder="palavra ou frase" maxLength={60} value={text} onChange={(e) => setText(e.target.value)} />
          <input className="input clay" placeholder="categoria (opcional)" list="idea-cats" value={cat} onChange={(e) => setCat(e.target.value)} />
          <datalist id="idea-cats">{cats.map((c) => <option key={c} value={c} />)}</datalist>
          <button className="btn clay primary">Adicionar</button>
        </form>
      </div>
    </main>
  )
}

interface AdminRow { user_id: string; email: string; added_at: string; last_sign_in_at: string | null; is_me: boolean }

const ADMIN_ERRORS: Record<string, string> = {
  bad_email: "Email inválido.",
  short_password: "A senha precisa ter pelo menos 12 caracteres.",
  email_taken: "Já existe uma conta com esse email.",
  cant_remove_self: "Você não pode remover a si mesmo.",
  last_admin: "Precisa sobrar pelo menos um admin.",
  not_admin: "Sua conta não é admin.",
}

async function adminCall(body: Record<string, unknown>): Promise<string | null> {
  const { data, error } = await supabase().functions.invoke("admin", { body })
  if (!error) return null
  let code = "server_error"
  try {
    const res = (error as { context?: Response }).context
    const j = res ? await res.json() : null
    code = j?.error ?? code
  } catch { /* keep generic */ }
  void data
  return ADMIN_ERRORS[code] ?? `Erro: ${code}`
}

const FB_TABS = [
  { key: "bug", label: "🐞 Bugs" },
  { key: "suggestion", label: "💡 Sugestões" },
  { key: "feedback", label: "⭐ Feedbacks" },
  { key: "archive", label: "📦 Arquivo" },
] as const
const KIND_LABEL = { bug: "🐞 Bug", suggestion: "💡 Sugestão", feedback: "⭐ Feedback" } as const

/** Tickets sent through the "Bug / feedback" form. Resolved ones go to the archive. */
function FeedbackTab() {
  const [rows, setRows] = useState<FeedbackRow[] | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [sub, setSub] = useState<(typeof FB_TABS)[number]["key"]>("bug")
  const load = () => adminFeedback().then(setRows).catch((e) => setErr((e as Error).message))
  useEffect(() => { load() }, [])
  const update = async (r: FeedbackRow, seen: boolean, done: boolean) => {
    const next = { ...r, seen: seen || done, status: done ? ("done" as const) : ("new" as const) }
    setRows((rs) => rs && rs.map((x) => (x.id === r.id ? next : x)))
    try { await adminFeedbackUpdate(r.id, seen, done) } catch (e) { setErr((e as Error).message); load() }
  }
  // Delete asks for a second tap on the same ticket (no browser pop-up).
  const [confirmDel, setConfirmDel] = useState<number | null>(null)
  useEffect(() => {
    if (confirmDel === null) return
    const t = setTimeout(() => setConfirmDel(null), 4000)
    return () => clearTimeout(t)
  }, [confirmDel])
  const remove = async (r: FeedbackRow) => {
    if (confirmDel !== r.id) return setConfirmDel(r.id)
    setConfirmDel(null)
    setRows((rs) => rs && rs.filter((x) => x.id !== r.id))
    try { await adminFeedbackDelete(r.id) } catch (e) { setErr((e as Error).message); load() }
  }
  const all = rows ?? []
  const open = (k: string) => all.filter((r) => r.status === "new" && r.kind === k)
  const list = sub === "archive" ? all.filter((r) => r.status === "done") : open(sub)
  const rated = all.filter((r) => r.kind === "feedback" && r.stars)
  const avg = rated.length ? rated.reduce((t, r) => t + (r.stars ?? 0), 0) / rated.length : null
  return (
    <main className="admin-main fb-main">
      <section className="admin-card clay">
        <h2>{rich("🎫 Bug / feedback")}</h2>
        <p className="muted">O que as pessoas mandaram pelo botão "{rich("🐞")} Bug / feedback" da tela inicial. Marque "Visto" quando ler; "Resolvido" manda o ticket pro Arquivo.</p>
        <div className="fb-tabs">
          {FB_TABS.map((t) => {
            const n = t.key === "archive" ? all.filter((r) => r.status === "done").length : open(t.key).filter((r) => !r.seen).length
            return (
              <button key={t.key} className={`chip ${sub === t.key ? "on" : ""}`} onClick={() => setSub(t.key)}>
                {rich(t.label)}{n > 0 && <span className="fb-count">{n}</span>}
              </button>
            )
          })}
          <button className="btn small" onClick={load} aria-label="Atualizar">{rich("🔄")}</button>
        </div>
        {sub === "feedback" && avg !== null && (
          <p className="fb-avg">Nota média: <b>{"★".repeat(Math.round(avg))}{"☆".repeat(5 - Math.round(avg))} {avg.toFixed(1)}</b> ({rated.length} {rated.length === 1 ? "avaliação" : "avaliações"})</p>
        )}
        {err && <p className="admin-msg">{err}</p>}
        {!rows ? <p className="muted">Carregando…</p> : list.length === 0 ? <p className="muted">Nada por aqui.</p> : (
          <div className="fb-list">
            {list.map((r) => (
              <article key={r.id} className={`fb-item ${r.seen ? "seen" : "unseen"}`}>
                <div className="fb-item-top">
                  {sub === "archive" && <span className={`fb-kind ${r.kind}`}>{rich(KIND_LABEL[r.kind])}</span>}
                  {r.kind === "feedback"
                    ? <b className="fb-item-stars">{"★".repeat(r.stars ?? 0)}{"☆".repeat(5 - (r.stars ?? 0))}</b>
                    : <b>{r.title}</b>}
                  <label className="fb-check"><input type="checkbox" checked={r.seen} disabled={r.status === "done"} onChange={(e) => update(r, e.target.checked, false)} /> Visto</label>
                  <label className="fb-check"><input type="checkbox" checked={r.status === "done"} onChange={(e) => update(r, r.seen, e.target.checked)} /> Resolvido</label>
                  <button type="button" className={`btn small fb-del ${confirmDel === r.id ? "warn" : ""}`} onClick={() => remove(r)}
                    aria-label="Apagar ticket">{confirmDel === r.id ? "Toque de novo para apagar" : rich("🗑️")}</button>
                </div>
                <p className="fb-item-body">{r.body}</p>
                <div className="muted fb-item-meta">
                  {r.name || "Sem nome"} · {new Date(r.created_at).toLocaleString("pt-BR")} · {r.lang?.toUpperCase()}
                  {r.user_agent && <> · {/iPhone|iPad/.test(r.user_agent) ? "iPhone" : /Android/.test(r.user_agent) ? "Android" : /TV|Tizen|Web0S|SmartTV/i.test(r.user_agent) ? "TV" : "Computador"}</>}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  )
}

/** Ranking of the public words (the same one players see when it is turned on), always visible to admins. */
function RankingTab() {
  return (
    <main className="admin-main fb-main">
      <section className="admin-card clay admin-rank">
        <h2>{rich("🏆 Ranking de palavras")}</h2>
        <p className="muted">
          As palavras públicas mais jogadas, por número de partidas diferentes. É o mesmo ranking que os jogadores veem quando ele está ligado na Área de teste.
          Palavras escondidas ou denunciadas não entram aqui: para ver e moderar todas, use a aba Palavras.
        </p>
        <RankingBrowser start={null} limit={300} />
      </section>
    </main>
  )
}

/** Área de teste: switches for what testers can see. Changes apply to everyone right away (on the next page load). */
const SWITCHES: { key: SettingKey; field: keyof AppSettings; name: string; desc: string; on: string; off: string }[] = [
  {
    key: "demo_enabled", field: "demoEnabled", name: "Botão de demo",
    desc: '"Testar a demo" na tela inicial (e o link /#/demo).',
    on: "Demo ativada: o botão aparece na tela inicial.",
    off: "Demo desativada: o botão sumiu da tela inicial e o link da demo volta pro início.",
  },
  {
    key: "ranking_enabled", field: "rankingEnabled", name: "Ranking de palavras",
    desc: 'Botão "📊 Ranking" na tela inicial, a página /#/ranking e o último slide do fim da partida. As palavras continuam sendo gravadas mesmo desligado.',
    on: "Ranking ativado: aparece na tela inicial e no fim das partidas.",
    off: "Ranking desativado: sumiu da tela inicial, da página e do fim das partidas.",
  },
]

function TestsTab() {
  const [vals, setVals] = useState<AppSettings | null>(null)
  const [busy, setBusy] = useState<SettingKey | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  useEffect(() => {
    getAppSettingsFresh().then(setVals).catch((e) => setMsg({ ok: false, text: (e as Error).message }))
  }, [])
  const toggle = async (sw: (typeof SWITCHES)[number]) => {
    if (!vals) return
    setBusy(sw.key)
    setMsg(null)
    try {
      const s = await setAppSetting(sw.key, !vals[sw.field])
      setVals(s)
      setMsg({ ok: true, text: s[sw.field] ? sw.on : sw.off })
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message })
    }
    setBusy(null)
  }
  return (
    <main className="admin-main">
      <section className="admin-card clay">
        <h2>{rich("🧪 Área de teste")}</h2>
        <p className="muted">O que os jogadores conseguem ver. A mudança vale pra todo mundo assim que a página for aberta de novo.</p>
        {SWITCHES.map((sw) => {
          const on = vals ? vals[sw.field] : null
          return (
            <div className="setting-row" key={sw.key}>
              <div>
                <div className="setting-name">{sw.name}</div>
                <div className="muted">{rich(sw.desc)}</div>
              </div>
              <span className="setting-state">{on === null ? "…" : on ? "Ativado" : "Desativado"}</span>
              <button
                type="button"
                role="switch"
                aria-checked={!!on}
                aria-label={sw.name}
                className={`switch ${on ? "on" : ""}`}
                disabled={busy !== null || on === null}
                onClick={() => toggle(sw)}
              >
                <span className="knob" />
              </button>
            </div>
          )
        })}
        {msg && <p className={msg.ok ? "admin-ok" : "admin-msg"}>{msg.text}</p>}
      </section>
    </main>
  )
}

function AdminsTab() {
  const [rows, setRows] = useState<AdminRow[]>([])
  const [email, setEmail] = useState("")
  const [pass, setPass] = useState("")
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [newPass, setNewPass] = useState("")

  const load = useCallback(async () => {
    const { data, error } = await supabase().rpc("admin_list")
    if (error) return setMsg({ ok: false, text: error.message })
    setRows((data ?? []) as AdminRow[])
  }, [])
  useEffect(() => { load() }, [load])

  const create = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    const err = await adminCall({ action: "create", email, password: pass })
    setBusy(false)
    if (err) return setMsg({ ok: false, text: err })
    setMsg({ ok: true, text: `${email} agora é admin. Passe a senha pra essa pessoa; ela pode trocar depois aqui.` })
    setEmail("")
    setPass("")
    load()
  }

  const remove = async (id: string) => {
    setConfirmId(null)
    setMsg(null)
    const err = await adminCall({ action: "remove", userId: id })
    if (err) return setMsg({ ok: false, text: err })
    setMsg({ ok: true, text: "Admin removido." })
    load()
  }

  const changePass = async (e: React.FormEvent) => {
    e.preventDefault()
    if (newPass.length < 12) return setMsg({ ok: false, text: ADMIN_ERRORS.short_password })
    const { error } = await supabase().auth.updateUser({ password: newPass })
    if (error) return setMsg({ ok: false, text: error.message })
    await supabase().auth.signOut({ scope: "others" })
    setNewPass("")
    setMsg({ ok: true, text: "Sua senha foi trocada. Os outros aparelhos vão precisar entrar de novo." })
  }

  return (
    <main className="admin-main wide">
      {msg && <p className={msg.ok ? "admin-ok" : "admin-msg"}>{msg.text}</p>}
      <div className="admin-cols">
        <section className="admin-card clay">
          <h2>Admins</h2>
          <table className="admin-table">
            <thead>
              <tr><th>Email</th><th>Desde</th><th>Último acesso</th><th /></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.user_id}>
                  <td>{r.email}{r.is_me ? " (você)" : ""}</td>
                  <td>{new Date(r.added_at).toLocaleDateString("pt-BR")}</td>
                  <td>{r.last_sign_in_at ? new Date(r.last_sign_in_at).toLocaleString("pt-BR") : "nunca"}</td>
                  <td>
                    {!r.is_me && (confirmId === r.user_id ? (
                      <span className="row">
                        <button className="btn small armed" onClick={() => remove(r.user_id)}>Confirmar</button>
                        <button className="btn small" onClick={() => setConfirmId(null)}>Cancelar</button>
                      </span>
                    ) : (
                      <button className="btn small" onClick={() => setConfirmId(r.user_id)}>Remover</button>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <div className="stack">
          <form className="admin-card clay" onSubmit={create}>
            <h2>Novo admin</h2>
            <p className="admin-sub">A conta é criada já confirmada, com a senha que você definir. Só admins conseguem criar contas.</p>
            <input className="input clay" type="email" required placeholder="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} />
            <input className="input clay" type="text" required minLength={12} placeholder="senha provisória (mín. 12)" autoComplete="new-password" value={pass} onChange={(e) => setPass(e.target.value)} />
            <button className="btn clay primary" disabled={busy}>Criar admin</button>
          </form>

          <TwoStepCard />

          <form className="admin-card clay" onSubmit={changePass}>
            <h2>Minha senha</h2>
            <input className="input clay" type="password" placeholder="nova senha (mín. 12)" autoComplete="new-password" value={newPass} onChange={(e) => setNewPass(e.target.value)} />
            <button className="btn clay" disabled={!newPass}>Trocar senha</button>
          </form>
        </div>
      </div>
    </main>
  )
}

function Stat({ label, value }: { label: ReactNode; value: number | undefined }) {
  return (
    <div className="admin-stat clay">
      <span className="admin-stat-num">{value ?? "–"}</span>
      <span>{label}</span>
    </div>
  )
}
