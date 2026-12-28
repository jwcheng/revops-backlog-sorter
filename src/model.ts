// Backlog sorter: the data behind one sheet, and the rules that turn a pin's
// position into a quadrant (question 1) and a runner (question 2).

export type Item = {
  id: string
  text: string // "what should happen, instead of what happens today"
  x: number | null // effort, 0 (low) to 1 (high). null = not placed on the grid yet
  y: number | null // impact, 0 (low) to 1 (high)
  cost: number | null // cost of a mistake, 0 (cheap) to 1 (costly). null = not on the curve yet
  owner: string
}

export type Eg = { ai: string; auto: string; manual: string }

export type Sheet = {
  company: string // shown after the label, empty for the example
  sub: string // the line under the headline
  items: Item[]
  eg: Eg // the "e.g." line under each runner
}

export const MAX_ITEMS = 8

export type Quad = 'quick' | 'big' | 'fill' | 'sink'
export type Tier = 'ai' | 'auto' | 'manual'

export const QUADS: Record<Quad, { name: string; one: string; hint: string }> = {
  quick: { name: 'Quick wins', one: 'Quick win', hint: 'Do first' },
  big: { name: 'Big bets', one: 'Big bet', hint: 'After quick wins' },
  fill: { name: 'Fill-ins', one: 'Fill-in', hint: "When there's spare time" },
  sink: { name: 'Time sinks', one: 'Time sink', hint: 'Skip, or shrink it' },
}
export const QUAD_ORDER: Quad[] = ['quick', 'big', 'fill', 'sink']

export const TIERS: Record<Tier, { name: string; cost: string; color: string }> = {
  ai: { name: 'AI', cost: 'Mistake is cheap and easy to catch', color: '#B4471C' },
  auto: { name: 'Automation', cost: 'Mistake is noticeable but fixable', color: '#2B4CF2' },
  manual: { name: 'Manual', cost: 'Mistake costs a deal or a relationship', color: '#17794F' },
}
export const TIER_ORDER: Tier[] = ['ai', 'auto', 'manual']

// Where one runner hands over to the next along the cost-of-a-mistake axis.
export const AI_MAX = 0.5
export const AUTO_MAX = 0.82

export function quadOf(i: Item): Quad | null {
  if (i.x == null || i.y == null) return null
  if (i.y >= 0.5) return i.x < 0.5 ? 'quick' : 'big'
  return i.x < 0.5 ? 'fill' : 'sink'
}
export function tierOf(i: Item): Tier | null {
  if (i.cost == null) return null
  return i.cost < AI_MAX ? 'ai' : i.cost < AUTO_MAX ? 'auto' : 'manual'
}
// Only work that's worth doing gets a runner.
export const needsRunner = (i: Item) => {
  const q = quadOf(i)
  return q === 'quick' || q === 'big'
}
// "Route leads by fit, instead of alphabetically" -> "Route leads by fit"
export const short = (text: string) => text.split(/,?\s+instead of\s+/i)[0].trim()

export const DEFAULT_EG: Eg = {
  ai: 'e.g. AI reads and drafts. A person glances at it before it goes out.',
  auto: 'e.g. rules check and route every record. A wrong one gets fixed in a minute.',
  manual: 'e.g. your biggest accounts. One is worth dozens of small wins.',
}

let seq = 0
export const newId = () => `i${Date.now().toString(36)}${(seq++).toString(36)}`
export const newItem = (text: string, rest: Partial<Item> = {}): Item => ({
  id: newId(),
  text: text.trim(),
  x: null,
  y: null,
  cost: null,
  owner: '',
  ...rest,
})

// The example board. The company is made up.
export function exampleSheet(): Sheet {
  return {
    company: '',
    sub: 'Example: a made-up B2B software company with 60 people, 4 reps and HubSpot.',
    items: [
      newItem('Check lists against the CRM before outreach, instead of emailing current customers', { x: 0.12, y: 0.78, cost: 0.66, owner: 'RevOps' }),
      newItem('Route leads by fit, instead of round robin', { x: 0.24, y: 0.64, cost: 0.72, owner: 'Sales manager' }),
      newItem('Research every account before a call, instead of going in cold', { x: 0.42, y: 0.8, cost: 0.32, owner: 'RevOps' }),
      newItem('Sync product usage to the CRM, instead of guessing who is at risk', { x: 0.8, y: 0.74, owner: 'RevOps + product' }),
      newItem('Merge duplicate industry fields into one', { x: 0.23, y: 0.17 }),
      newItem('Buy another intent data tool to fix falling meetings', { x: 0.78, y: 0.18 }),
    ],
    eg: {
      ai: 'e.g. AI reads each website and writes a short brief. The rep glances at it before calling.',
      auto: 'e.g. rules check and route every lead. A wrong route gets fixed in a minute.',
      manual: 'e.g. your biggest accounts. One is worth dozens of small wins.',
    },
  }
}

export const blankSheet = (): Sheet => ({ company: '', sub: 'Add what is on your backlog, then drag each number onto the grid.', items: [], eg: { ...DEFAULT_EG } })

// ---- saving and sharing -------------------------------------------------

const clamp01 = (n: unknown) => (typeof n === 'number' && isFinite(n) ? Math.min(1, Math.max(0, n)) : null)
const str = (v: unknown, max: number) => String(v ?? '').slice(0, max)

// Anything read back from a link or from storage goes through here.
export function cleanSheet(raw: unknown): Sheet | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (!Array.isArray(r.items)) return null
  const eg = (r.eg || {}) as Record<string, unknown>
  return {
    company: str(r.company, 80),
    sub: str(r.sub, 240),
    items: r.items.slice(0, MAX_ITEMS).map((it) => {
      const i = (it || {}) as Record<string, unknown>
      const x = clamp01(i.x)
      const y = clamp01(i.y)
      const placed = x != null && y != null
      return { id: newId(), text: str(i.text, 160), x: placed ? x : null, y: placed ? y : null, cost: placed ? clamp01(i.cost) : null, owner: str(i.owner, 40) }
    }),
    eg: { ai: str(eg.ai || DEFAULT_EG.ai, 140), auto: str(eg.auto || DEFAULT_EG.auto, 140), manual: str(eg.manual || DEFAULT_EG.manual, 140) },
  }
}

const round = (n: number | null) => (n == null ? null : Math.round(n * 100) / 100)

export function encodeSheet(s: Sheet): string {
  const slim = { company: s.company, sub: s.sub, eg: s.eg, items: s.items.map((i) => ({ text: i.text, x: round(i.x), y: round(i.y), cost: round(i.cost), owner: i.owner })) }
  const bytes = new TextEncoder().encode(JSON.stringify(slim))
  let bin = ''
  bytes.forEach((b) => (bin += String.fromCharCode(b)))
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
export function decodeSheet(code: string): Sheet | null {
  try {
    const bin = atob(code.replace(/-/g, '+').replace(/_/g, '/'))
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0))
    return cleanSheet(JSON.parse(new TextDecoder().decode(bytes)))
  } catch {
    return null
  }
}

const KEY = 'mp-sorter-v1'
export function loadSheet(): Sheet {
  const m = location.hash.match(/[#&]s=([\w-]+)/)
  if (m) {
    const s = decodeSheet(m[1])
    if (s) return s
  }
  try {
    const s = cleanSheet(JSON.parse(localStorage.getItem(KEY) || 'null'))
    if (s) return s
  } catch {
    /* storage blocked or empty */
  }
  return exampleSheet()
}
export function saveSheet(s: Sheet) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
  } catch {
    /* storage blocked */
  }
}
