import { useEffect, useState } from 'react'
import { Check, Link2, MessagesSquare, Printer, RotateCcw } from 'lucide-react'
import Sheet from './Sheet'
import { Interview } from './Interview'
import { blankSheet, encodeSheet, exampleSheet, loadSheet, saveSheet, type Sheet as SheetT } from './model'

const tool = 'inline-flex items-center gap-1.5 rounded-full border border-ink/20 bg-white px-3.5 py-2 text-[13px] font-medium hover:border-ink'

export default function Sorter() {
  const [sheet, setSheet] = useState<SheetT>(loadSheet)
  const [interview, setInterview] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => saveSheet(sheet), [sheet])

  function load(s: SheetT) {
    setSheet(s)
    setInterview(false)
    history.replaceState(null, '', location.pathname)
    requestAnimationFrame(() => document.getElementById('board')?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }
  async function copyLink() {
    const url = `${location.origin}${location.pathname}#s=${encodeSheet(sheet)}`
    history.replaceState(null, '', url)
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      /* the link is in the address bar either way */
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="sorter-page min-h-screen">
      <header className="no-print border-b border-line">
        <div className="wrap py-12 sm:py-14">
          <h1 className="max-w-3xl font-display text-4xl font-semibold leading-[1.03] tracking-tight sm:text-5xl">Sort your RevOps backlog on one page</h1>
          <p className="mt-4 max-w-2xl text-lg text-ink2">
            Two questions decide what to build first and who should run it: AI, automation or a person. Drag each number onto the charts and the plan writes itself.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2">
            <button onClick={() => setInterview(!interview)} aria-expanded={interview} className="btn-primary">
              <MessagesSquare size={16} /> Start with five questions
            </button>
            <span className="text-sm text-muted">Or edit the example below. Click any text to change it.</span>
          </div>
        </div>
      </header>

      {interview && (
        <section className="no-print wrap pt-8">
          <Interview onDone={load} onClose={() => setInterview(false)} />
        </section>
      )}

      <section id="board" className="sorter-board wrap py-8">
        <div className="no-print mx-auto mb-4 flex max-w-[960px] flex-wrap items-center gap-2">
          <button onClick={() => load(blankSheet())} className={tool}>
            <RotateCcw size={14} /> Start blank
          </button>
          <button onClick={() => load(exampleSheet())} className={tool}>
            Load the example
          </button>
          <span className="flex-1" />
          <button onClick={copyLink} className={tool}>
            {copied ? <Check size={14} /> : <Link2 size={14} />} {copied ? 'Link copied' : 'Copy link'}
          </button>
          <button onClick={() => window.print()} className={`${tool} !border-ink !bg-ink !text-paper hover:!bg-blue`}>
            <Printer size={14} /> Print or save PDF
          </button>
        </div>
        <div className="sheet-frame mx-auto max-w-[960px] rounded-2xl border border-line bg-paper p-5 shadow-[0_20px_60px_-30px_rgba(20,22,28,0.35)] sm:p-8">
          <Sheet sheet={sheet} onChange={setSheet} />
        </div>
        <p className="no-print mx-auto mt-3 max-w-[960px] text-xs text-muted">
          Your board is saved in this browser only. "Copy link" puts the whole board in the link, so anyone you send it to sees the same page.
        </p>
      </section>
    </div>
  )
}
