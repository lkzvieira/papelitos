import type { RoundKey } from "../../../supabase/functions/_shared/engine"

import { clay, INK } from "./clay"

// Round icons drawn in SVG, so they look the same on every TV and phone (emoji don't).
// Clay style: thick ink outline, filled with the round's colour. Sized in em, like text.
const PAPER = "#fff8e7"
const line = { stroke: INK, strokeWidth: 4, strokeLinejoin: "round" as const, strokeLinecap: "round" as const }

function Bubble({ c }: { c: string }) {
  return (
    <>
      <path d="M9 10 H51 Q55 10 55 14 V37 Q55 41 51 41 H29 L16 52 V41 H9 Q5 41 5 37 V14 Q5 10 9 10Z" fill={c} {...line} />
      <circle cx="19" cy="25.5" r="3.6" fill={PAPER} />
      <circle cx="30" cy="25.5" r="3.6" fill={PAPER} />
      <circle cx="41" cy="25.5" r="3.6" fill={PAPER} />
    </>
  )
}

function Mime({ c }: { c: string }) {
  return (
    <>
      {/* striped shirt */}
      <path d="M8 58 Q10 43 30 43 Q50 43 52 58Z" fill={PAPER} {...line} />
      <path d="M15 50 H45 M11 55.5 H49" stroke={c} strokeWidth="4" />
      <path d="M8 58 Q10 43 30 43 Q50 43 52 58Z" fill="none" {...line} />
      {/* white face */}
      <ellipse cx="30" cy="28" rx="14" ry="16" fill={PAPER} {...line} />
      {/* beret */}
      <path d="M14.5 18 Q15 6 31 6 Q46 6 45.5 16 Q31 11 14.5 18Z" fill={INK} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <circle cx="33" cy="4.5" r="2.6" fill={INK} />
      {/* eyes, brows, red lips */}
      <path d="M21 21.5 Q24 19.5 27 21.5 M33 21.5 Q36 19.5 39 21.5" stroke={INK} strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <path d="M24 25 V30 M36 25 V30" stroke={INK} strokeWidth="3.2" strokeLinecap="round" />
      <path d="M22 33.5 L24 31.5 L26 33.5 L24 35.5Z" fill={INK} />
      <ellipse cx="30" cy="37.5" rx="3.6" ry="2.4" fill="#d81e4f" />
    </>
  )
}

function One({ c }: { c: string }) {
  return <path d="M22 17 L33 8 H41 V46 H47 V55 H21 V46 H30 V22 L22 26Z" fill={c} {...line} />
}

function Speaker({ c }: { c: string }) {
  return (
    <>
      <path d="M8 23 H18 L31 11 V49 L18 37 H8Z" fill={c} {...line} />
      <path d="M39 22 Q44 30 39 38 M45 16 Q54 30 45 44" fill="none" {...line} />
    </>
  )
}

const DRAW: Record<RoundKey, (p: { c: string }) => React.ReactNode> = {
  descrever: Bubble,
  mimica: Mime,
  umaPalavra: One,
  barulho: Speaker,
}

export function RoundIcon({ round, color }: { round: RoundKey; color: string }) {
  const Draw = DRAW[round]
  return (
    <svg className="round-svg" viewBox="0 0 60 60" width="1em" height="1em" aria-hidden="true">
      {clay(Draw({ c: color }))}
    </svg>
  )
}
