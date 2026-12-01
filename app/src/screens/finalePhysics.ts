// Physics for the end-of-game finale (TV), in a fixed 1920×1080 stage.
// On the winner's 3rd stomp the loser pops and the papelitos burst out of it: a small physics
// run (gravity, air drag, sway, side walls), then they settle into piles that slump like sand.
// Once everything has landed the winner sign pops in, then the bowl hops in from the loser's
// side and sucks every papelito in through its opening, and hops off again.
// Every flight is precomputed and sampled into CSS custom properties, so the browser only
// plays keyframes (see finale.css).

export interface Surface { l: number; r: number; t: number }

export interface Piece {
  w: number
  h: number
  color: string
  /** Seconds. */
  delay: number
  dur: number
  spinDur: number
  flaps: number
  rot: string
  /** CSS custom properties for the flight (--x0..15/--y0..15) and the suction (--sx/--sy/--ss 0..11). */
  flight: Record<string, string>
  suck: Record<string, string>
  origin: string
  /** When it leaves the loser's block (before that it's drawn behind the blocks). */
  zDelay: number
  suckDelay: number
}

export interface BowlPlan {
  left: number
  top: number
  fromLeft: boolean
  headAt: number
  inAt: number
  suckAt: number
  suckDur: number
  fullAt: number
  gulps: number
  outAt: number
  /** When the whole finale is over (bowl gone). */
  doneAt: number
}

const PAPERS = ["#f8f0dc", "#f5ead2", "#fbf4e4", "#f3e7cc"]

/**
 * @param oy     vertical centre of the score blocks (stage px)
 * @param list   surfaces papelitos can rest on (besides the floor)
 * @param winner which team won: 0 = left block, 1 = right block
 * @param count  how many papelitos
 */
