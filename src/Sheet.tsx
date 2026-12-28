import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { X } from 'lucide-react'
import { AI_MAX, AUTO_MAX, MAX_ITEMS, QUADS, QUAD_ORDER, TIERS, TIER_ORDER, needsRunner, newItem, quadOf, short, tierOf, type Item, type Quad, type Sheet as SheetT } from './model'

// Plot areas inside each SVG's viewBox.
const GRID = { w: 420, h: 330, x0: 34, pw: 380, y0: 6, ph: 294 }
const CURVE = { w: 420, h: 250, x0: 44, pw: 360 }

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
const bez = (t: number, a: number, b: number, c: number, d: number) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d
// The oversight curve is one cubic. Find the point on it above a given cost.
function curvePoint(cost: number) {
  const x = CURVE.x0 + CURVE.pw * cost
  let lo = 0
  let hi = 1
  for (let k = 0; k < 24; k++) {
    const t = (lo + hi) / 2
    if (bez(t, 44, 190, 300, 404) < x) lo = t
    else hi = t
  }
  return { x, y: bez((lo + hi) / 2, 210, 208, 170, 18) }
}

// Plain text you can click and type over.
function Edit({ value, onChange, ph, className }: { value: string; onChange: (v: string) => void; ph?: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (el && document.activeElement !== el && el.textContent !== value) el.textContent = value
  }, [value])
  return (
    <span
      ref={ref}
      className={className}
      contentEditable
      suppressContentEditableWarning
      spellCheck={false}
      data-ph={ph}
      onBlur={(e) => onChange((e.currentTarget.textContent || '').replace(/\s+/g, ' ').trim())}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault()
          e.currentTarget.blur()
        }
      }}
      onPaste={(e) => {
        e.preventDefault()
        document.execCommand('insertText', false, e.clipboardData.getData('text/plain'))
      }}
    />
  )
}

type Drag = { id: string; n: number; to: 'grid' | 'curve'; px: number; py: number }

