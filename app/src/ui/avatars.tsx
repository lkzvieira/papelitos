// Placeholder "clay" avatars drawn in SVG. They get replaced in the visual overhaul.
import { BowlBody, clay, INK } from "./clay"

function Face({ y = 58, x = 50 }: { y?: number; x?: number }) {
  return (
    <g>
      <circle cx={x - 10} cy={y} r="4.5" fill={INK} />
      <circle cx={x + 10} cy={y} r="4.5" fill={INK} />
      <circle cx={x - 8.5} cy={y - 1.5} r="1.4" fill="#fff" />
      <circle cx={x + 11.5} cy={y - 1.5} r="1.4" fill="#fff" />
      <path d={`M${x - 8} ${y + 9} Q${x} ${y + 16} ${x + 8} ${y + 9}`} stroke={INK} strokeWidth="4" fill="none" strokeLinecap="round" />
      <ellipse cx={x - 18} cy={y + 8} rx="4" ry="2.5" fill="#ff8fa3" opacity=".7" />
      <ellipse cx={x + 18} cy={y + 8} rx="4" ry="2.5" fill="#ff8fa3" opacity=".7" />
    </g>
  )
}

const shine = (cx: number, cy: number, rx = 9, ry = 6) => (
  <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="#fff" opacity=".45" transform={`rotate(-30 ${cx} ${cy})`} />
)

