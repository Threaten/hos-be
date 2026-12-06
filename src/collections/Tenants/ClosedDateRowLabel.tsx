'use client'

import { useRowLabel } from '@payloadcms/ui'

const day = (value?: string | null) =>
  value
    ? new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Ho_Chi_Minh',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(new Date(value))
    : ''

/** "24 Dec 2026 – 26 Dec 2026 · Private event" instead of "Closed day 01" */
export function ClosedDateRowLabel() {
  const { data, rowNumber } = useRowLabel<{ from?: string | null; to?: string | null; reason?: string | null }>()
  const from = day(data?.from)
  const to = day(data?.to)
  if (!from) return <span>Closed day {String((rowNumber ?? 0) + 1).padStart(2, '0')}</span>
  return (
    <span>
      {to && to !== from ? `${from} – ${to}` : from}
      {data?.reason?.trim() ? <span style={{ opacity: 0.55 }}> · {data.reason.trim()}</span> : null}
    </span>
  )
}
