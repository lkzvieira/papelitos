import { onlineAvailable, supabase } from "./client"

export type FeedbackKind = "bug" | "suggestion" | "feedback"

export interface FeedbackRow {
  id: number
  created_at: string
  kind: FeedbackKind
  name: string | null
  title: string
  body: string
  lang: string | null
  page: string | null
  user_agent: string | null
  status: "new" | "done"
}

/** Link the QR code points to: the feedback form of this same site. */
export function feedbackUrl(): string {
  return `${location.origin}${location.pathname}#/feedback`
}

export async function sendFeedback(f: { kind: FeedbackKind; name: string; title: string; body: string; lang: string }): Promise<void> {
  if (!onlineAvailable) throw new Error("offline")
  const { error } = await supabase().rpc("submit_feedback", {
    p_kind: f.kind, p_name: f.name, p_title: f.title, p_body: f.body,
    p_lang: f.lang, p_page: document.referrer || location.href, p_user_agent: navigator.userAgent,
  })
  if (error) throw error
}

export async function adminFeedback(): Promise<FeedbackRow[]> {
  const { data, error } = await supabase().rpc("admin_feedback")
  if (error) throw error
  return (data ?? []) as FeedbackRow[]
}

export async function adminFeedbackSet(id: number, status: "new" | "done"): Promise<void> {
  const { error } = await supabase().rpc("admin_feedback_set", { p_id: id, p_status: status })
  if (error) throw error
}
