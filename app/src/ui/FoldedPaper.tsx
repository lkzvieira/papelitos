/**
 * A papelito folded in four. It arrives folded, waits a beat, then opens in two folds
 * (right half, then bottom half) to show the word. Give it a new `key` for each new card
 * so the unfold plays again.
 *
 * The paper is cut into four quadrants that each show their quarter of the full sheet.
 * Folded, the backs of the flaps are on top, so nothing written shows until it opens.
 */
export function FoldedPaper({ text, seconds = 0.4 }: { text: string; seconds?: number }) {
  const quarter = (left: string, top: string) => (
    <div className="fold-face">
      <div className="fold-sheet" style={{ left, top }}>{text}</div>
    </div>
  )
  const back = <div className="fold-face fold-back"><div className="fold-plain" /></div>
  return (
    <div className="fold-box">
    <div className="fold-wrap">
      <div className="fold-persp">
        <div className="fold-card" style={{ ["--d" as string]: `${seconds}s` }} aria-label={text} role="img">
          <div className="fold-row">
            <div className="fold-q" style={{ left: 0 }}>{quarter("0", "0")}</div>
            <div className="fold-q fold-r">{quarter("-100%", "0")}{back}</div>
          </div>
          <div className="fold-row fold-bottom">
            <div className="fold-q" style={{ left: 0 }}>{quarter("0", "-100%")}{back}</div>
            <div className="fold-q fold-r">{quarter("-100%", "-100%")}{back}</div>
          </div>
        </div>
      </div>
    </div>
    </div>
  )
}
