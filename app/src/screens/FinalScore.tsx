import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react"
import type { PublicView, Team } from "../../../supabase/functions/_shared/engine"
import { useT } from "../i18n"
import { playerName, useRounds, useTeams } from "../ui/common"
import { planFinale, type BowlPlan, type Piece } from "./finalePhysics"
import { BowlBody } from "../ui/clay"
import { rich } from "../ui/icons"
import "./finale.css"

interface Step { chip: ReactNode; label: ReactNode; gains: [number, number]; detail: string }

const MS_PER_POINT = 110
const W = 1920, H = 1080

/**
 * End of game on the TV: the score counts up round by round, then the best-papelito votes;
 * then the winner stomps the loser 3 times, the loser pops and the papelitos burst out,
 * the winner sign appears and the bowl sucks everything up. Calls onDone when it's over.
 * Drawn on a fixed 1920×1080 stage scaled to fit the screen.
 */
export function FinalScore({ pub, winner, onDone }: { pub: PublicView; winner: Team; onDone: () => void }) {
  const L = useT()
  const TEAMS = useTeams()
  const ROUNDS = useRounds()

  const steps: Step[] = pub.rounds.map((r, i) => ({
    chip: <>{ROUNDS[r].icon} Round {i + 1}</>,
    label: <>{ROUNDS[r].icon} Round {i + 1} · {ROUNDS[r].name}</>,
    gains: (pub.roundScores?.[i] ?? [0, 0]) as [number, number],
    detail: "",
  }))
  const podium = pub.voteResult?.podium ?? []
  for (const place of [3, 2, 1] as const) {
    const these = podium.filter((p) => p.place === place)
    if (!these.length) continue
    const gains: [number, number] = [0, 0]
    for (const p of these) if (p.team !== null) gains[p.team] += p.bonus
    steps.push({
      chip: rich(L.bestPlace(place).split(" ").slice(0, 2).join(" ")),
      label: rich(`${L.bestPlace(place)} · ${these.map((p) => p.text).join(" / ")}`),
      gains,
      detail: these.map((p) => L.writtenBy(playerName(pub, p.authorId), p.team !== null ? TEAMS[p.team].name : "?")).join(" · "),
    })
  }

  const [step, setStep] = useState(-1)
  const [shown, setShown] = useState<[number, number]>([0, 0])
  const [beat, setBeat] = useState(false)
  const [plan, setPlan] = useState<{ pieces: Piece[]; bowl: BowlPlan } | null>(null)
  const done = step >= steps.length

  // Stage scaling and measuring.
  const box = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const row = useRef<HTMLDivElement>(null)
  const label = useRef<HTMLDivElement>(null)
  const chips = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    // Fit the visible screen. The box is fixed to the viewport, but some TV browsers report odd sizes,
    // so it never goes bigger than the window and never falls back to full size when a size reads 0.
    const fit = () => {
      const w = Math.min(el.clientWidth || innerWidth, innerWidth || el.clientWidth)
      const h = Math.min(el.clientHeight || innerHeight, innerHeight || el.clientHeight)
      const s = Math.min(w / W, h / H)
      setScale(s > 0 && isFinite(s) ? s : Math.min(innerWidth / W, innerHeight / H) || 0.5)
    }
    fit()
    addEventListener("resize", fit)
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(fit) : null
    ro?.observe(el)
    return () => {
      removeEventListener("resize", fit)
      ro?.disconnect()
    }
  }, [])

  const doneRef = useRef(onDone)
  doneRef.current = onDone
  const stepsRef = useRef(steps)
  stepsRef.current = steps

  // The whole show is one timeline of timeouts, started once.
  useEffect(() => {
    const timers: number[] = []
    const later = (ms: number, f: () => void) => timers.push(window.setTimeout(f, ms))
    let cur: [number, number] = [0, 0]
    const measure = () => {
      const R = stage.current!.getBoundingClientRect()
      const k = R.width / W || 1
      const rel = (el: HTMLElement) => {
        const r = el.getBoundingClientRect()
        return { l: (r.left - R.left) / k, r: (r.right - R.left) / k, t: (r.top - R.top) / k }
      }
      const rr = row.current!.getBoundingClientRect()
      const oy = ((rr.top + rr.bottom) / 2 - R.top) / k
      return { oy, list: [rel(label.current!), rel(chips.current!)] }
    }
    const finale = () => {
      const { oy, list } = measure()
      const p = planFinale(oy, list, winner)
      setPlan(p)
      later(p.bowl.doneAt * 1000 + 600, () => doneRef.current())
    }
    const next = (i: number) => {
      const all = stepsRef.current
      setStep(i)
      if (i >= all.length) { later(1300, finale); return }
      const target: [number, number] = [cur[0] + all[i].gains[0], cur[1] + all[i].gains[1]]
      const count = () => {
        const n: [number, number] = [Math.min(cur[0] + 1, target[0]), Math.min(cur[1] + 1, target[1])]
        if (n[0] === cur[0] && n[1] === cur[1]) { later(1100, () => next(i + 1)); return }
        cur = n
        setShown(n)
        setBeat((b) => !b)
        later(MS_PER_POINT, count)
      }
      later(700, count)
    }
    later(1200, () => next(0))
    return () => timers.forEach((t) => window.clearTimeout(t))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // The papelitos' flights, spins and the suction run as Web Animations with plain numbers, so the
  // graphics chip moves them on its own (CSS keyframes with custom properties made the browser
  // recompute every papelito on every frame, which lagged on TVs).
  useEffect(() => {
    if (!plan || !stage.current) return
    const els = stage.current.querySelectorAll<HTMLElement>(".fz-suck")
    const anims: Animation[] = []
    const px = (v: string | undefined) => v ?? "0px"
    plan.pieces.forEach((p, i) => {
      const suck = els[i]
      const conf = suck?.firstElementChild as HTMLElement | null
      const spin = conf?.firstElementChild as HTMLElement | null
      if (!suck || !conf || !spin || !suck.animate) return
      const fl: Keyframe[] = []
      for (let k = 0; k < 16; k++) fl.push({ offset: k / 15, opacity: k === 0 ? 0 : 1, transform: `translate(${px(p.flight[`--x${k}`])}, ${px(p.flight[`--y${k}`])})` })
      anims.push(conf.animate(fl, { duration: p.dur * 1000, delay: p.delay * 1000, easing: "linear", fill: "both" }))
      anims.push(spin.animate([{ transform: "rotate(0deg)" }, { transform: `rotate(${p.rot})` }], { duration: p.spinDur * 1000, delay: p.delay * 1000, easing: "cubic-bezier(.2,.6,.4,1)", fill: "both" }))
      const sk: Keyframe[] = []
      for (let k = 0; k < 12; k++) {
        sk.push({ offset: k === 11 ? 1 : k / 11, opacity: k === 11 ? 0 : 1, transform: `translate(${px(p.suck[`--sx${k}`])}, ${px(p.suck[`--sy${k}`])}) scale(${p.suck[`--ss${k}`] ?? 1})` })
        if (k === 10) sk.push({ offset: 0.999, opacity: 1 })
      }
      anims.push(suck.animate(sk, { duration: 900, delay: p.suckDelay * 1000, easing: "linear", fill: "forwards", composite: "replace" }))
    })
    return () => anims.forEach((a) => a.cancel())
  }, [plan])

  const curStep = step >= 0 && !done ? steps[step] : null
  const flip = step % 2 === 0
  const winSign = pub.scores[0] === pub.scores[1] ? L.tbWonBy(TEAMS[winner].name) : L.won(TEAMS[winner].name)
  const s = (secs: number) => `${secs.toFixed(2)}s`
  const b = plan?.bowl

  return (
    <div className="fz-box" ref={box}>
      <div className="fz-stage" ref={stage} style={{ transform: `translate(-50%, -50%) scale(${scale})` }}>
        <div className="fz-layer">
          {plan?.pieces.map((p, i) => (
            <div key={i} className="fz-suck" style={{ transformOrigin: p.origin, animationDelay: s(p.zDelay) } as CSSProperties}>
              <div className="fz-confetti" style={{ width: p.w, height: p.h, marginLeft: -p.w / 2, marginTop: -p.h / 2 } as CSSProperties}>
                <div className="fz-spin">
                  <div className="fz-flap fz-paper" style={{ backgroundColor: p.color, animationIterationCount: p.flaps, animationDelay: s(p.delay) }} />
                </div>
              </div>
            </div>
          ))}
        </div>

        {b && (
          <div className="fz-bowl" style={{ left: b.left, top: b.top }}>
            <div className={`fz-bowlOut ${b.fromLeft ? "fz-fromL" : ""}`} style={{ animationDelay: s(b.outAt) }}>
              <div className={`fz-bowlIn ${b.fromLeft ? "fz-fromL" : ""}`} style={{ animationDelay: s(b.inAt) }}>
                <div className="fz-gulp" style={{ animationDelay: s(b.suckAt), animationIterationCount: b.gulps }}>
                  {/* No CSS filter here: a drop-shadow had to be redrawn on every frame while the bowl moved. */}
                  <svg viewBox="0 0 160 118" width="320" height="236" style={{ display: "block", overflow: "visible" }}>
                    <ellipse cx="80" cy="111" rx="56" ry="6.5" fill="#2b1d3a" opacity=".3" />
                    <BowlBody papers={false} />
                    <g className="fz-fHappy" style={{ animationDelay: s(b.suckAt), animationDuration: s(b.suckDur) }}>
                      <circle cx="64" cy="64" r="6" fill="#2b1d3a" /><circle cx="96" cy="64" r="6" fill="#2b1d3a" />
                      <circle cx="66" cy="62" r="2" fill="#fff" /><circle cx="98" cy="62" r="2" fill="#fff" />
                      <path d="M68 80 Q80 92 92 80" stroke="#2b1d3a" strokeWidth="5" fill="none" strokeLinecap="round" />
                    </g>
                    <g className="fz-fSuck" style={{ animationDelay: s(b.suckAt), animationDuration: s(b.suckDur) }}>
                      <path d="M56 58 L66 64 L56 70 M104 58 L94 64 L104 70" stroke="#2b1d3a" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                      <circle cx="52" cy="80" r="9" fill="#ff8fa3" opacity=".7" /><circle cx="108" cy="80" r="9" fill="#ff8fa3" opacity=".7" />
                      <ellipse className="fz-slurp" cx="80" cy="84" rx="11" ry="12" fill="#2b1d3a" />
                      <ellipse cx="80" cy="84" rx="5" ry="6" fill="#d4537e" />
                    </g>
                    <g className="fz-fFull" style={{ animationDelay: s(b.fullAt) }}>
                      <path d="M56 66 Q64 58 72 66 M88 66 Q96 58 104 66" stroke="#2b1d3a" strokeWidth="5" fill="none" strokeLinecap="round" />
                      <circle cx="52" cy="78" r="8" fill="#ff8fa3" opacity=".6" /><circle cx="108" cy="78" r="8" fill="#ff8fa3" opacity=".6" />
                      <path d="M66 80 Q80 96 94 80" stroke="#2b1d3a" strokeWidth="5" fill="none" strokeLinecap="round" />
                    </g>
                  </svg>
                </div>
              </div>
            </div>
          </div>
        )}

        <h1 className="fz-ui fz-head">
          <span className="fz-grid">
            <span className={plan ? "fz-hdHide" : ""}>{L.counting}</span>
            <span className={plan ? "fz-hdNew" : "fz-hdHide"} style={b ? { animationDelay: s(b.headAt) } : undefined}>{winSign}</span>
          </span>
        </h1>

        <div ref={row} className="fz-ui fz-row">
          {([0, 1] as Team[]).map((k) => {
            const fx = !plan ? "" : k === winner ? (k === 0 ? "fz-winRB" : "fz-winLB") : "fz-losePop"
            return (
              <div key={k} className={`fz-block ${fx}`} style={{ background: TEAMS[k].color }}>
                <div className="fz-team">{TEAMS[k].name}</div>
                <div key={beat ? "a" : "b"} className="fz-num fz-tickA">{shown[k]}</div>
                <div className="fz-gainbox">
                  {curStep && curStep.gains[k] > 0 && <div key={step} className="fz-gain fz-inA">+{curStep.gains[k]}</div>}
                </div>
              </div>
            )
          })}
        </div>

        <div ref={label} key={step} className={`fz-ui fz-label ${flip ? "fz-inA" : "fz-inB"}`}>
          {done ? rich(L.finalScore) : curStep ? curStep.label : L.fromZero}
        </div>
        <div className="fz-ui fz-detail">{curStep ? curStep.detail : done ? L.awardsNext : ""}</div>

        <div ref={chips} className="fz-ui fz-chips">
          {steps.map((st, k) => (
            <div key={k} className="fz-chip" style={{ background: k < step || done ? "#ffd23f" : k === step ? "#fff8e7" : "rgba(255,248,231,.35)" }}>{st.chip}</div>
          ))}
        </div>
      </div>
      <button className="btn small fz-skip" onClick={() => doneRef.current()}>{L.skipShow}</button>
    </div>
  )
}
