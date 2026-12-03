import type { AdminViewServerProps } from 'payload'

import path from 'node:path'
import React from 'react'

import { isSuperAdmin } from '@/access/isSuperAdmin'

import { rankingReport, type Report, type Totals } from './gsc'
import { byQuery, norm, parseKeywords, sameTarget, shortPage, type Stat } from './rankings'
import { SeoPage } from './SeoPage'
import { formatDate, readText, stateDir } from './shared'

/**
 * SEO → Rankings (/admin/seo/rankings), super admins only: Google positions over the last 7 and
 * 28 days, fetched live from Search Console when the page opens (cached 10 minutes; "Refresh"
 * fetches again). The keyword list is the SEO agent's state/keywords.txt.
 */

const fmt = (n: number, digits = 0) => n.toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: digits })

/** Position with a class for page 1 / page 2 / further. */
function Position({ stat }: { stat?: Stat }) {
  if (!stat || !stat.impressions) return <span className="seo-rank seo-rank--none">not shown</span>
  const p = stat.position
  const cls = p <= 10 ? 'seo-rank--p1' : p <= 20 ? 'seo-rank--p2' : 'seo-rank--far'
  return (
    <span className={`seo-rank ${cls}`} title={`Page ${Math.ceil(p / 10)}`}>
      {fmt(p, 1)}
    </span>
  )
}

/** Places gained over the last 7 days compared with the 28-day average (positive = moving up). */
function Trend({ week, month }: { week?: Stat; month?: Stat }) {
  if (!week?.impressions || !month?.impressions) return <span className="seo-page__no">-</span>
  const gained = month.position - week.position
  if (Math.abs(gained) < 0.5) return <span className="seo-page__no">steady</span>
  return (
    <span className={gained > 0 ? 'seo-trend--up' : 'seo-trend--down'}>
      {gained > 0 ? '+' : '-'}
      {fmt(Math.abs(gained), 1)}
    </span>
  )
}

function Change({ now, before, lowerIsBetter = false, digits = 0, suffix = '' }: {
  now: number
  before: number
  lowerIsBetter?: boolean
  digits?: number
  suffix?: string
}) {
  if (!before) return <span className="seo-page__no">no earlier data</span>
  const diff = now - before
  if (Math.abs(diff) < 10 ** -digits / 2) return <span className="seo-page__no">same as before</span>
  const better = lowerIsBetter ? diff < 0 : diff > 0
  return (
    <span className={better ? 'seo-trend--up' : 'seo-trend--down'}>
      {diff > 0 ? '+' : '-'}
      {fmt(Math.abs(diff), digits)}
      {suffix} vs previous
    </span>
  )
}

function Summary({ days, start, end, totals, previous }: { days: number; start: string; end: string; totals: Totals; previous: Totals }) {
  return (
    <section className="seo-page__card">
      <h3>Last {days} days</h3>
      <p className="seo-page__meta">
        {start} to {end}
      </p>
      <div className="seo-page__stats">
        <div>
          <strong>{fmt(totals.clicks)}</strong>
          <span>Clicks</span>
          <Change now={totals.clicks} before={previous.clicks} />
        </div>
        <div>
          <strong>{fmt(totals.impressions)}</strong>
          <span>Impressions</span>
          <Change now={totals.impressions} before={previous.impressions} />
        </div>
        <div>
          <strong>{fmt(totals.ctr * 100, 1)}%</strong>
          <span>Click rate</span>
          <Change now={totals.ctr * 100} before={previous.ctr * 100} digits={1} suffix=" pts" />
        </div>
        <div>
          <strong>{totals.position ? fmt(totals.position, 1) : '-'}</strong>
          <span>Average position</span>
          <Change now={totals.position} before={previous.position} lowerIsBetter digits={1} />
        </div>
      </div>
    </section>
  )
}