export function planFinale(oy: number, list: Surface[], winner: 0 | 1, count = 315): { pieces: Piece[]; bowl: BowlPlan } {
  const floor: Surface = { l: 0, r: 1920, t: 1080 }
  const surfs = list.concat([floor])
  let seed = 13
  const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280 }
  const G = 1500, DRAG = 3.4, DT = 1 / 60
  const START = 1.66 // 3rd stomp
  const loserX = winner === 0 ? 1270 : 650
  const loserTop = oy + 235 - 160, loserBot = oy + 235

  type Flight = { i: number; w: number; h: number; thick: number; flatW: number; pts: [number, number][]; land: { sf: Surface; x: number; t: number }; exitT: number; delay: number }
  const flights: Flight[] = []
  for (let i = 0; i < count; i++) {
    const w = Math.round(30 + rnd() * 14)
    const h = Math.round(w * (0.6 + rnd() * 0.15))
    const thick = 3.2
    const ang = -Math.PI * (rnd() * 1.2 - 0.1)
    const sp = 350 + Math.pow(rnd(), 0.7) * 2300
    const delay = Math.pow(rnd(), 2) * 0.15
    let x = loserX + (rnd() - 0.5) * 420
    let y = loserTop + 20 + rnd() * 130
    let vx = Math.cos(ang) * sp, vy = Math.sin(ang) * sp
    const swA = 160 * (0.4 + rnd()), swW = 3 + rnd() * 3, swP = rnd() * 6.28
    const pts: [number, number][] = [[x, y]]
    let t = 0
    let land: Flight["land"] | null = null
    while (t < 14) {
      vy += G * DT; vx -= vx * DRAG * DT; vy -= vy * DRAG * DT
      const py = y
      x += (vx + (vy > 0 ? Math.sin(t * swW + swP) * swA : 0)) * DT; y += vy * DT; t += DT
      if (x < 12) { x = 12; vx = Math.abs(vx) * 0.5 }
      if (x > 1908) { x = 1908; vx = -Math.abs(vx) * 0.5 }
      pts.push([x, y])
      if (vy > 0) {
        let hit: Surface | null = null
        for (const sf of surfs) if (x >= sf.l && x <= sf.r && py < sf.t && y >= sf.t && (!hit || sf.t < hit.t)) hit = sf
        if (hit) { land = { sf: hit, x, t }; break }
      }
    }
    if (!land) continue
    const k = pts.findIndex(([px, py]) => !(Math.abs(px - loserX) <= 300 && py >= loserTop && py <= loserBot))
    flights.push({ i, w, h, thick, flatW: w, pts, land, exitT: k < 0 ? 99 : k * DT, delay })
  }

  // Piles: per-surface height columns, filled in the order things land.
  const COL = 4
  const heights = new Map<Surface, Map<number, number>>()
  const colsOf = (sf: Surface) => { if (!heights.has(sf)) heights.set(sf, new Map()); return heights.get(sf)! }
  const topAt = (sf: Surface, x: number, half: number) => {
    const m = colsOf(sf); let best = 0
    for (let c = Math.floor((x - half) / COL); c <= Math.floor((x + half) / COL); c++) best = Math.max(best, m.get(c) ?? 0)
    return best
  }
  const below = (x: number, y: number) => { let hit = floor; for (const sf of surfs) if (x >= sf.l && x <= sf.r && sf.t > y + 1 && sf.t < hit.t) hit = sf; return hit }
  flights.sort((a, b) => (a.land.t + a.delay) - (b.land.t + b.delay))

  type Rest = Piece & { rx: number; ry: number; end: number }
  const out: Rest[] = []
  for (const f of flights) {
    const half = f.flatW / 2
    let sf = f.land.sf, x = f.land.x
    for (let guard = 0; guard < 200; guard++) {
      const here = topAt(sf, x, half)
      const dir = rnd() < 0.5 ? -1 : 1
      let moved = false
      for (const d of [dir, -dir]) {
        const nx = x + d * COL * 2
        if (nx < sf.l || nx > sf.r) {
          if (sf === floor) continue
          if (here > f.thick * 1.5 || rnd() < 0.5) { x = Math.max(12 + half, Math.min(1908 - half, nx + d * half)); sf = below(x, sf.t); moved = true; break }
          continue
        }
        if (topAt(sf, nx, half) < here - f.thick * 0.9) { x = nx; moved = true; break }
      }
      if (!moved) break
    }
    const base = topAt(sf, x, half)
    const m = colsOf(sf)
    for (let c = Math.floor((x - half) / COL); c <= Math.floor((x + half) / COL); c++) m.set(c, base + f.thick)
    const restY = sf.t - base - f.thick / 2
    // 16 samples: the flight, then a short slide/drop to the resting spot.
    const T = f.land.t + 0.3
    const flight: Record<string, string> = {}
    for (let k = 0; k < 16; k++) {
      const tk = (k / 15) * T
      let px: number, py: number
      if (tk <= f.land.t) {
        ;[px, py] = f.pts[Math.min(f.pts.length - 1, Math.round(tk / DT))]
      } else {
        const u = Math.min(1, (tk - f.land.t) / 0.3)
        const [lx, ly] = f.pts[f.pts.length - 1]
        px = lx + (x - lx) * u; py = ly + (restY - ly) * u
      }
      flight[`--x${k}`] = `${Math.round(px)}px`
      flight[`--y${k}`] = `${Math.round(py)}px`
    }
    const turns = Math.round((rnd() - 0.5) * 4)
    out.push({
      w: f.w, h: f.h, color: PAPERS[f.i % PAPERS.length],
      delay: START + f.delay, dur: T, spinDur: f.land.t,
      flaps: Math.max(1, Math.round((f.land.t - 0.4) / 0.9)),
      rot: `${turns * 180 + Math.round((rnd() - 0.5) * 30)}deg`,
      flight, suck: {}, origin: "0 0",
      zDelay: START + f.delay + f.exitT, suckDelay: 0,
      rx: x, ry: restY, end: START + f.delay + T,
    })
  }

  // The bowl: its bottom lines up with the base of the score blocks, on the loser's side.
  const blocksBase = Math.round(oy + 235 + 12)
  const fromLeft = loserX < 960
  const TOP = blocksBase - 220, LEFT = fromLeft ? 60 : 1540
  const BX = LEFT + 160, RIM = TOP + 72
  const settled = out.reduce((mx, o) => Math.max(mx, o.end), 0)
  const headAt = settled + 0.3
  const inAt = headAt + 1.2, suckAt = inAt + 1.2
  const maxD = out.reduce((mx, o) => Math.max(mx, Math.hypot(o.rx - BX, o.ry - RIM)), 1)
  let last = suckAt
  for (const o of out) {
    const d = Math.hypot(o.rx - BX, o.ry - RIM) / maxD
    const sd = suckAt + d * 1.8 + rnd() * 0.25
    last = Math.max(last, sd + 0.9)
    // Sucked in through the opening only: pieces under the bowl slide out from under it, everything
    // rises above the rim, curves over the opening and drops straight in. Drawn above the bowl while
    // flying, behind its front for the final drop, so they vanish exactly at the rim line.
    const ex = BX + (rnd() - 0.5) * 180, ey = RIM + 50
    const over = RIM - 16 - rnd() * 14
    const towardMid = BX > 960 ? -1 : 1
    const wp: [number, number][] = [[o.rx, o.ry]]
    const underBowl = o.rx > LEFT - 40 && o.rx < LEFT + 360 && o.ry > RIM - 20
    const besideBowl = o.rx > LEFT - 90 && o.rx < LEFT + 410
    const turnY = besideBowl ? RIM - 95 : over
    if (underBowl) {
      const sx = towardMid < 0 ? LEFT - 80 : LEFT + 400
      wp.push([sx, o.ry], [sx, turnY])
    } else if (o.ry > turnY) {
      wp.push([o.rx, turnY])
    }
    wp.push([ex + (ex - BX) * 0.4, over - 4], [ex, RIM - 8])
    let pts = wp
    for (let r = 0; r < 3; r++) {
      const q: [number, number][] = [pts[0]]
      for (let k = 0; k < pts.length - 1; k++) {
        const [ax, ay] = pts[k], [bx, by] = pts[k + 1]
        q.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75])
      }
      q.push(pts[pts.length - 1])
      pts = q
    }
    const acc = [0]
    for (let k = 1; k < pts.length; k++) acc.push(acc[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]))
    const total = acc[acc.length - 1] || 1
    const at = (dist: number): [number, number] => {
      let k = 1
      while (k < acc.length - 1 && acc[k] < dist) k++
      const seg = acc[k] - acc[k - 1] || 1, t = (dist - acc[k - 1]) / seg
      return [pts[k - 1][0] + (pts[k][0] - pts[k - 1][0]) * t, pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * t]
    }
    for (let k = 0; k < 12; k++) {
      const u = Math.pow(Math.min(k, 10) / 10, 1.6)
      const [px, py] = k === 11 ? [ex, ey] : at(u * total)
      o.suck[`--sx${k}`] = `${Math.round(px - o.rx)}px`
      o.suck[`--sy${k}`] = `${Math.round(py - o.ry)}px`
      o.suck[`--ss${k}`] = (1 - 0.6 * u).toFixed(2)
    }
    o.origin = `${Math.round(o.rx)}px ${Math.round(o.ry)}px`
    o.suckDelay = sd
  }
  const outAt = last + 0.9
  return {
    pieces: out,
    bowl: {
      left: LEFT, top: TOP, fromLeft, headAt, inAt, suckAt,
      suckDur: last - suckAt, fullAt: last, gulps: Math.ceil((last - suckAt) / 0.28),
      outAt, doneAt: outAt + 0.8,
    },
  }
}