export const AVATARS: Record<string, { label: string; draw: () => React.ReactNode }> = {
  coxinha: {
    label: "Coxinha",
    draw: () => (
      <>
        <path d="M50 10 C62 28 86 52 82 72 C79 88 21 88 18 72 C14 52 38 28 50 10Z" fill="#e8913a" stroke={INK} strokeWidth="5" />
        {shine(38, 40)}
        <Face y={62} />
      </>
    ),
  },
  paoDeQueijo: {
    label: "Pão de queijo",
    draw: () => (
      <>
        <ellipse cx="50" cy="56" rx="38" ry="32" fill="#f6c453" stroke={INK} strokeWidth="5" />
        <circle cx="30" cy="40" r="3" fill="#d99a2b" />
        <circle cx="70" cy="44" r="3" fill="#d99a2b" />
        <circle cx="62" cy="30" r="2.5" fill="#d99a2b" />
        {shine(36, 36)}
        <Face y={58} />
      </>
    ),
  },
  brigadeiro: {
    label: "Brigadeiro",
    draw: () => (
      <>
        <path d="M18 70 L26 92 L74 92 L82 70Z" fill="#e46aa0" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <circle cx="50" cy="52" r="32" fill="#5a3324" stroke={INK} strokeWidth="5" />
        {[[34, 30], [58, 26], [70, 42], [40, 44], [28, 56], [62, 60]].map(([x, y], i) => (
          <rect key={i} x={x} y={y} width="6" height="3" rx="1.5" fill={["#ffd23f", "#7bdff2", "#ff6b6b"][i % 3]} transform={`rotate(${i * 40} ${x} ${y})`} />
        ))}
        <Face y={58} />
      </>
    ),
  },
  abacaxi: {
    label: "Abacaxi",
    draw: () => (
      <>
        <path d="M50 26 L38 4 L48 14 L50 2 L54 14 L64 4Z" fill="#4caf50" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
        <ellipse cx="50" cy="60" rx="30" ry="34" fill="#ffc93c" stroke={INK} strokeWidth="5" />
        <path d="M28 46 L72 80 M24 64 L56 90 M44 30 L76 56 M72 44 L32 82 M58 30 L24 60 M76 64 L50 90" stroke="#d99a2b" strokeWidth="2.5" opacity=".6" />
        {shine(38, 42)}
        <Face y={60} />
      </>
    ),
  },
  caju: {
    label: "Caju",
    draw: () => (
      <>
        <path d="M24 30 C24 12 76 12 76 30 L70 70 C66 80 34 80 30 70Z" fill="#ff5a5f" stroke={INK} strokeWidth="5" />
        <path d="M34 78 C26 94 52 98 54 86 C56 80 46 78 42 80" fill="#9c6b3c" stroke={INK} strokeWidth="5" />
        {shine(38, 30)}
        <Face y={46} />
      </>
    ),
  },
  chinelo: {
    label: "Chinelo",
    draw: () => (
      <>
        <rect x="26" y="6" width="48" height="88" rx="24" fill="#3a86ff" stroke={INK} strokeWidth="5" />
        <path d="M32 46 L50 30 L68 46" stroke="#ffd23f" strokeWidth="7" fill="none" strokeLinecap="round" />
        <rect x="30" y="80" width="40" height="5" rx="2.5" fill="#ffd23f" />
        {shine(38, 22, 6, 9)}
        <Face y={62} />
      </>
    ),
  },
  coco: {
    label: "Coco",
    draw: () => (
      <>
        <circle cx="50" cy="56" r="36" fill="#6fcf6f" stroke={INK} strokeWidth="5" />
        <path d="M62 6 L58 34" stroke="#ff6bb5" strokeWidth="6" strokeLinecap="round" />
        <path d="M62 6 L74 4" stroke="#ff6bb5" strokeWidth="6" strokeLinecap="round" />
        <ellipse cx="56" cy="26" rx="10" ry="4" fill="#fff6d6" stroke={INK} strokeWidth="3" />
        {shine(34, 42)}
        <Face y={62} />
      </>
    ),
  },
  picole: {
    label: "Picolé",
    draw: () => (
      <>
        <rect x="44" y="70" width="12" height="26" rx="5" fill="#e0b07a" stroke={INK} strokeWidth="4" />
        <rect x="22" y="6" width="56" height="70" rx="26" fill="#b388ff" stroke={INK} strokeWidth="5" />
        <path d="M22 30 Q50 40 78 30" stroke="#fff" strokeWidth="6" fill="none" opacity=".5" />
        {shine(34, 22)}
        <Face y={50} />
      </>
    ),
  },
  cocozinho: {
    label: "Cocozinho",
    draw: () => (
      <>
        <path d="M12 84 Q8 70 24 68 H76 Q92 70 88 84 Q86 95 74 95 H26 Q14 95 12 84Z" fill="#8b5a2b" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <path d="M20 68 Q18 52 34 50 H66 Q82 52 80 68Z" fill="#8b5a2b" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <path d="M32 50 Q30 36 44 33 Q50 24 54 10 Q59 25 64 33 Q72 38 68 50Z" fill="#8b5a2b" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        {shine(43, 40, 6, 4)}
        {shine(32, 58, 7, 4)}
        <Face y={76} />
      </>
    ),
  },
  cimento: {
    label: "Saco de cimento",
    draw: () => (
      <>
        <path d="M22 14 H78 Q85 14 84 22 L87 84 Q87 93 78 93 H22 Q13 93 13 84 L16 22 Q15 14 22 14Z" fill="#d9c9a3" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <path d="M20 23 H80" stroke={INK} strokeWidth="2.5" strokeDasharray="4 3" />
        <rect x="16" y="60" width="68" height="20" rx="3" fill="#8e959c" stroke={INK} strokeWidth="3" />
        <text x="50" y="74.5" textAnchor="middle" fontFamily="Fredoka, system-ui, sans-serif" fontWeight="700" fontSize="11" fill="#fff8e7" letterSpacing="1">CIMENTO</text>
        <circle cx="10" cy="90" r="3" fill="#b9b2a2" />
        <circle cx="16" cy="96" r="2.2" fill="#b9b2a2" />
        <circle cx="90" cy="94" r="2.6" fill="#b9b2a2" />
        {shine(30, 32, 7, 5)}
        <Face y={38} />
      </>
    ),
  },
  miguelangelo: {
    label: "Miguelângelo",
    draw: () => (
      <>
        {/* brush behind the body */}
        <path d="M58 70 L92 30" stroke={INK} strokeWidth="8" strokeLinecap="round" />
        <path d="M58 70 L92 30" stroke="#d1924a" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M89 27 L96 20 L98 31Z" fill="#3fa7f0" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
        <path d="M50 24 C74 24 86 42 86 60 C86 80 70 90 50 90 C30 90 14 80 14 60 C14 42 26 24 50 24Z" fill="#f2c29a" stroke={INK} strokeWidth="5" />
        {shine(34, 44)}
        {/* curls under the beret */}
        <circle cx="20" cy="38" r="6" fill="#7a4a2a" stroke={INK} strokeWidth="3.5" />
        <circle cx="80" cy="36" r="6" fill="#7a4a2a" stroke={INK} strokeWidth="3.5" />
        {/* tilted beret */}
        <path d="M50 14 L52 7" stroke={INK} strokeWidth="4" strokeLinecap="round" />
        <path d="M20 34 Q18 14 50 12 Q80 11 82 26 Q74 34 54 31 Q36 29 20 34Z" fill="#c8423a" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        {shine(38, 20, 7, 3.5)}
        <Face y={56} />
        {/* goatee */}
        <path d="M45 76 Q50 75 55 76 L50 85Z" fill="#7a4a2a" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
        {/* palette with the four round colours */}
        <path d="M4 82 Q4 70 18 69 Q32 68 33 79 Q34 86 26 86 Q22 87 22 91 Q21 96 13 95 Q4 94 4 82Z" fill="#e0b57c" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
        <circle cx="13" cy="76" r="2.8" fill="#3fa7f0" />
        <circle cx="22" cy="74" r="2.8" fill="#ef9f27" />
        <circle cx="10" cy="86" r="2.8" fill="#5fae3b" />
        <circle cx="28" cy="80" r="2.8" fill="#d4537e" />
      </>
    ),
  },
  cachorro: {
    label: "Cachorrinho",
    draw: () => (
      <>
        <path d="M22 30 Q6 34 8 58 Q10 70 20 66 Q26 50 30 38Z" fill="#8a5a34" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <path d="M78 30 Q94 34 92 58 Q90 70 80 66 Q74 50 70 38Z" fill="#8a5a34" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <ellipse cx="50" cy="56" rx="34" ry="32" fill="#e0a868" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <ellipse cx="62" cy="40" rx="9" ry="7" fill="#c98a4c" />{shine(36, 38, 9, 6)}<Face x={50} y={56} />
        <ellipse cx="50" cy="62" rx="4.5" ry="3.2" fill={INK} />
        <path d="M47 70 Q50 78 53 70Z" fill="#ff6b81" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      </>
    ),
  },
  gato: {
    label: "Gatinho",
    draw: () => (
      <>
        <path d="M20 44 L22 10 L44 28Z" fill="#a7adbd" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <path d="M80 44 L78 10 L56 28Z" fill="#a7adbd" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <path d="M24 32 L25 18 L35 27Z" fill="#ff9fb2" />
        <path d="M76 32 L75 18 L65 27Z" fill="#ff9fb2" />
        <ellipse cx="50" cy="58" rx="36" ry="30" fill="#a7adbd" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <path d="M42 30 Q44 38 42 44 M50 29 V44 M58 30 Q56 38 58 44" stroke="#868c9c" strokeWidth="3" fill="none" strokeLinecap="round" />{shine(30, 46, 9, 6)}<Face x={50} y={58} />
        <path d="M47 62 H53 L50 65.5Z" fill="#ff6b81" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        <path d="M14 62 H28 M15 69 L28 66 M86 62 H72 M85 69 L72 66" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
      </>
    ),
  },
  papaiNoel: {
    label: "Papai Noel",
    draw: () => (
      <>
        <ellipse cx="50" cy="56" rx="32" ry="30" fill="#f2c29a" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <path d="M16 54 Q12 78 26 90 Q34 98 42 94 Q50 100 58 94 Q66 98 74 90 Q88 78 84 54 Q78 68 66 68 Q50 72 34 68 Q22 68 16 54Z" fill="#ffffff" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <path d="M43 75 Q50 86 57 75Z" fill="#8a2a3a" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M50 68 Q43 61 34 64 Q28 70 36 73 Q44 74 50 70 Q56 74 64 73 Q72 70 66 64 Q57 61 50 68Z" fill="#ffffff" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
        <ellipse cx="50" cy="61" rx="4.5" ry="3.5" fill="#e8786a" stroke={INK} strokeWidth="2.5" />
        <circle cx="40" cy="50" r="4.2" fill={INK} />
        <circle cx="60" cy="50" r="4.2" fill={INK} />
        <circle cx="41.4" cy="48.6" r="1.3" fill="#fff" />
        <circle cx="61.4" cy="48.6" r="1.3" fill="#fff" />
        <ellipse cx="29" cy="58" rx="4" ry="2.5" fill="#ff8fa3" opacity=".7" />
        <ellipse cx="71" cy="58" rx="4" ry="2.5" fill="#ff8fa3" opacity=".7" />
        <path d="M18 33 Q28 4 60 5 Q80 7 90 27 L82 32Z" fill="#d93b3b" stroke={INK} strokeWidth="5" strokeLinejoin="round" />{shine(40, 16, 8, 3.5)}<path d="M14 36 Q14 28 24 28 H76 Q86 28 86 36 Q86 44 76 42 H24 Q14 44 14 36Z" fill="#ffffff" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <circle cx="89" cy="29" r="7" fill="#ffffff" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
      </>
    ),
  },
  vinho: {
    label: "Vinho",
    draw: () => (
      <>
        <path d="M40 6 H60 V28 Q60 34 66 38 Q78 46 78 60 V86 Q78 94 70 94 H30 Q22 94 22 86 V60 Q22 46 34 38 Q40 34 40 28Z" fill="#6b1f3a" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <path d="M40 6 H60 V20 H40Z" fill="#c8423a" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <rect x="27" y="52" width="46" height="34" rx="6" fill="#f3e7cc" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <path d="M34 46 Q40 40 44 40" stroke="#fff" strokeWidth="4" opacity=".45" fill="none" strokeLinecap="round" />
        <rect x="30" y="60" width="6" height="22" rx="3" fill="#fff" opacity=".0" />
        <Face x={50} y={64} />
      </>
    ),
  },
  macaco: {
    label: "Macaquinho",
    draw: () => (
      <>
        <circle cx="14" cy="52" r="11" fill="#6b4024" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <circle cx="14" cy="52" r="5.5" fill="#e8b98a" />
        <circle cx="78" cy="50" r="11" fill="#6b4024" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <circle cx="78" cy="50" r="5.5" fill="#e8b98a" />
        <ellipse cx="46" cy="54" rx="31" ry="30" fill="#6b4024" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <path d="M40 26 Q44 16 50 26 Q54 18 58 27" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
        <path d="M46 44 Q36 34 26 42 Q18 56 28 70 Q36 82 46 82 Q56 82 64 70 Q74 56 66 42 Q56 34 46 44Z" fill="#e8b98a" stroke={INK} strokeWidth="3" strokeLinejoin="round" />{shine(30, 40, 7, 4)}<Face x={46} y={54} />
        <ellipse cx="64" cy="62" rx="4" ry="2.5" fill="#ff8fa3" opacity=".7" />
        <path d="M93 60 Q89 55 93 51 Q97 47 93 42" fill="none" stroke="#c9ced6" strokeWidth="3" strokeLinecap="round" />
        <rect x="58" y="74" width="6" height="6" rx="2" fill="#7d8693" stroke={INK} strokeWidth="3" />
        <rect x="92" y="74" width="6" height="6" rx="2" fill="#7d8693" stroke={INK} strokeWidth="3" />
        <path d="M62 70 H94 V88 Q94 96 86 96 H70 Q62 96 62 88Z" fill="#9aa3ad" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <rect x="60" y="64" width="36" height="8" rx="4" fill="#c2c9d1" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <ellipse cx="70" cy="80" rx="3" ry="6" fill="#fff" opacity=".45" />
      </>
    ),
  },
  rena: {
    label: "Rena",
    draw: () => (
      <>
        <path d="M34 36 Q30 22 26 8 M31 26 Q24 22 18 16 M28 18 Q32 12 36 8 M66 36 Q70 22 74 8 M69 26 Q76 22 82 16 M72 18 Q68 12 64 8" stroke={INK} strokeWidth="9" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M34 36 Q30 22 26 8 M31 26 Q24 22 18 16 M28 18 Q32 12 36 8 M66 36 Q70 22 74 8 M69 26 Q76 22 82 16 M72 18 Q68 12 64 8" stroke="#d9b27c" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <ellipse cx="16" cy="42" rx="10" ry="6" fill="#9a6338" stroke={INK} strokeWidth="5" strokeLinejoin="round" transform="rotate(-25 16 42)" />
        <ellipse cx="84" cy="42" rx="10" ry="6" fill="#9a6338" stroke={INK} strokeWidth="5" strokeLinejoin="round" transform="rotate(25 84 42)" />
        <ellipse cx="50" cy="58" rx="32" ry="30" fill="#9a6338" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <ellipse cx="50" cy="70" rx="20" ry="13" fill="#e3c39a" />
        {shine(34, 44, 9, 6)}
        <Face x={50} y={52} />
        <ellipse cx="50" cy="57" rx="4.2" ry="3.2" fill="#4a2a18" stroke={INK} strokeWidth="2" />
      </>
    ),
  },
  duende: {
    label: "Duende",
    draw: () => (
      <>
        <path d="M14 50 L4 38 L20 44Z" fill="#f2c29a" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <path d="M86 50 L96 38 L80 44Z" fill="#f2c29a" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <path d="M24 76 L30 96 L42 84 L50 98 L58 84 L70 96 L76 76Z" fill="#d93b3b" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <ellipse cx="50" cy="58" rx="32" ry="30" fill="#f2c29a" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <path d="M20 40 Q30 4 62 2 Q78 10 84 28 L80 40Z" fill="#3e9b4f" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <circle cx="82" cy="28" r="6" fill="#ffd23f" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <path d="M16 42 Q16 34 26 34 H74 Q84 34 84 42 Q84 48 74 47 H26 Q16 48 16 42Z" fill="#d93b3b" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        {shine(42, 16, 7, 3.5)}
        <Face x={50} y={60} />
      </>
    ),
  },
  bonecoDeNeve: {
    label: "Boneco de neve",
    draw: () => (
      <>
        <ellipse cx="50" cy="58" rx="32" ry="30" fill="#f7fbff" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <ellipse cx="62" cy="72" rx="14" ry="9" fill="#dfe8f2" />
        <path d="M22 76 Q50 90 78 76 L80 84 Q50 98 20 84Z" fill="#d93b3b" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <path d="M64 84 L70 98 L80 92 L72 82Z" fill="#d93b3b" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <rect x="30" y="24" width="40" height="7" rx="3" fill="#2b2a33" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <path d="M36 26 V6 Q36 3 40 3 H60 Q64 3 64 6 V26Z" fill="#2b2a33" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <path d="M37 18 H63" stroke="#d93b3b" strokeWidth="5" />
        {shine(34, 44, 9, 6)}
        <Face x={50} y={49} />
        <path d="M48 51.5 L62 53.5 L48 56Z" fill="#f28c28" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      </>
    ),
  },
  presente: {
    label: "Presente",
    draw: () => (
      <>
        <path d="M48 22 Q30 2 22 12 Q18 24 48 24Z M52 22 Q70 2 78 12 Q82 24 52 24Z" fill="#ffd23f" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <rect x="18" y="38" width="64" height="54" rx="6" fill="#3fa7f0" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <rect x="46" y="38" width="8" height="54" fill="#ffd23f" stroke={INK} strokeWidth="3" />
        <rect x="12" y="22" width="76" height="18" rx="5" fill="#3fa7f0" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <rect x="46" y="22" width="8" height="18" fill="#ffd23f" stroke={INK} strokeWidth="3" />
        <circle cx="50" cy="22" r="5" fill="#ffd23f" stroke={INK} strokeWidth="3" />
        {shine(26, 30, 7, 3)}
        <Face x={50} y={62} />
      </>
    ),
  },
}