export async function SeoRankingsView(props: AdminViewServerProps) {
  const { req } = props.initPageResult
  if (!isSuperAdmin(req.user as Parameters<typeof isSuperAdmin>[0])) {
    return (
      <SeoPage props={props} title="Rankings" intro="Google positions for the website.">
        <p className="seo-page__empty">This page is only for administrators.</p>
      </SeoPage>
    )
  }

  const fresh = props.searchParams?.fresh === '1'
  let report: Report | null = null
  let error: string | null = null
  try {
    report = await rankingReport(fresh)
  } catch (e) {
    error = e instanceof Error ? e.message : String(e)
  }
  const keywordsFile = await readText(path.join(stateDir(), 'keywords.txt'))
  const groups = keywordsFile ? parseKeywords(keywordsFile.text) : []
  const admin = req.payload.config.routes.admin

  const intro = 'Where the website shows up on Google, straight from Search Console: the last 7 and 28 days.'

  if (error || !report) {
    return (
      <SeoPage props={props} title="Rankings" intro={intro}>
        <div className="seo-page__alert">
          {error ? (
            <>Search Console could not be read: {error}</>
          ) : (
            <>
              Search Console is not set up on this server (GSC_KEY_FILE and GSC_SITE, in the CMS environment or the SEO
              agent&apos;s env file).
            </>
          )}
        </div>
      </SeoPage>
    )
  }

  const [week, month] = report.windows
  const w = byQuery(week.rows)
  const m = byQuery(month.rows)
  const listed = new Set(groups.flatMap((group) => group.keywords.map((k) => norm(k.keyword))))
  const onPageOne = (stats: Map<string, Stat>) =>
    [...listed].filter((key) => {
      const s = stats.get(key)
      return s && s.impressions && s.position <= 10
    }).length
  const others = [...m.entries()]
    .filter(([key]) => !listed.has(key))
    .sort((a, b) => b[1].impressions - a[1].impressions)
    .slice(0, 30)

  return (
    <SeoPage props={props} title="Rankings" intro={intro}>
      <div className="seo-page__body">
        <p className="seo-page__meta">
          {report.site} · fetched {formatDate(report.fetchedAt)}
          {report.lastDay ? ` · newest Google data: ${report.lastDay}` : ''} · Search Console runs about 1 to 2 days behind
          and the newest days are provisional ·{' '}
          <a href={`${admin}/seo/rankings?fresh=1`}>Refresh now</a>
        </p>

        <div className="seo-page__grid">
          <Summary {...week} />
          <Summary {...month} />
        </div>

        {groups.length ? (
          <section>
            <h3>
              Target searches <span className="seo-page__count">{listed.size}</span>
            </h3>
            <p className="seo-page__meta">
              On page 1: {onPageOne(w)} in the last 7 days, {onPageOne(m)} in the last 28 days. Position is the average place
              on Google (1 = top). Searches with and without accents are separate on Google, so both are listed. Trend: places
              gained in the last 7 days compared with the 28-day average.
            </p>
            <div className="seo-page__table-wrap">
              <table className="seo-page__table">
                <thead>
                  <tr>
                    <th>Search</th>
                    <th className="seo-page__num">7 days</th>
                    <th className="seo-page__num">28 days</th>
                    <th className="seo-page__num">Trend</th>
                    <th className="seo-page__num">Impressions (28d)</th>
                    <th className="seo-page__num">Clicks (28d)</th>
                    <th>Page Google shows</th>
                  </tr>
                </thead>
                <tbody>
                  {groups.map((group) => (
                    <React.Fragment key={group.title}>
                      <tr className="seo-page__group">
                        <td colSpan={7}>{group.title}</td>
                      </tr>
                      {group.keywords.map(({ keyword, target }) => {
                        const key = norm(keyword)
                        const week7 = w.get(key)
                        const month28 = m.get(key)
                        const page = shortPage(week7?.page ?? month28?.page, report.siteUrl)
                        const wrongPage = Boolean(page) && !sameTarget(page, target, report.siteUrl)
                        return (
                          <tr key={key}>
                            <td>{keyword}</td>
                            <td className="seo-page__num">
                              <Position stat={week7} />
                            </td>
                            <td className="seo-page__num">
                              <Position stat={month28} />
                            </td>
                            <td className="seo-page__num">
                              <Trend week={week7} month={month28} />
                            </td>
                            <td className="seo-page__num">{fmt(month28?.impressions ?? 0)}</td>
                            <td className="seo-page__num">{fmt(month28?.clicks ?? 0)}</td>
                            <td>
                              {page ? <code>{page}</code> : <span className="seo-page__no">-</span>}
                              {wrongPage && target ? (
                                <span className="seo-page__page-title">planned page: {target}</span>
                              ) : null}
                            </td>
                          </tr>
                        )
                      })}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        <section>
          <h3>
            Other searches that show the website <span className="seo-page__count">{others.length}</span>
          </h3>
          <p className="seo-page__meta">The most seen searches of the last 28 days that are not on the target list.</p>
          <div className="seo-page__table-wrap">
            <table className="seo-page__table">
              <thead>
                <tr>
                  <th>Search</th>
                  <th className="seo-page__num">7 days</th>
                  <th className="seo-page__num">28 days</th>
                  <th className="seo-page__num">Impressions (28d)</th>
                  <th className="seo-page__num">Clicks (28d)</th>
                  <th>Page Google shows</th>
                </tr>
              </thead>
              <tbody>
                {others.map(([key, month28]) => (
                  <tr key={key}>
                    <td>{key}</td>
                    <td className="seo-page__num">
                      <Position stat={w.get(key)} />
                    </td>
                    <td className="seo-page__num">
                      <Position stat={month28} />
                    </td>
                    <td className="seo-page__num">{fmt(month28.impressions)}</td>
                    <td className="seo-page__num">{fmt(month28.clicks)}</td>
                    <td>
                      <code>{shortPage(month28.page, report.siteUrl)}</code>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </SeoPage>
  )
}
