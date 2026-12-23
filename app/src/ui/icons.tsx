import { Fragment, type ReactNode } from "react"
import { clay, INK } from "./clay"

// The game's own icons, in the same clay style, instead of emoji (which change from TV to TV and
// look blurry or empty on old ones). `rich()` swaps them in wherever a text has the emoji.
const PAPER = "#fff8e7", GOLD = "#ffd23f", RED = "#ff5a5f", GREEN = "#2ec4a0", BLUE = "#3fa7f0"
const o = { stroke: INK, strokeWidth: 4, strokeLinejoin: "round" as const, strokeLinecap: "round" as const }
const l = { ...o, fill: "none" }
const medal = (c: string, n: number) => (
  <>
    <path d="M16 4 H28 L34 24 H24Z" fill={RED} {...o} /><path d="M44 4 H32 L26 24 H36Z" fill={BLUE} {...o} />
    <circle cx="30" cy="38" r="17" fill={c} {...o} />
    <text x="30" y="45.5" textAnchor="middle" fontFamily="Fredoka, sans-serif" fontWeight="700" fontSize="21" fill={INK}>{n}</text>
  </>
)
const ART: Record<string, ReactNode> = {
  "🥇": medal(GOLD, 1), "🥈": medal("#dfe3ea", 2), "🥉": medal("#e8a86b", 3),
  "👑": <><path d="M7 47 L4 17 L18 28 L30 9 L42 28 L56 17 L53 47Z" fill={GOLD} {...o} /><path d="M8 47 H52 V54 H8Z" fill="#f2a71b" {...o} /><circle cx="30" cy="38" r="4" fill={RED} /></>,
  "🏆": <><path d="M14 12 H5 Q5 30 18 31 M46 12 H55 Q55 30 42 31" {...l} /><path d="M13 6 H47 Q48 36 30 38 Q12 36 13 6Z" fill={GOLD} {...o} /><path d="M26 38 H34 V46 H26Z" fill="#f2a71b" {...o} /><path d="M17 46 H43 V55 H17Z" fill="#8a5a3b" {...o} /></>,
  "📝": <><path d="M9 6 H43 V54 H9Z" fill={PAPER} {...o} /><path d="M17 17 H35 M17 26 H33 M17 35 H26" stroke={INK} strokeWidth="3" strokeLinecap="round" opacity=".55" /><path d="M29 44 L49 20 L57 27 L37 51 L27 54Z" fill={GOLD} {...o} /></>,
  "🔤": <><path d="M8 8 H52 V52 H8Z" fill={BLUE} {...o} /><path d="M20 43 L30 16 L40 43 M23.5 34 H36.5" stroke={PAPER} strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round" /></>,
  "🏷": <><path d="M6 8 H30 L55 33 L34 55 L8 30Z" fill="#ff9f43" {...o} /><circle cx="18" cy="19" r="4.5" fill={PAPER} stroke={INK} strokeWidth="3" /><path d="M29 30 L41 42 M25 37 L33 45" stroke={INK} strokeWidth="3" strokeLinecap="round" opacity=".55" /></>,
  "🕵": <><path d="M12 27 Q12 5 30 5 Q48 5 48 27Z" fill="#6b5aa8" {...o} /><path d="M3 28 Q30 20 57 28 Q55 35 30 33 Q5 35 3 28Z" fill="#54458c" {...o} /><path d="M12 33 Q12 55 30 55 Q48 55 48 33 Q30 37 12 33Z" fill="#f2c29a" {...o} /><path d="M10 35 Q30 32 50 35 Q50 46 40 46 Q33 46 30 41 Q27 46 20 46 Q10 46 10 35Z" fill={INK} /><circle cx="20" cy="40" r="3" fill={PAPER} /><circle cx="40" cy="40" r="3" fill={PAPER} /><path d="M25 50 Q31 52 36 48" {...l} strokeWidth="3" /></>,
  "✨": <><path d="M8 20 L44 12 L51 42 L15 50Z" fill={GOLD} {...o} /><path d="M26 16 L33 46 M11.5 35 L47.5 27" stroke="#a86a00" strokeOpacity=".45" strokeWidth="2.4" /><path d="M46 2 Q47.5 9 55 11 Q47.5 13 46 20 Q44.5 13 37 11 Q44.5 9 46 2Z" fill="#fff" stroke={INK} strokeWidth="3" strokeLinejoin="round" /><path d="M12 42 Q13 48 19 49 Q13 51 12 57 Q11 51 5 49 Q11 48 12 42Z" fill="#fff" stroke={INK} strokeWidth="3" strokeLinejoin="round" /></>,
  "🎲": <><path d="M30 4 L54 17 V43 L30 56 L6 43 V17Z" fill={RED} {...o} /><path d="M6 17 L30 30 L54 17 M30 30 V56" {...l} strokeWidth="3" /><circle cx="30" cy="17" r="4" fill={PAPER} /><circle cx="14" cy="30" r="3.4" fill={PAPER} /><circle cx="22" cy="42" r="3.4" fill={PAPER} /><circle cx="42" cy="36" r="3.4" fill={PAPER} /></>,
  "🗳": <><path d="M20 4 H42 V26 H20Z" fill={PAPER} {...o} /><path d="M26 12 L30 16 L37 9" {...l} strokeWidth="3.4" /><path d="M5 24 H55 V54 H5Z" fill={BLUE} {...o} /><path d="M14 24 H46" stroke={INK} strokeWidth="6" strokeLinecap="round" /></>,
  "❓": <><circle cx="30" cy="30" r="25" fill={GOLD} {...o} /><path d="M22 23 Q22 15 30 15 Q39 15 39 23 Q39 29 30 32 V36" {...l} strokeWidth="5.5" /><circle cx="30" cy="45" r="3.6" fill={INK} /></>,
  "🧪": <><path d="M21 6 H39 V22 L53 48 Q55 55 48 55 H12 Q5 55 7 48 L21 22Z" fill={PAPER} {...o} /><path d="M15 38 H45 L51 48 Q53 53 47 53 H13 Q7 53 9 48Z" fill={GREEN} /><path d="M17 6 H43 M21 6 V22 L7 48 Q5 55 12 55 H48 Q55 55 53 48 L39 22 V6" {...l} /></>,
  "📊": <><path d="M7 32 H19 V54 H7Z" fill={RED} {...o} /><path d="M24 8 H36 V54 H24Z" fill={GOLD} {...o} /><path d="M41 21 H53 V54 H41Z" fill={GREEN} {...o} /></>,
  "🐞": <><path d="M8 24 H16 M6 38 H14 M52 24 H44 M54 38 H46 M22 10 L18 4 M38 10 L42 4" {...l} /><circle cx="30" cy="17" r="9" fill={INK} /><ellipse cx="30" cy="35" rx="19" ry="20" fill={RED} {...o} /><path d="M30 16 V55" {...l} strokeWidth="3" /><circle cx="21" cy="31" r="3.6" fill={INK} /><circle cx="39" cy="31" r="3.6" fill={INK} /><circle cx="23" cy="44" r="3.2" fill={INK} /><circle cx="37" cy="44" r="3.2" fill={INK} /></>,
  "💡": <><path d="M20 39 Q9 31 11 20 Q14 5 30 5 Q46 5 49 20 Q51 31 40 39 V43 H20Z" fill={GOLD} {...o} /><path d="M21 43 H39 V50 Q39 56 30 56 Q21 56 21 50Z" fill="#c9ced6" {...o} /><path d="M25 28 L30 23 L35 28 V41" {...l} strokeWidth="3" /></>,
  "🔥": <path d="M31 3 Q35 15 44 23 Q54 32 50 43 Q46 56 30 56 Q13 56 10 42 Q8 31 18 23 Q19 29 23 30 Q22 14 31 3Z" fill="#ff7a2f" {...o} />,
  "📜": <><path d="M12 6 H48 V54 H12Z" fill={PAPER} {...o} /><path d="M20 17 H40 M20 26 H40 M20 35 H34" stroke={INK} strokeWidth="3" strokeLinecap="round" opacity=".55" /></>,
  "👀": <><ellipse cx="17" cy="30" rx="13" ry="18" fill="#fff" {...o} /><ellipse cx="43" cy="30" rx="13" ry="18" fill="#fff" {...o} /><circle cx="21" cy="33" r="6" fill={INK} /><circle cx="47" cy="33" r="6" fill={INK} /></>,
  "🙌": <><path d="M14 52 V30 L6 17 Q4 11 9 10 Q13 10 14 14 L18 23 L17 8 Q18 3 22 4 Q25 5 25 9 L27 30 V52Z" fill="#f2c29a" {...o} /><path d="M46 52 V30 L54 17 Q56 11 51 10 Q47 10 46 14 L42 23 L43 8 Q42 3 38 4 Q35 5 35 9 L33 30 V52Z" fill="#f2c29a" {...o} /></>,
  "✍": <><path d="M6 44 H40 V55 H6Z" fill={PAPER} {...o} /><path d="M17 44 L22 31 L45 6 L54 14 L31 39Z" fill={GOLD} {...o} /><path d="M12 50 H28" stroke={INK} strokeWidth="3" strokeLinecap="round" opacity=".55" /></>,
  "✅": <><circle cx="30" cy="30" r="25" fill={GREEN} {...o} /><path d="M18 31 L27 40 L43 21" stroke="#fff" strokeWidth="7" fill="none" strokeLinecap="round" strokeLinejoin="round" /></>,
  "⭐": <path d="M30 4 L38 21 L56 23 L42.5 36 L46 54 L30 45 L14 54 L17.5 36 L4 23 L22 21Z" fill={GOLD} {...o} />,
  "📚": <><path d="M6 40 H50 V54 H6Z" fill={BLUE} {...o} /><path d="M11 24 H55 V40 H11Z" fill={RED} {...o} /><path d="M7 9 H46 V24 H7Z" fill={GREEN} {...o} /><path d="M15 9 V24 M20 24 V40 M41 40 V54" {...l} strokeWidth="3" /></>,
  "🎫": <><path d="M5 15 H55 V25 Q49 30 55 35 V45 H5 V35 Q11 30 5 25Z" fill={GOLD} {...o} /><path d="M39 19 V41" {...l} strokeWidth="3" strokeDasharray="1 6" /><path d="M15 25 H30 M15 34 H26" {...l} strokeWidth="3.4" /></>,
  "🔑": <><path d="M27 27 L51 51 L55 44 M43 43 L49 36" {...l} strokeWidth="11" /><path d="M27 27 L51 51 L55 44 M43 43 L49 36" stroke={GOLD} strokeWidth="4.5" fill="none" strokeLinecap="round" strokeLinejoin="round" /><circle cx="20" cy="20" r="14" fill={GOLD} {...o} /><circle cx="17" cy="17" r="5" fill={PAPER} stroke={INK} strokeWidth="3" /></>,
  "📦": <><path d="M6 20 H54 V54 H6Z" fill="#d9a066" {...o} /><path d="M12 6 H48 L54 20 H6Z" fill="#e8b984" {...o} /><path d="M25 6 H35 V33 H25Z" fill={PAPER} stroke={INK} strokeWidth="3" strokeLinejoin="round" /></>,
  "🔄": <><path d="M12 27 Q15 11 31 11 Q41 11 46 19 M48 33 Q45 49 29 49 Q19 49 14 41" {...l} strokeWidth="13" /><path d="M54 8 L52 27 L35 20Z M6 52 L8 33 L25 40Z" fill={BLUE} {...o} /><path d="M12 27 Q15 11 31 11 Q41 11 46 19 M48 33 Q45 49 29 49 Q19 49 14 41" stroke={BLUE} strokeWidth="6" fill="none" strokeLinecap="round" /></>,
  "🗑": <><path d="M11 18 H49 L45 55 H15Z" fill="#c9cedb" {...o} /><path d="M6 10 H54 V19 H6Z M23 10 V4 H37 V10" fill="#c9cedb" {...o} /><path d="M23 27 L24 46 M30 27 V46 M37 27 L36 46" {...l} strokeWidth="3.4" /></>,
  "💤": <><path d="M6 26 H28 L8 52 H30" {...l} strokeWidth="12" /><path d="M35 6 H52 L36 25 H53" {...l} strokeWidth="11" /><path d="M6 26 H28 L8 52 H30" stroke="#8fc9ff" strokeWidth="5.5" fill="none" strokeLinecap="round" strokeLinejoin="round" /><path d="M35 6 H52 L36 25 H53" stroke="#8fc9ff" strokeWidth="4.5" fill="none" strokeLinecap="round" strokeLinejoin="round" /></>,
  "⏳": <><path d="M14 10 H46 Q46 23 34 30 Q46 37 46 50 H14 Q14 37 26 30 Q14 23 14 10Z" fill={PAPER} {...o} /><path d="M21 18 H39 Q37 24 30 28 Q23 24 21 18Z M19 49 Q22 40 30 38 Q38 40 41 49Z" fill={GOLD} /><path d="M9 5 H51 V12 H9Z M9 48 H51 V55 H9Z" fill="#c98a4b" {...o} /></>,
  "🤝": <><path d="M8 17 H52 V28 H8Z" fill={RED} {...o} /><path d="M8 34 H52 V45 H8Z" fill={GREEN} {...o} /></>,
  "💬": <><path d="M6 8 H54 V42 H30 L17 54 V42 H6Z" fill={BLUE} {...o} /><circle cx="19" cy="25" r="3.5" fill="#fff" /><circle cx="30" cy="25" r="3.5" fill="#fff" /><circle cx="41" cy="25" r="3.5" fill="#fff" /></>,
  "▶": <path d="M14 6 L52 30 L14 54Z" fill={GREEN} {...o} />,
  "⚠": <><path d="M30 5 L56 53 H4Z" fill={GOLD} {...o} /><path d="M30 22 V36" {...l} strokeWidth="6" /><circle cx="30" cy="45" r="3.4" fill={INK} /></>,
  "⏱": <><path d="M24 4 H36 V13 H24Z" fill={RED} {...o} /><circle cx="30" cy="34" r="21" fill={PAPER} {...o} /><path d="M30 34 L38 24" {...l} strokeWidth="5" /></>,
  "🛡": <><path d="M30 4 L52 12 V30 Q50 47 30 56 Q10 47 8 30 V12Z" fill={BLUE} {...o} /><path d="M20 30 L27 38 L41 22" {...l} strokeWidth="6" /></>,
  "💀": <><path d="M12 9 L51 5 L55 47 L16 53Z" fill="#9a5cf0" {...o} /><path d="M33 15 Q46 15 46 27 Q46 33 41 36 V42 H26 V36 Q20 33 20 27 Q20 15 33 15Z" fill={PAPER} stroke={INK} strokeWidth="3.4" strokeLinejoin="round" /><circle cx="27.5" cy="27.500" r="3.8" fill={INK} /><circle cx="39" cy="27.500" r="3.8" fill={INK} /><path d="M31 37.500 V41 M36 37.500 V41" stroke={INK} strokeWidth="2.6" strokeLinecap="round" /></>,
  "🤐": <><circle cx="30" cy="30" r="25" fill={GOLD} {...o} /><circle cx="21" cy="24" r="3.6" fill={INK} /><circle cx="39" cy="24" r="3.6" fill={INK} /><path d="M17 40 H43 M21 36 V44 M27 36 V44 M33 36 V44 M39 36 V44" {...l} strokeWidth="3" /></>,
}

export const ICONS = Object.keys(ART)
export function Icon({ e }: { e: string }) {
  return <svg className="ico" viewBox="0 0 60 60" width="1em" height="1em" aria-hidden="true">{clay(<>{ART[e]}</>)}</svg>
}

const RE = new RegExp(`(${Object.keys(ART).join("|")})\uFE0F?`, "u")
/** The text with its emoji drawn as the game's icons. */
export function rich(text: string): ReactNode {
  const parts = text.split(RE)
  if (parts.length === 1) return text
  return parts.map((p, i) => <Fragment key={i}>{ART[p] ? <Icon e={p} /> : p.replace(/^\uFE0F/, "")}</Fragment>)
}