export const AVATAR_KEYS = Object.keys(AVATARS)

/** The shadow on the ground is its own picture under the art, so it stays flat and still while the art moves. */
function Shadow({ box, cx, cy, rx, ry }: { box: string; cx: number; cy: number; rx: number; ry: number }) {
  return (
    <svg viewBox={box} className="art-shadow" aria-hidden="true">
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={INK} opacity=".24" />
    </svg>
  )
}

export function Avatar({ id, size = 56, bounce = false }: { id: string; size?: number; bounce?: boolean }) {
  const a = AVATARS[id] ?? AVATARS.coxinha
  return (
    <span className={bounce ? "avatar bounce" : "avatar"} style={{ ["--s" as string]: `${size}px` }}>
      <Shadow box="0 0 100 100" cx={50} cy={96} rx={27} ry={3.6} />
      <svg viewBox="0 0 100 100" className="art" role="img" aria-label={a.label}>
        {clay((a.draw() as React.ReactElement<{ children: React.ReactNode }>).props.children)}
      </svg>
    </span>
  )
}

export function Bowl({ size = 160, mood = "happy" }: { size?: number; mood?: "happy" | "wow" | "sleepy" | "lost" }) {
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
      ) : (
        <>
          <circle cx="64" cy="64" r="6" fill={INK} />
          <circle cx="96" cy="64" r="6" fill={INK} />
          <circle cx="66" cy="62" r="2" fill="#fff" />
          <circle cx="98" cy="62" r="2" fill="#fff" />
          {mood === "wow" ? (
            <ellipse cx="80" cy="84" rx="8" ry="9" fill={INK} />
          ) : (
            <path d="M68 80 Q80 92 92 80" stroke={INK} strokeWidth="5" fill="none" strokeLinecap="round" />
          )}
        </>
      )}
      </g>
    </svg>
    </span>
  )
}
