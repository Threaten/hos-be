import { getPayload } from 'payload'
import config from '../payload.config'

/**
 * Days without bookings first lived on each branch (a "closedDates" list in a Bookings tab);
 * they now have their own collection under Reservations. This copies the old rows over,
 * skipping any already there (same branch and day), and leaves the old data in place.
 *   payload run src/scripts/moveClosedDates.ts
 *   DRY_RUN=1 payload run src/scripts/moveClosedDates.ts   (only list)
 */
type OldRow = { from?: Date | string | null; to?: Date | string | null; reason?: string | null }

const dryRun = Boolean(process.env.DRY_RUN)
const payload = await getPayload({ config })
try {
  const raw = (payload.db as unknown as { connection: { collection: (n: string) => { find: (q: object) => { toArray: () => Promise<unknown[]> } } } }).connection.collection('tenants')
  const tenants = (await raw.find({ 'closedDates.0': { $exists: true } }).toArray()) as {
    _id: { toString(): string }
    name?: string
    closedDates: OldRow[]
  }[]
  if (!tenants.length) console.log('No old closed days to move.')
  for (const tenant of tenants) {
    const branch = tenant._id.toString()
    for (const row of tenant.closedDates) {
      if (!row.from) continue
      const from = new Date(row.from).toISOString()
      const { totalDocs } = await payload.find({
        collection: 'closed-days',
        where: { and: [{ branch: { equals: branch } }, { from: { equals: from } }] },
        limit: 1,
        depth: 0,
        overrideAccess: true,
      })
      const what = `${tenant.name}: ${from}${row.to ? ` to ${new Date(row.to).toISOString()}` : ''} ${row.reason ?? ''}`
      if (totalDocs) {
        console.log(`already there: ${what}`)
        continue
      }
      if (!dryRun) {
        await payload.create({
          collection: 'closed-days',
          data: { branch, from, to: row.to ? new Date(row.to).toISOString() : null, reason: row.reason ?? null },
          overrideAccess: true,
        })
      }
      console.log(`${dryRun ? 'would move' : 'moved'}: ${what}`)
    }
  }
} finally {
  process.exit(0)
}
