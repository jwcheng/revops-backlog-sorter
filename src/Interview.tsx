import { useState, type FormEvent } from 'react'
import { ArrowRight, Plus, X } from 'lucide-react'
import { DEFAULT_EG, MAX_ITEMS, newItem, type Sheet } from './model'

const input = 'w-full rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none focus:border-blue'

// ---- Interview ----------------------------------------------------------
// Five questions to ask on a call. Each answer is a pair: what should happen,
// and what happens today. They become numbers to drag onto the charts.

const QUESTIONS = [
  { q: 'What keeps getting pushed?', hint: 'The project everyone agrees on and nobody starts.' },
  { q: 'Where do leads or deals go to the wrong person, or to nobody?', hint: 'Routing, handoffs, follow-up that depends on someone remembering.' },
  { q: 'What does the team do by hand every week?', hint: 'List building, research, copy-paste between tools, reports.' },
  { q: "Which numbers don't you trust?", hint: 'Fields nobody fills in, duplicates, reports that disagree.' },
  { q: 'What is someone pushing to buy or build?', hint: 'A new tool, an AI project, a rebuild.' },
]

type Answer = { q: number; want: string; today: string }

export function Interview({ onDone, onClose }: { onDone: (s: Sheet) => void; onClose: () => void }) {
  const [co, setCo] = useState({ name: '', sells: '', people: '', team: '', crm: '' })
  const [answers, setAnswers] = useState<Answer[]>(QUESTIONS.map((_, q) => ({ q, want: '', today: '' })))
  const filled = answers.filter((a) => a.want.trim())
  const full = filled.length >= MAX_ITEMS

  const set = (idx: number, p: Partial<Answer>) => setAnswers((a) => a.map((x, k) => (k === idx ? { ...x, ...p } : x)))

  function submit(e: FormEvent) {
    e.preventDefault()
    const what = co.sells.trim() ? `${/^[aeiou]/i.test(co.sells.trim()) ? 'an' : 'a'} ${co.sells.trim()} company` : ''
    const parts = [what, co.people.trim() && `${co.people.trim()} people`, co.team.trim(), co.crm.trim()].filter(Boolean)
    onDone({
      company: co.name.trim(),
      sub: parts.length ? `Sorted for ${parts.join(', ')}.` : 'Sorted from a 15-minute interview.',
      eg: { ...DEFAULT_EG },
      items: filled.slice(0, MAX_ITEMS).map((a) => newItem(a.today.trim() ? `${a.want.trim()}, instead of ${a.today.trim()}` : a.want)),
    })
  }

  return (
    <form onSubmit={submit} className="card space-y-6 p-5 sm:p-7">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="eyebrow">Interview</div>
          <h2 className="mt-1 font-display text-2xl font-semibold">Five questions, about 15 minutes</h2>
          <p className="mt-1 text-sm text-muted">Ask them on a call and type the answers. Each one becomes a number you drag onto the charts.</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close the interview" className="text-muted hover:text-ink">
          <X size={18} />
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-5">
        <input className={input} placeholder="Company" value={co.name} onChange={(e) => setCo({ ...co, name: e.target.value })} maxLength={80} />
        <input className={input} placeholder="Sells (e.g. marina booking software)" value={co.sells} onChange={(e) => setCo({ ...co, sells: e.target.value })} maxLength={60} />
        <input className={input} placeholder="People (e.g. 48)" value={co.people} onChange={(e) => setCo({ ...co, people: e.target.value })} maxLength={12} />
        <input className={input} placeholder="Sales team (e.g. 6 SDRs)" value={co.team} onChange={(e) => setCo({ ...co, team: e.target.value })} maxLength={40} />
        <input className={input} placeholder="CRM (e.g. HubSpot)" value={co.crm} onChange={(e) => setCo({ ...co, crm: e.target.value })} maxLength={30} />
      </div>

      <ol className="space-y-5">
        {QUESTIONS.map((Q, q) => (
          <li key={Q.q}>
            <div className="flex items-baseline gap-3">
              <span className="font-display text-xl font-semibold text-blue">{q + 1}</span>
              <div>
                <div className="font-semibold">{Q.q}</div>
                <div className="text-xs text-muted">{Q.hint}</div>
              </div>
            </div>
            <div className="mt-2 space-y-2 sm:pl-7">
              {answers.map((a, idx) =>
                a.q !== q ? null : (
                  <div key={idx} className="grid gap-2 sm:grid-cols-2">
                    <input className={input} placeholder="What should happen" value={a.want} onChange={(e) => set(idx, { want: e.target.value })} maxLength={90} />
                    <input className={input} placeholder="Instead of (what happens today)" value={a.today} onChange={(e) => set(idx, { today: e.target.value })} maxLength={70} />
                  </div>
                ),
              )}
              {!full && (
                <button type="button" onClick={() => setAnswers((a) => [...a, { q, want: '', today: '' }])} className="inline-flex items-center gap-1 text-xs text-blue hover:underline">
                  <Plus size={12} /> another answer
                </button>
              )}
            </div>
          </li>
        ))}
      </ol>

      <div className="flex flex-wrap items-center gap-4">
        <button disabled={!filled.length} className="btn-primary disabled:opacity-40">
          Put {filled.length || 'them'} on the board <ArrowRight size={16} />
        </button>
        <span className="text-xs text-muted">
          {filled.length} of {MAX_ITEMS} items. This replaces what's on the board now.
        </span>
      </div>
    </form>
  )
}
