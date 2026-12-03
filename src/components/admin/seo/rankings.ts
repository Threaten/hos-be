import type { Row } from './gsc'

/** Pure helpers for SEO → Rankings: matching Search Console rows to the SEO agent's keyword list. */

export type Stat = { clicks: number; impressions: number; position: number; page?: string }

/** Google counts "học bartender" and "hoc bartender" as different searches, so matching is exact (case and spaces aside). */
export const norm = (query: string) => query.toLowerCase().replace(/\s+/g, ' ').trim()

/** query+page rows → per query: clicks, impressions, impression-weighted position, the page shown most. */
export function byQuery(rows: Row[]) {
  const map = new Map<string, Stat & { weighted: number; pages: Map<string, number> }>()
  for (const row of rows) {
    const key = norm(row.keys[0])
    const entry = map.get(key) ?? { clicks: 0, impressions: 0, position: 0, weighted: 0, pages: new Map() }
    entry.clicks += row.clicks
    entry.impressions += row.impressions
    entry.weighted += row.position * row.impressions
    entry.pages.set(row.keys[1], (entry.pages.get(row.keys[1]) ?? 0) + row.impressions)
    map.set(key, entry)
  }
  const out = new Map<string, Stat>()
  for (const [key, entry] of map) {
    out.set(key, {
      clicks: entry.clicks,
      impressions: entry.impressions,
      position: entry.impressions ? entry.weighted / entry.impressions : 0,
      page: [...entry.pages.entries()].sort((a, b) => b[1] - a[1])[0]?.[0],
    })
  }
  return out
}

export type Keyword = { keyword: string; target?: string }
export type Group = { title: string; keywords: Keyword[] }

/** A comment line as a short group title: "--- core: pha chế + city (bar drinks...)" -> "core: pha chế + city". */
function title(comment: string) {
  const text = comment.replace(/^#+\s*(-{2,}\s*)?/, '').replace(/\s*-{2,}\s*$/, '').trim()
  const short = text.split(/\s\(|\.\s/)[0].trim()
  return short.length > 70 ? `${short.slice(0, 67).trimEnd()}...` : short
}

/**
 * keywords.txt: "keyword | /target-page" lines (the target is optional). The comment block before a run of
 * keywords names the group: its last line when that is a short heading, otherwise its first line, shortened.
 */
export function parseKeywords(text: string): Group[] {
  const groups: Group[] = []
  let heading = 'Keywords'
  let block: string[] = []
  const seen = new Set<string>()
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    if (line.startsWith('#')) {
      block.push(line)
      continue
    }
    if (block.length) {
      // A heading line is short and complete; a sentence that had to be cut is a note, not a heading.
      const lastLine = block[block.length - 1].replace(/^#+\s*(-{2,}\s*)?/, '').trim()
      const last = title(lastLine)
      heading = last.length <= 50 && !/[(.]/.test(lastLine.slice(last.length)) ? last : title(block[0])
      block = []
    }
    const [keyword, target] = line.split('|').map((part) => part.trim())
    const key = norm(keyword)
    if (!key || seen.has(key)) continue
    seen.add(key)
    if (groups.at(-1)?.title !== heading) groups.push({ title: heading, keywords: [] })
    groups.at(-1)!.keywords.push({ keyword, target: target || undefined })
  }
  return groups
}

/** "/courses" on the main site, "branch.example.com/menu" on another host of the same property. */
export function shortPage(url: string | undefined, siteUrl?: string) {
  if (!url) return ''
  try {
    const u = new URL(url)
    const main = siteUrl ? new URL(siteUrl).hostname : ''
    const p = u.pathname.replace(/\/$/, '') || '/'
    return !main || u.hostname === main ? p : `${u.hostname}${p === '/' ? '' : p}`
  } catch {
    return url
  }
}

/** Whether Google shows the page the keyword list plans for it ("/path" or a full URL). */
export const sameTarget = (page: string, target: string | undefined, siteUrl?: string) => {
  if (!target) return true
  const planned = target.startsWith('/') ? target.replace(/\/$/, '') || '/' : shortPage(target, siteUrl)
  return page === planned
}
