import { onlineAvailable, supabase } from "./client"

export type FeedbackKind = "bug" | "suggestion" | "feedback"

export interface FeedbackRow {
  id: number
  created_at: string
  kind: FeedbackKind
  name: string | null
  title: string | null
  body: string
  stars: number | null
  seen: boolean
  lang: string | null
  page: string | null
  user_agent: string | null
  status: "new" | "done"
}

/** Link the QR code points to: the feedback form of this same site. */
export function feedbackUrl(): string {
  return `${location.origin}${location.pathname}#/feedback`
}

export async function sendFeedback(f: { kind: FeedbackKind; name: string; title: string; body: string; stars: number | null; lang: string }): Promise<void> {
  if (!onlineAvailable) throw new Error("offline")
  const { error } = await supabase().rpc("submit_feedback", {
    p_kind: f.kind, p_name: f.name, p_title: f.title, p_body: f.body, p_stars: f.stars,
    p_lang: f.lang, p_page: document.referrer || location.href, p_user_agent: navigator.userAgent,
  })
  if (error) throw error
}

export async function adminFeedback(): Promise<FeedbackRow[]> {
  const { data, error } = await supabase().rpc("admin_feedback")
  if (error) throw error
  return (data ?? []) as FeedbackRow[]
}

/** Ticket flags. Resolved implies seen and moves the ticket to the archive. */
export async function adminFeedbackUpdate(id: number, seen: boolean, done: boolean): Promise<void> {
  const { error } = await supabase().rpc("admin_feedback_update", { p_id: id, p_seen: seen, p_done: done })
  if (error) throw error
}

/** Deletes a ticket for good. */
export async function adminFeedbackDelete(id: number): Promise<void> {
  const { error } = await supabase().rpc("admin_feedback_delete", { p_id: id })
  if (error) throw error
}