export default function Sheet({ sheet, onChange }: { sheet: SheetT; onChange: (s: SheetT) => void }) {
  const gridRef = useRef<SVGSVGElement>(null)
  const curveRef = useRef<SVGSVGElement>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [draft, setDraft] = useState('')
  const latest = useRef(sheet)
  latest.current = sheet

  const patch = (id: string, p: Partial<Item>) => onChange({ ...latest.current, items: latest.current.items.map((i) => (i.id === id ? { ...i, ...p } : i)) })
  const inside = (el: Element | null, px: number, py: number) => {
    const r = el?.getBoundingClientRect()
    return r && px >= r.left && px <= r.right && py >= r.top && py <= r.bottom ? r : null
  }

  // Dropping on the chart places the number. Dropping anywhere else takes it back off.
  function drop(d: Drag, px: number, py: number) {
    if (d.to === 'grid') {
      const r = inside(gridRef.current, px, py)
      if (!r) return patch(d.id, { x: null, y: null, cost: null })
      const x = clamp((((px - r.left) / r.width) * GRID.w - GRID.x0) / GRID.pw, 0.04, 0.96)
      const y = clamp((GRID.y0 + GRID.ph - ((py - r.top) / r.height) * GRID.h) / GRID.ph, 0.05, 0.95)
      const worth = y >= 0.5
      patch(d.id, worth ? { x, y } : { x, y, cost: null })
    } else {
      const r = inside(curveRef.current, px, py)
      patch(d.id, { cost: r ? clamp((((px - r.left) / r.width) * CURVE.w - CURVE.x0) / CURVE.pw, 0.04, 0.96) : null })
    }
  }

  const dragging = drag != null
  const dragRef = useRef<Drag | null>(null)
  useEffect(() => {
    if (!dragging) return
    const move = (e: PointerEvent) => setDrag((d) => (d ? { ...d, px: e.clientX, py: e.clientY } : d))
    const up = (e: PointerEvent) => {
      const d = dragRef.current
      dragRef.current = null
      setDrag(null)
      if (d) drop(d, e.clientX, e.clientY)
    }
    const cancel = () => {
      dragRef.current = null
      setDrag(null)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dragging])

  const grab = (e: RPointerEvent, item: Item, n: number, to: Drag['to']) => {
    e.preventDefault()
    dragRef.current = { id: item.id, n, to, px: e.clientX, py: e.clientY }
    setDrag(dragRef.current)
  }

  const items = sheet.items
  const num = (i: Item) => items.indexOf(i) + 1
  const waiting = items.filter((i) => needsRunner(i) && i.cost == null)
  const placed = items.filter((i) => quadOf(i)).sort((a, b) => QUAD_ORDER.indexOf(quadOf(a) as Quad) - QUAD_ORDER.indexOf(quadOf(b) as Quad) || num(a) - num(b))
  const over = (which: Drag['to'], ref: Element | null) => (drag && drag.to === which && inside(ref, drag.px, drag.py) ? ' over' : '')

  function add() {
    const text = draft.trim()
    if (!text || items.length >= MAX_ITEMS) return
    onChange({ ...sheet, items: [...items, newItem(text)] })
    setDraft('')
  }

  return (
    <main className="sheet">
      <header className="head">
        <span className="label">
          RevOps backlog sorter
          <span className={sheet.company ? '' : 'no-print'}>
            {' · '}
            <Edit value={sheet.company} onChange={(company) => onChange({ ...sheet, company })} ph="company name" />
          </span>
        </span>
        <h1>Two questions decide what to build first and who runs it</h1>
        <p className="sub">
          <Edit value={sheet.sub} onChange={(sub) => onChange({ ...sheet, sub })} ph="One line about the company: what it sells, team size, CRM." />
        </p>
      </header>

      {/* Question 1: impact / effort grid */}
      <section className="q">
        <div className="q-say">
          <h2>
            <span className="n">1</span>Is it worth doing now?
          </h2>
          <p>Place each item by impact and effort level.</p>
          <ol className="items">
            {items.map((i, k) => (
              <li key={i.id}>
                <span className={`pin${quadOf(i) ? '' : ' todo'}`} onPointerDown={(e) => grab(e, i, k + 1, 'grid')} title="Drag onto the grid">
                  {k + 1}
                </span>
                <Edit value={i.text} onChange={(text) => patch(i.id, { text })} ph="What should happen, instead of what happens today" />
                <button type="button" className="no-print text-muted hover:text-ink" aria-label={`Remove item ${k + 1}`} onClick={() => onChange({ ...sheet, items: items.filter((x) => x.id !== i.id) })}>
                  <X size={14} />
                </button>
              </li>
            ))}
          </ol>
          {items.length < MAX_ITEMS ? (
            <form
              className="no-print flex gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                add()
              }}
            >
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={160}
                placeholder="Add an item: what should happen, instead of what happens today"
                className="min-w-0 flex-1 rounded-lg border border-line bg-white px-3 py-2 text-[13px] outline-none focus:border-blue"
              />
              <button className="rounded-lg bg-ink px-3 py-2 text-[13px] font-medium text-paper hover:bg-blue">Add</button>
            </form>
          ) : (
            <p className="no-print text-xs text-muted">{MAX_ITEMS} items is the most one page holds. Remove one to add another.</p>
          )}
          <p className="rule">
            <strong>Start top left.</strong> Quick wins earn the trust you need for the big bets.
          </p>
        </div>
        <figure className={`fig${over('grid', gridRef.current)}`}>
          <svg ref={gridRef} viewBox={`0 0 ${GRID.w} ${GRID.h}`} role="img" aria-label={`Impact versus effort grid. ${placed.map((i) => `Item ${num(i)} is a ${QUADS[quadOf(i) as Quad].one.toLowerCase()}`).join('. ')}.`}>
            <rect x="34" y="6" width="187" height="144" fill="#E3E8FE" />
            <rect x="227" y="6" width="187" height="144" fill="#ECE7DC" />
            <rect x="34" y="156" width="187" height="144" fill="#F4F1EA" />
            <rect x="227" y="156" width="187" height="144" fill="#F4F1EA" />
            <g fontFamily="Space Grotesk, sans-serif" fontWeight="700" fontSize="15" fill="#14161C">
              <text x="46" y="28">{QUADS.quick.name}</text>
              <text x="239" y="28">{QUADS.big.name}</text>
              <text x="46" y="178">{QUADS.fill.name}</text>
              <text x="239" y="178">{QUADS.sink.name}</text>
            </g>
            <g fontFamily="Inter, sans-serif" fontSize="10.5" fill="#6B665E">
              <text x="46" y="43">{QUADS.quick.hint}</text>
              <text x="239" y="43">{QUADS.big.hint}</text>
              <text x="46" y="193">{QUADS.fill.hint}</text>
              <text x="239" y="193">{QUADS.sink.hint}</text>
            </g>
            <g stroke="#14161C" strokeWidth="1.5" fill="none">
              <line x1="28" y1="306" x2="414" y2="306" />
              <line x1="28" y1="306" x2="28" y2="6" />
            </g>
            <polygon points="414,302 420,306 414,310" fill="#14161C" />
            <polygon points="24,6 28,0 32,6" fill="#14161C" />
            <g fontFamily="JetBrains Mono, monospace" fontSize="9.5" fill="#6B665E" letterSpacing="1">
              <text x="34" y="322">LOW EFFORT</text>
              <text x="414" y="322" textAnchor="end">
                HIGH EFFORT
              </text>
              <text transform="translate(16,154) rotate(-90)" textAnchor="middle">
                IMPACT
              </text>
            </g>
            <g fontFamily="Space Grotesk, sans-serif" fontWeight="700" fontSize="11" fill="#F4F1EA" textAnchor="middle">
              {items.map((i, k) => {
                if (i.x == null || i.y == null) return null
                const cx = GRID.x0 + GRID.pw * i.x
                const cy = GRID.y0 + GRID.ph * (1 - i.y)
                return (
                  <g key={i.id} className="dot" opacity={drag?.id === i.id && drag.to === 'grid' ? 0.25 : 1} onPointerDown={(e) => grab(e, i, k + 1, 'grid')}>
                    <circle cx={cx} cy={cy} r="11" fill="#14161C" stroke="#FBFAF6" strokeWidth="2" />
                    <text x={cx} y={cy + 4}>
                      {k + 1}
                    </text>
                  </g>
                )
              })}
            </g>
          </svg>
        </figure>
      </section>

      {/* Question 2: who runs it, by cost of a mistake */}
      <section className="q">
        <div className="q-say">
          <h2>
            <span className="n">2</span>Who should run it?
          </h2>
          <p>Decide by what a mistake would cost. The more it costs, the more a person stays in charge.</p>
          <div className="tiers">
            {TIER_ORDER.map((t) => (
              <div key={t} className={`tier ${t}`}>
                <span className="who">{TIERS[t].name}</span>
                <span className="cost">{TIERS[t].cost}</span>
                <span className="eg">
                  <Edit value={sheet.eg[t]} onChange={(v) => onChange({ ...sheet, eg: { ...sheet.eg, [t]: v } })} ph="e.g. an example from this company" />
                </span>
              </div>
            ))}
          </div>
        </div>
        <figure className={`fig${over('curve', curveRef.current)}`}>
          <div className="no-print mb-1 flex min-h-[24px] flex-wrap items-center gap-2 text-xs text-muted">
            {waiting.length > 0 ? (
              <>
                <span>Drag onto the curve:</span>
                {waiting.map((i) => (
                  <span key={i.id} className="pin todo" onPointerDown={(e) => grab(e, i, num(i), 'curve')} title={short(i.text)}>
                    {num(i)}
                  </span>
                ))}
              </>
            ) : (
              <span>{items.some(needsRunner) ? 'Drag a number along the curve to change who runs it.' : 'Quick wins and big bets show up here once they are on the grid.'}</span>
            )}
          </div>
          <svg ref={curveRef} viewBox={`0 0 ${CURVE.w} ${CURVE.h}`} role="img" aria-label="Oversight rises with the cost of a mistake: AI at low cost, automation at medium cost, a person at high cost.">
            {[AI_MAX, AUTO_MAX].map((c) => (
              <line key={c} x1={CURVE.x0 + CURVE.pw * c} x2={CURVE.x0 + CURVE.pw * c} y1="20" y2="216" stroke="#DDD6C8" strokeWidth="1" strokeDasharray="3 4" />
            ))}
            <g fontFamily="JetBrains Mono, monospace" fontSize="9.5" letterSpacing="1" textAnchor="middle">
              <text x={CURVE.x0 + (CURVE.pw * AI_MAX) / 2} y="14" fill={TIERS.ai.color}>
                AI
              </text>
              <text x={CURVE.x0 + (CURVE.pw * (AI_MAX + AUTO_MAX)) / 2} y="14" fill={TIERS.auto.color}>
                AUTOMATION
              </text>
              <text x={CURVE.x0 + (CURVE.pw * (AUTO_MAX + 1)) / 2 - 8} y="14" fill={TIERS.manual.color}>
                MANUAL
              </text>
            </g>
            <g stroke="#14161C" strokeWidth="1.5" fill="none">
              <line x1="40" y1="216" x2="414" y2="216" />
              <line x1="40" y1="216" x2="40" y2="8" />
            </g>
            <polygon points="414,212 420,216 414,220" fill="#14161C" />
            <polygon points="36,8 40,2 44,8" fill="#14161C" />
            <path d="M44 210 C 190 208, 300 170, 404 18" stroke="#14161C" strokeWidth="2" strokeDasharray="6 5" fill="none" />
            <g fontFamily="Space Grotesk, sans-serif" fontWeight="700" fontSize="11" fill="#FBFAF6" textAnchor="middle">
              {items.map((i, k) => {
                const t = tierOf(i)
                if (!t || i.cost == null) return null
                const p = curvePoint(i.cost)
                return (
                  <g key={i.id} className="dot" opacity={drag?.id === i.id && drag.to === 'curve' ? 0.25 : 1} onPointerDown={(e) => grab(e, i, k + 1, 'curve')}>
                    <circle cx={p.x} cy={p.y} r="11" fill={TIERS[t].color} stroke="#FBFAF6" strokeWidth="2" />
                    <text x={p.x} y={p.y + 4}>
                      {k + 1}
                    </text>
                  </g>
                )
              })}
            </g>
            <g fontFamily="JetBrains Mono, monospace" fontSize="9.5" fill="#6B665E" letterSpacing="1">
              <text x="46" y="234">CHEAP MISTAKE</text>
              <text x="414" y="234" textAnchor="end">
                COSTLY MISTAKE
              </text>
              <text transform="translate(26,112) rotate(-90)" textAnchor="middle">
                HUMAN OVERSIGHT
              </text>
            </g>
          </svg>
        </figure>
      </section>

      {/* Result: built from where the numbers sit */}
      <section className="result">
        <h2>The result: what to build first, and who runs it</h2>
        <table>
          <thead>
            <tr>
              <th>Item</th>
              <th>Grid</th>
              <th>Who runs it</th>
              <th>Owner</th>
            </tr>
          </thead>
          <tbody>
            {placed.length === 0 && (
              <tr>
                <td colSpan={4} className="wait">
                  Drag the numbers onto the grid and the result builds itself here.
                </td>
              </tr>
            )}
            {placed.map((i) => {
              const q = quadOf(i) as Quad
              const t = tierOf(i)
              return (
                <tr key={i.id}>
                  <td>
                    {num(i)} · {short(i.text)}
                  </td>
                  <td>{QUADS[q].one}</td>
                  <td>
                    {t ? (
                      <span className={`tag ${t}`}>
                        <i />
                        {TIERS[t].name}
                      </span>
                    ) : q === 'quick' ? (
                      <span className="wait">Not decided yet</span>
                    ) : q === 'big' ? (
                      'Next, once the quick wins are live'
                    ) : (
                      QUADS[q].hint
                    )}
                  </td>
                  <td>
                    {q === 'quick' || q === 'big' ? (
                      <Edit value={i.owner} onChange={(owner) => patch(i.id, { owner })} ph="Add an owner" />
                    ) : (
                      <Edit value={i.owner} onChange={(owner) => patch(i.id, { owner })} ph="Nobody, for now" className="keep" />
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </section>

      <footer className="foot">
        <span>
          <strong>JW Cheng</strong> · Machine Pixel · machinepixel.com
        </span>
        <span>Send me your backlog. I'll sort it and send it back.</span>
      </footer>
      <p className="credit">The oversight curve is adapted from Winning by Design's research on human-in-the-loop AI in go-to-market.</p>

      {drag && (
        <div className="sorter-ghost" style={{ left: drag.px, top: drag.py }}>
          {drag.n}
        </div>
      )}
    </main>
  )
}
