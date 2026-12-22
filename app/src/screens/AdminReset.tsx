import { useEffect, useState } from "react"
import { supabase } from "../net/client"
import { rich } from "../ui/icons"
import { CodeStep } from "./AdminTwoStep"

/*
  "Forgot my password" for admins. The link goes only to the account's inbox, works once and
  expires. The answer on screen is always the same, so it never tells which email is an admin's.
*/

const MIN = 12

/** Did this page open from the link in the email? Read once, before the session code clears the address. */
export const resetLink: "ok" | "expired" | null = /[#&]type=recovery(&|$)/.test(location.hash)
  ? "ok"
  : /[#&]error_code=/.test(location.hash) ? "expired" : null

export function ForgotPassword({ email: initial, onBack }: { email: string; onBack: () => void }) {
  const [email, setEmail] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    // Whatever the server says (no such account, too many requests), the screen says the same.
    await supabase().auth.resetPasswordForEmail(email.trim(), { redirectTo: `${location.origin}${location.pathname}` }).catch(() => {})
    setBusy(false)
    setSent(true)
  }
  return (
    <form className="admin-card clay stack" onSubmit={submit}>
      <h2>Esqueci a senha</h2>
      {sent ? (
        <p className="admin-ok">Se esse email for de um admin, o link para criar uma senha nova chega em alguns minutos. Olhe também o spam. Se não chegar, espere uma hora e peça de novo.</p>
      ) : (
        <>
          <p className="admin-sub">Digite o email da sua conta de admin. Você recebe um link para criar uma senha nova.</p>
          <input className="input clay" type="email" required placeholder="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <button className="btn clay primary" disabled={busy}>Enviar link</button>
        </>
      )}
      <button type="button" className="btn small" onClick={onBack}>Voltar</button>
    </form>
  )
}

/** Opened from the email: choose the new password (after the 6-digit code, if two-step sign-in is on). */
export function ResetPassword({ onDone }: { onDone: () => void }) {
  const [stage, setStage] = useState<"loading" | "code" | "form" | "expired">(resetLink === "ok" ? "loading" : "expired")
  const [pass, setPass] = useState("")
  const [again, setAgain] = useState("")
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  const check = async () => {
    const { auth } = supabase()
    const { data } = await auth.getSession()
    if (!data.session || data.session.user.is_anonymous) return setStage("expired")
    const { data: level } = await auth.mfa.getAuthenticatorAssuranceLevel()
    setStage(level?.nextLevel === "aal2" && level.currentLevel !== "aal2" ? "code" : "form")
  }
  useEffect(() => { if (stage === "loading") check().catch(() => setStage("expired")) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (pass.length < MIN) return setMsg(`A senha precisa ter pelo menos ${MIN} caracteres.`)
    if (pass !== again) return setMsg("As duas senhas estão diferentes.")
    setBusy(true)
    setMsg(null)
    const { auth } = supabase()
    const { error } = await auth.updateUser({ password: pass })
    setBusy(false)
    if (error) return setMsg(error.code === "same_password" ? "Essa já é a sua senha atual. Escolha outra." : "Não deu pra trocar. Peça um link novo e tente de novo.")
    await auth.signOut({ scope: "others" })
    onDone()
  }

  if (stage === "loading") return <p>Carregando…</p>
  if (stage === "code") return <CodeStep onDone={() => { check() }} onCancel={onDone} />
  if (stage === "expired")
    return (
      <div className="admin-card clay stack">
        <h2>Link vencido</h2>
        <p className="admin-sub">Esse link já foi usado ou passou do prazo. Peça outro em "Esqueci a senha".</p>
        <button className="btn clay primary" onClick={onDone}>Ir para o login</button>
      </div>
    )
  return (
    <form className="admin-card clay stack" onSubmit={submit}>
      <h2>{rich("🔑 Senha nova")}</h2>
      <p className="admin-sub">Pelo menos {MIN} caracteres. Use uma que não exista em nenhum outro site.</p>
      <input className="input clay" type="password" required placeholder="senha nova" autoComplete="new-password" value={pass} onChange={(e) => setPass(e.target.value)} />
      <input className="input clay" type="password" required placeholder="repita a senha" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
      <button className="btn clay primary" disabled={busy || !pass || !again}>Salvar e entrar</button>
      {msg && <p className="admin-msg">{msg}</p>}
    </form>
  )
}
