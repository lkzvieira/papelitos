import { Children, cloneElement, Fragment, isValidElement, type ReactElement, type ReactNode } from "react"

import { CHARACTER_DEFS } from "./characters"

// Modelling-clay shading for the SVG art. Every filled, outlined shape gets the same soft light
// (from the top left) and shadow (bottom right) painted over its colour, so characters, bowl and
// icons read as one set. It is all vector: sharp on any screen, and nothing to download.
export const INK = "#2b1d3a"

/** The shared light, once per page. */
export function ClayDefs() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
      <defs dangerouslySetInnerHTML={{ __html: CHARACTER_DEFS }} />
      <defs>
        <radialGradient id="clay-light" cx=".33" cy=".22" r=".95">
          <stop offset="0" stopColor="#fff" stopOpacity=".62" />
          <stop offset=".3" stopColor="#fff" stopOpacity=".16" />
          <stop offset=".52" stopColor="#2b1d3a" stopOpacity="0" />
          <stop offset=".84" stopColor="#2b1d3a" stopOpacity=".26" />
          <stop offset="1" stopColor="#2b1d3a" stopOpacity=".36" />
        </radialGradient>
        <linearGradient id="bowl-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6fdcff" /><stop offset=".55" stopColor="#38b6e6" /><stop offset="1" stopColor="#1c84b8" />
        </linearGradient>
        <linearGradient id="bowl-in" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0d4a70" /><stop offset="1" stopColor="#1f7fae" />
        </linearGradient>
        <linearGradient id="paper-a" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fffdf6" /><stop offset=".49" stopColor="#fbf1da" /><stop offset=".5" stopColor="#efe0bd" /><stop offset="1" stopColor="#f8ecd0" />
        </linearGradient>
      </defs>
    </svg>
  )
}

const SHAPES = new Set(["path", "ellipse", "circle", "rect", "polygon"])
type P = { fill?: string; stroke?: string; strokeWidth?: string | number; children?: ReactNode }

/** Adds the clay light to every filled shape with an ink outline (small details stay flat). */
export function clay(node: ReactNode): ReactNode {
  return Children.map(node, (el) => {
    if (!isValidElement(el)) return el
    const e = el as ReactElement<P>
    if (e.type === Fragment || e.type === "g") return cloneElement(e, {}, clay(e.props.children))
    if (typeof e.type !== "string" || !SHAPES.has(e.type)) return e
    const { fill, stroke, strokeWidth } = e.props
    if (!fill || fill === "none" || fill === INK || stroke !== INK || Number(strokeWidth) < 4) return e
    return (
      <>
        {e}
        {cloneElement(e, { fill: "url(#clay-light)", stroke: "none" })}
        {cloneElement(e, { fill: "none" })}
      </>
    )
  })
}

/** A small folded papelito, for the bowl's pile. */
function Slip({ x, y, r, s = 1 }: { x: number; y: number; r: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
      <rect x="-16" y="-13" width="32" height="26" rx="2.5" fill="url(#paper-a)" stroke={INK} strokeWidth="3.6" />
      <path d="M0 -12 V12 M-15 0 H15" stroke="#2b1d3a" strokeOpacity=".2" strokeWidth="1.4" />
      <path d="M-10 -6 H-4 M5 6 H11" stroke="#2b1d3a" strokeOpacity=".55" strokeWidth="2" strokeLinecap="round" />
    </g>
  )
}

/** The bowl without its face: papelitos inside, rim, body, gloss. Drawn in a 160×110 box (rim at y 36). */
export function BowlBody({ grey = false, papers = true, inside }: { grey?: boolean; papers?: boolean; inside?: ReactNode }) {
  return (
    <>
      <ellipse cx="80" cy="35" rx="72" ry="10" fill={grey ? "#5b5c68" : "url(#bowl-in)"} stroke={INK} strokeWidth="5" />
      {papers && (
        <>
          <Slip x={50} y={24} r={-22} />
          <Slip x={112} y={23} r={20} />
          <Slip x={82} y={15} r={7} s={1.06} />
          <Slip x={64} y={31} r={14} />
          <Slip x={98} y={32} r={-11} />
        </>
      )}
      {inside}
      <path d="M8 35 Q80 57 152 35 Q147 104 80 104 Q13 104 8 35Z" fill={grey ? "#a7a9b4" : "url(#bowl-body)"} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
      {/* light along the rim, gloss on the side, bounce of light under the belly: all clear of the outline */}
      <path d="M17 42.5 Q80 60.5 143 42.5" stroke="#fff" strokeOpacity=".5" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <path d="M22 56 Q26 74 39 84.5" stroke="#fff" strokeOpacity=".75" strokeWidth="6" fill="none" strokeLinecap="round" />
      <path d="M48 90 L50.500 91.3" stroke="#fff" strokeOpacity=".75" strokeWidth="5" strokeLinecap="round" />
      <path d="M92 96 Q123 92 137 65" stroke={grey ? "#fff" : "#8fe9ff"} strokeOpacity=".35" strokeWidth="4" fill="none" strokeLinecap="round" />
    </>
  )
}
