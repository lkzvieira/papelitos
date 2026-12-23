/**
 * A papelito folded in four, in CSS 3D. It arrives folded (a quarter of the sheet, nothing written
 * outside), the bottom half swings down, then the right half swings open: both folds take the same
 * time, at one steady pace, with light and shadow following the angle. Give it a new `key` for
 * each new card so it plays again.
 *
 * `fromBowl`: the papelito was just thrown by the bowl and is already in place, so it skips the
 * arrival and starts opening right away.
 *
 * `golden`: the same papelito in gold (Papelito dourado). `cursed`: in purple (Maldição).
 */
export function FoldedPaper({ text, seconds = 0.4, fromBowl = false, golden = false, cursed = false }: { text: string; seconds?: number; fromBowl?: boolean; golden?: boolean; cursed?: boolean }) {
  // A face shows its piece of the whole sheet; x/y = where the piece sits on the sheet (0, .5, .75).
  const face = (x: number, y: number, shade?: string) => (
    <div className="fp-face">
      <div className="fp-sheet" style={{ left: `calc(var(--w) * ${-x})`, top: `calc(var(--h) * ${-y})` }}>{text}</div>
      {shade && <div className={`fp-sh ${shade}`} />}
    </div>
  )
  const back = (shade: string) => (
    <div className="fp-face fp-back"><div className="fp-plain" /><div className={`fp-sh ${shade}`} /></div>
  )
  return (
    <div className="fold-box">
      <div className={`fold-wrap ${golden ? "fp-golden" : cursed ? "fp-cursed" : ""}`}>
        <div className="fp-persp">
          <div className={`fp-card ${fromBowl ? "fp-in" : ""}`} style={{ ["--d" as string]: `${seconds}s` }} role="img" aria-label={text}>
            <div className="fp-top">
              <div className="fp-q">{face(0, 0)}</div>
              <div className="fp-q fp-r">{face(0.5, 0, "fp-shY")}{back("fp-shY")}</div>
              <div className="fp-cast" />
            </div>
            <div className="fp-strip fp-s1">
              <div className="fp-q">{face(0, 0.5, "fp-shX")}{back("fp-shX")}</div>
              <div className="fp-q fp-r">{face(0.5, 0.5, "fp-shY")}{back("fp-shY")}</div>
              <div className="fp-strip fp-s2">
                <div className="fp-q">{face(0, 0.75, "fp-shX")}{back("fp-shX")}</div>
                <div className="fp-q fp-r">{face(0.5, 0.75, "fp-shY")}{back("fp-shY")}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
