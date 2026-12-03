import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'

import { stateDir } from './shared'

/**
 * The SEO agent's run logs (logs/ next to its state folder). Every run writes one file, named by its
 * start time on the server clock (UTC): "2026-12-02_1930.log" (nightly), "…-social.log" (Instagram
 * check), "review-….log" (daily review). Each ends with the agent's own short report after the
 * "[hh:mm:ss] done: success, 25 steps" line and a "=== finished … with status 0 ===" line.
 */

export type RunKind = 'nightly' | 'instagram' | 'review'
export type Run = {
  file: string
  kind: RunKind
  startedAt: Date
  finishedAt?: Date
  status?: number
  steps?: number
  outcome?: string
  report: string
}

export const RUN_LABELS: Record<RunKind, string> = {
  nightly: 'Nightly run',
  instagram: 'Instagram check',
  review: 'Daily review',
}

const NAME = /^(review-)?(\d{4}-\d{2}-\d{2})_(\d{2})(\d{2})(-social)?\.log$/

const utc = (date: string, time: string) => new Date(`${date}T${time}Z`)

export const logsDir = () => path.join(path.dirname(stateDir()), 'logs')

function parse(file: string, text: string): Run | null {
  const name = file.match(NAME)
  if (!name) return null
  const [, review, date, hh, mm, social] = name
  const lines = text.split(/\r?\n/)
  const doneAt = lines.findIndex((line) => /^\[\d{2}:\d{2}:\d{2}\] done: /.test(line))
  const endAt = lines.findIndex((line) => /^=== (?:review )?finished /.test(line))
  const done = doneAt >= 0 ? lines[doneAt].match(/done: (\w+)(?:, (\d+) steps)?/) : null
  const end = endAt >= 0 ? lines[endAt].match(/finished (\S+) (\S+) with status (-?\d+)/) : null
  // The report is the text after the "done:" line; a run that stopped early has none.
  const report =
    doneAt >= 0
      ? lines
          .slice(doneAt + 1, endAt > doneAt ? endAt : undefined)
          .join('\n')
          .trim()
      : ''
  return {
    file,
    kind: review ? 'review' : social ? 'instagram' : 'nightly',
    startedAt: utc(date, `${hh}:${mm}:00`),
    finishedAt: end ? utc(end[1], end[2]) : undefined,
    status: end ? Number(end[3]) : undefined,
    steps: done?.[2] ? Number(done[2]) : undefined,
    outcome: done?.[1],
    report,
  }
}

/** The newest `limit` runs, newest first. */
export async function recentRuns(limit = 15): Promise<Run[]> {
  let files: string[]
  try {
    files = (await readdir(logsDir())).filter((file) => NAME.test(file))
  } catch {
    return []
  }
  const key = (file: string) => file.replace(/^review-/, '')
  files.sort((a, b) => key(b).localeCompare(key(a)))
  const runs = await Promise.all(
    files.slice(0, limit).map(async (file) => {
      try {
        return parse(file, await readFile(path.join(logsDir(), file), 'utf8'))
      } catch {
        return null
      }
    }),
  )
  return runs.filter((run): run is Run => Boolean(run))
}

/** Finished with status 0; undefined while it is still running (no "finished" line yet). */
export const succeeded = (run: Run) => (run.status === undefined ? undefined : run.status === 0)

/** The first sentence of a report, for one-line summaries. */
export function firstSentence(report: string) {
  const text = report
    .replace(/\*\*/g, '')
    .replace(/`/g, '')
    .replace(/^[-*]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim()
  const match = text.match(/^(.{20,240}?[.!?])(\s|$)/)
  return match ? match[1] : text.slice(0, 200)
}
