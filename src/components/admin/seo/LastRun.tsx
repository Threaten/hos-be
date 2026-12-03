import React from 'react'

import { firstSentence, RUN_LABELS, type Run, succeeded } from './runs'
import { formatDate, Inline } from './shared'

/** The agent's short Markdown report: paragraphs, "- " lists (nested items joined on), **bold** and `code`. */
export function Report({ text }: { text: string }) {
  const blocks: React.ReactNode[] = []
  let paragraph: string[] = []
  let list: string[] = []
  const flush = () => {
    if (paragraph.length) {
      const content = paragraph.join(' ')
      blocks.push(
        <p key={blocks.length}>
          <Inline text={content.replace(/^#+\s*/, '')} />
        </p>,
      )
      paragraph = []
    }
    if (list.length) {
      blocks.push(
        <ul key={blocks.length}>
          {list.map((item, index) => (
            <li key={index}>
              <Inline text={item} />
            </li>
          ))}
        </ul>,
      )
      list = []
    }
  }
  for (const line of text.split(/\r?\n/)) {
    const item = line.match(/^[-*]\s+(.*)$/)
    const nested = line.match(/^\s+[-*]\s+(.*)$/)
    if (!line.trim()) flush()
    else if (item) {
      if (paragraph.length) flush()
      list.push(item[1])
    } else if ((nested || /^\s+\S/.test(line)) && list.length) list[list.length - 1] += ` ${(nested?.[1] ?? line).trim()}`
    else {
      if (list.length) flush()
      paragraph.push(line.trim())
    }
  }
  flush()
  return <div className="seo-run__report">{blocks}</div>
}

const duration = (run: Run) => {
  if (!run.finishedAt) return null
  const minutes = Math.max(1, Math.round((run.finishedAt.getTime() - run.startedAt.getTime()) / 60_000))
  return minutes >= 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${minutes} min`
}

function Status({ run }: { run: Run }) {
  const ok = succeeded(run)
  if (ok === undefined) return <span className="seo-run__status seo-run__status--running">Running or stopped</span>
  return ok ? (
    <span className="seo-run__status seo-run__status--ok">Finished</span>
  ) : (
    <span className="seo-run__status seo-run__status--failed">Failed (status {run.status})</span>
  )
}

const meta = (run: Run) =>
  [formatDate(run.startedAt), duration(run), run.steps ? `${run.steps} steps` : null].filter(Boolean).join(' · ')

/**
 * The last nightly run, highlighted, with its own report; the Instagram checks and daily reviews since
 * then as one-liners that open; older runs folded away.
 */
export function LastRun({ runs }: { runs: Run[] }) {
  const lastIndex = runs.findIndex((run) => run.kind === 'nightly')
  const last = lastIndex >= 0 ? runs[lastIndex] : runs[0]
  if (!last) return null
  const since = runs.slice(0, runs.indexOf(last))
  const earlier = runs.slice(runs.indexOf(last) + 1)

  return (
    <section className="seo-run" aria-label="Last run">
      <header className="seo-run__head">
        <div>
          <p className="seo-run__eyebrow">Last {last.kind === 'nightly' ? 'run' : RUN_LABELS[last.kind].toLowerCase()}</p>
          <h2>{RUN_LABELS[last.kind]}</h2>
          <p className="seo-page__meta">{meta(last)}</p>
        </div>
        <Status run={last} />
      </header>
      {last.report ? (
        <Report text={last.report} />
      ) : (
        <p className="seo-page__empty">This run left no report (it stopped before finishing).</p>
      )}

      {since.length ? <RunList title="Since then" runs={since} open /> : null}
      {earlier.length ? <RunList title="Earlier runs" runs={earlier} /> : null}
    </section>
  )
}

function RunList({ title, runs, open = false }: { title: string; runs: Run[]; open?: boolean }) {
  return (
    <details className="seo-run__more" open={open}>
      <summary>
        {title} <span className="seo-page__count">{runs.length}</span>
      </summary>
      <ul className="seo-run__list">
        {runs.map((run) => (
          <li key={run.file}>
            <details>
              <summary>
                <strong>{RUN_LABELS[run.kind]}</strong> <span className="seo-page__meta">{meta(run)}</span>{' '}
                {succeeded(run) === false ? <span className="seo-run__status seo-run__status--failed">Failed</span> : null}
                <span className="seo-run__line">{run.report ? firstSentence(run.report) : 'No report.'}</span>
              </summary>
              {run.report ? <Report text={run.report} /> : null}
            </details>
          </li>
        ))}
      </ul>
    </details>
  )
}
