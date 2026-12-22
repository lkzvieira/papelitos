import { useCallback, useEffect, useState } from "react"
import { supabase } from "../net/client"
import { rich } from "../ui/icons"

/*
  Admin > Filtro. The word filter runs on the server (check_words, in the word_filter
  migration). Here: what it refused, what was released as a false positive, and its list.
*/

type Group = "racismo" | "homofobia" | "misoginia" | "outros" | "palavrao"
interface Blocked { id: number; display: string; term: string; category: Group; tries: number; released: boolean; last_seen: string }
interface Term { id: number; term: string; category: Group; active: boolean }

const GROUPS: { key: Group; name: string; desc: string }[] = [
  { key: "racismo", name: "Racismo", desc: "Ofensas de raça, cor e origem." },
  { key: "homofobia", name: "Homofobia e transfobia", desc: "Ofensas a pessoas LGBT." },
  { key: "misoginia", name: "Misoginia", desc: "Ofensas a mulheres." },
  { key: "outros", name: "Outras ofensas", desc: "Violência sexual e ofensas a pessoas com deficiência." },
  { key: "palavrao", name: "Palavrões comuns", desc: "Xingamentos que não atacam um grupo." },
]
const groupName = (k: Group) => GROUPS.find((g) => g.key === k)?.name ?? k

export function FilterTab() {
  const [view, setView] = useState<"blocked" | "released" | "list">("blocked")
  const [rows, setRows] = useState<Blocked[]>([])
  const [terms, setTerms] = useState<Term[]>([])
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const load = useCallback(async () => {
    const [b, t] = await Promise.all([supabase().rpc("admin_blocked_words"), supabase().rpc("admin_filter_terms")])
    if (b.error || t.error) return setMsg({ ok: false, text: (b.error ?? t.error)!.message })
    setRows((b.data ?? []) as Blocked[])
    setTerms((t.data ?? []) as Term[])
  }, [])
  useEffect(() => { load() }, [load])

  const call = async (fn: string, args: Record<string, unknown>, ok: string) => {
    const { error } = await supabase().rpc(fn, args)
    if (error) return setMsg({ ok: false, text: error.message.includes("too_short") ? "Escreva uma palavra com 2 letras ou mais." : error.message })
    setMsg({ ok: true, text: ok })
    load()
  }

  const released = rows.filter((r) => r.released)
  const blocked = rows.filter((r) => !r.released)
  const shown = view === "released" ? released : blocked
  return (
    <main className="admin-main wide">
      {msg && <p className={msg.ok ? "admin-ok" : "admin-msg"}>{msg.text}</p>}
      <section className="admin-card clay">
        <h2>{rich("🛡️ Filtro de palavras")}</h2>
        <p className="admin-sub">
          Vale para papelitos, ideias de categoria e a palavra do desempate. O jogador vê um aviso e precisa trocar a palavra.
          O que for bloqueado aparece aqui, sem o nome de quem escreveu.
        </p>
        <div className="fb-tabs">
          <button className={`chip ${view === "blocked" ? "on" : ""}`} onClick={() => setView("blocked")}>Bloqueadas ({blocked.length})</button>
          <button className={`chip ${view === "released" ? "on" : ""}`} onClick={() => setView("released")}>Liberadas ({released.length})</button>
          <button className={`chip ${view === "list" ? "on" : ""}`} onClick={() => setView("list")}>Lista do filtro ({terms.filter((t) => t.active).length})</button>
          <button className="btn small" onClick={load} aria-label="Atualizar">{rich("🔄")}</button>
        </div>
        {view === "list" ? <TermList terms={terms} call={call} /> : shown.length === 0 ? (
          <p className="admin-empty">{view === "released" ? "Nenhuma palavra liberada." : "Nenhuma palavra bloqueada até agora."}</p>
        ) : (
          <div className="admin-scroll">
            <table className="admin-table">
              <thead><tr><th>Escreveram</th><th>Motivo</th><th>Vezes</th><th>Última vez</th><th /></tr></thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.id}>
                    <td><b>{r.display}</b></td>
                    <td>{groupName(r.category)}<span className="admin-date">pegou em "{r.term}"</span></td>
                    <td>{r.tries}</td>
                    <td>{new Date(r.last_seen).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</td>
                    <td>
                      {r.released
                        ? <button className="btn small" onClick={() => call("admin_blocked_release", { p_id: r.id, p_released: false }, `"${r.display}" voltou a ser bloqueada.`)}>Bloquear de novo</button>
                        : <button className="btn small" onClick={() => call("admin_blocked_release", { p_id: r.id, p_released: true }, `"${r.display}" liberada. Já pode ser usada no jogo.`)}>Liberar</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  )
}

type Call = (fn: string, args: Record<string, unknown>, ok: string) => void

function TermList({ terms, call }: { terms: Term[]; call: Call }) {
  const [text, setText] = useState("")
  const [group, setGroup] = useState<Group>("outros")
  return (
    <>
      <form className="admin-filters" onSubmit={(e) => {
        e.preventDefault()
        call("admin_filter_add", { p_term: text, p_category: group }, `"${text.trim()}" entrou no filtro.`)
        setText("")
      }}>
        <input className="input clay" required maxLength={60} placeholder="Nova palavra ou frase para bloquear" value={text} onChange={(e) => setText(e.target.value)} />
        <select className="admin-select" aria-label="Grupo" value={group} onChange={(e) => setGroup(e.target.value as Group)}>
          {GROUPS.map((g) => <option key={g.key} value={g.key}>{g.name}</option>)}
        </select>
        <button className="btn small">Adicionar</button>
      </form>
      <p className="admin-sub">Toque numa palavra para ligar ou desligar só ela. Acentos, plural com "s" e truques como v1ad0 já são reconhecidos.</p>
      {GROUPS.map((g) => {
        const list = terms.filter((t) => t.category === g.key)
        const on = list.some((t) => t.active)
        return (
          <section key={g.key} className="filter-group">
            <div className="filter-head">
              <div><b>{g.name}</b><div className="muted">{g.desc} {list.filter((t) => t.active).length} de {list.length} ligadas.</div></div>
              <button type="button" role="switch" aria-checked={on} aria-label={g.name} className={`switch ${on ? "on" : ""}`}
                onClick={() => call("admin_filter_group", { p_category: g.key, p_active: !on }, `${g.name}: ${on ? "desligado" : "ligado"}.`)}>
                <span className="knob" />
              </button>
            </div>
            <details open>
              <summary>Palavras deste grupo</summary>
              <div className="filter-terms">
                {list.map((t) => (
                  <button key={t.id} className={t.active ? "on" : ""} aria-pressed={t.active}
                    onClick={() => call("admin_filter_set", { p_id: t.id, p_active: !t.active }, `"${t.term}" ${t.active ? "desligada" : "ligada"}.`)}>{t.term}</button>
                ))}
              </div>
            </details>
          </section>
        )
      })}
    </>
  )
}
