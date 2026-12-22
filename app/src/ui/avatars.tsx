import { BowlBody, INK } from "./clay"
import { CHARACTERS } from "./characters"

export const AVATARS = CHARACTERS
export const AVATAR_KEYS = Object.keys(CHARACTERS)

/** n = the character's own face, h = happy (their team scores or wins), s = sad (it loses). */
export type Mood = "n" | "h" | "s"

/** The shadow on the ground is its own picture under the art, so it stays flat and still while the art moves. */
function Shadow({ box, cx, cy, rx, ry }: { box: string; cx: number; cy: number; rx: number; ry: number }) {
  return (
    <svg viewBox={box} className="art-shadow" aria-hidden="true">
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={INK} opacity=".24" />
    </svg>
  )
}

export function Avatar({ id, size = 56, bounce = false, mood = "n" }: { id: string; size?: number; bounce?: boolean; mood?: Mood }) {
  const a = AVATARS[id] ?? AVATARS.coxinha
  return (
    <span className={bounce ? "avatar bounce" : "avatar"} style={{ ["--s" as string]: `${size}px` }}>
      <Shadow box="-3 -3 107 105" cx={50} cy={97} rx={27} ry={3.4} />
      {/* Our own generated art (ui/characters.ts), never player input. */}
      <svg viewBox="-3 -3 107 105" className="art" role="img" aria-label={a.label} dangerouslySetInnerHTML={{ __html: a.base + a[mood] + a.top }} />
    </span>
  )
}

export function Bowl({ size = 160, mood = "happy" }: { size?: number; mood?: "happy" | "cheer" | "sleepy" | "lost" }) {
  // "lost": grey, X eyes and a small scared mouth (the room wasn't found).
  const lost = mood === "lost"
  return (
    <span className="bowl" style={{ ["--s" as string]: `${size}px` }}>
    <Shadow box="0 -4 160 114" cx={80} cy={105} rx={48} ry={4} />
    <svg viewBox="0 -4 160 114" className="art" role="img" aria-label="Tigela">
      <BowlBody grey={lost} />
      {!lost && <><ellipse cx="53" cy="77" rx="6" ry="4" fill="#ff8fa3" opacity=".75" /><ellipse cx="107" cy="77" rx="6" ry="4" fill="#ff8fa3" opacity=".75" /></>}
      <g transform="translate(0 4)">
      {lost ? (
        <>
          <path d="M57 57 L71 71 M71 57 L57 71 M89 57 L103 71 M103 57 L89 71" stroke={INK} strokeWidth="5" fill="none" strokeLinecap="round" />
          <ellipse cx="80" cy="87" rx="6" ry="7" fill={INK} />
        </>
      ) : mood === "sleepy" ? (
        <>
          <path d="M56 64 q8 6 16 0 M88 64 q8 6 16 0" stroke={INK} strokeWidth="5" fill="none" strokeLinecap="round" />
          <path d="M72 84 q8 -4 16 0" stroke={INK} strokeWidth="5" fill="none" strokeLinecap="round" />
        </>
      ) : mood === "cheer" ? (
        // Celebrating: laughing eyes and a big open smile.
        <>
          <path d="M55 67 Q63 54 71 67 M89 67 Q97 54 105 67" stroke={INK} strokeWidth="5" fill="none" strokeLinecap="round" />
          <path d="M66 72.5 Q80 76 94 72.5 Q93 91 80 91 Q67 91 66 72.5Z" fill="#5c1023" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
          <path d="M72 85.5 Q80 79.5 88 85.5 Q85.5 89.2 80 89.2 Q74.5 89.2 72 85.5Z" fill="#ff6f86" />
        </>
      ) : (
        <>
          <circle cx="64" cy="64" r="6" fill={INK} />
          <circle cx="96" cy="64" r="6" fill={INK} />
          <circle cx="66" cy="62" r="2" fill="#fff" />
          <circle cx="98" cy="62" r="2" fill="#fff" />
          <path d="M68 80 Q80 92 92 80" stroke={INK} strokeWidth="5" fill="none" strokeLinecap="round" />
        </>
      )}
      </g>
    </svg>
    </span>
  )
}
