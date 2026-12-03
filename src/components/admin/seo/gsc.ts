import crypto from 'node:crypto'
import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { stateDir } from './shared'

/**
 * Read-only Google Search Console client for the SEO pages. It uses the service-account key the
 * SEO agent already has on this server: GSC_KEY_FILE and GSC_SITE (and SITE_URL) come from the
 * CMS environment if set, otherwise from the agent's env file next to its state folder. Only
 * those three values are read from that file.
 */

type Settings = { keyFile: string; site: string; siteUrl?: string }

async function settings(): Promise<Settings | null> {
  let keyFile = process.env.GSC_KEY_FILE
  let site = process.env.GSC_SITE
  let siteUrl = process.env.SITE_URL
  if (!keyFile || !site) {
    try {
      const env = await readFile(path.join(path.dirname(stateDir()), 'env'), 'utf8')
      const value = (name: string) =>
        env
          .match(new RegExp(`^${name}=(.*)$`, 'm'))?.[1]
          ?.trim()
          .replace(/^(['"])(.*)\1$/, '$2')
      keyFile ||= value('GSC_KEY_FILE')
      site ||= value('GSC_SITE')
      siteUrl ||= value('SITE_URL')
    } catch {
      /* no agent on this server */
    }
  }
  return keyFile && site ? { keyFile, site, siteUrl } : null
}

let cachedToken: { token: string; expires: number } | null = null

async function accessToken(keyFile: string) {
  if (cachedToken && cachedToken.expires > Date.now()) return cachedToken.token
  const key = JSON.parse(await readFile(keyFile, 'utf8')) as { client_email: string; private_key: string }
  const now = Math.floor(Date.now() / 1000)
  const b64 = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
  const unsigned = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({
    iss: key.client_email,
    scope: 'https://www.googleapis.com/auth/webmasters.readonly',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  })}`
  const signature = crypto.sign('RSA-SHA256', Buffer.from(unsigned), key.private_key).toString('base64url')
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${unsigned}.${signature}`,
    }),
    cache: 'no-store',
  })
  const json = (await res.json()) as { access_token?: string; error_description?: string }
  if (!json.access_token) throw new Error(`Google sign-in failed: ${json.error_description ?? res.status}`)
  cachedToken = { token: json.access_token, expires: Date.now() + 50 * 60_000 }
  return json.access_token
}

export type Row = { keys: string[]; clicks: number; impressions: number; ctr: number; position: number }

/** One Search Analytics query. dataState "all" includes the freshest (still provisional) days. */
async function query(s: Settings, body: Record<string, unknown>): Promise<Row[]> {
  const res = await fetch(
    `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(s.site)}/searchAnalytics/query`,
    {
      method: 'POST',
      headers: { authorization: `Bearer ${await accessToken(s.keyFile)}`, 'content-type': 'application/json' },
      body: JSON.stringify({ dataState: 'all', ...body }),
      cache: 'no-store',
    },
  )
  const json = (await res.json()) as { rows?: Row[]; error?: { message?: string } }
  if (!res.ok) throw new Error(json.error?.message ?? `Search Console answered ${res.status}`)
  return json.rows ?? []
}

/** Every query+page row of a date range (paged). */
async function allRows(s: Settings, startDate: string, endDate: string) {
  const rows: Row[] = []
  for (let startRow = 0; startRow < 50_000; startRow += 25_000) {
    const page = await query(s, { startDate, endDate, dimensions: ['query', 'page'], rowLimit: 25_000, startRow })
    rows.push(...page)
    if (page.length < 25_000) break
  }
  return rows
}

/** YYYY-MM-DD in Vietnam time, `offset` days before today. */
const vnDay = (offset: number) =>
  new Date(Date.now() + 7 * 3600_000 - offset * 86_400_000).toISOString().slice(0, 10)

export type Totals = { clicks: number; impressions: number; ctr: number; position: number }
export type Window = {
  days: number
  start: string
  end: string
  totals: Totals
  previous: Totals
  rows: Row[]
}
export type Report = { site: string; siteUrl?: string; fetchedAt: Date; lastDay?: string; windows: Window[] }

const empty: Totals = { clicks: 0, impressions: 0, ctr: 0, position: 0 }

async function windowFor(s: Settings, days: number): Promise<Window> {
  const start = vnDay(days - 1)
  const end = vnDay(0)
  const [totals, previous, rows] = await Promise.all([
    query(s, { startDate: start, endDate: end }),
    query(s, { startDate: vnDay(2 * days - 1), endDate: vnDay(days) }),
    allRows(s, start, end),
  ])
  return { days, start, end, totals: totals[0] ?? empty, previous: previous[0] ?? empty, rows }
}

// Search Console data changes a few times a day at most; one fetch per 10 minutes is plenty and keeps
// the page fast when several people open it.
let cachedReport: { report: Report; at: number } | null = null

export async function rankingReport(fresh = false): Promise<Report | null> {
  const s = await settings()
  if (!s) return null
  if (!fresh && cachedReport && Date.now() - cachedReport.at < 10 * 60_000) return cachedReport.report
  const [windows, lastDays] = await Promise.all([
    Promise.all([windowFor(s, 7), windowFor(s, 28)]),
    query(s, { startDate: vnDay(9), endDate: vnDay(0), dimensions: ['date'] }),
  ])
  const report: Report = {
    site: s.site,
    siteUrl: s.siteUrl,
    fetchedAt: new Date(),
    lastDay: lastDays.map((row) => row.keys[0]).sort().at(-1),
    windows,
  }
  cachedReport = { report, at: Date.now() }
  return report
}
