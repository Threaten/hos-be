import { getPayload } from 'payload'
import config from '../payload.config'
import { removeDeletedUploadReferences } from '../utilities/mediaReferences'

/**
 * Removes every choice of a picture or file that was deleted from the library.
 *   payload run src/scripts/cleanMediaReferences.ts            (fix)
 *   DRY_RUN=1 payload run src/scripts/cleanMediaReferences.ts  (only list; payload run does not pass flags on)
 */
const dryRun = Boolean(process.env.DRY_RUN) || process.argv.includes('--dry-run')
const payload = await getPayload({ config })
try {
  const reports = await removeDeletedUploadReferences(payload, { dryRun })
  if (!reports.length) console.log('No references to deleted uploads.')
  for (const r of reports) console.log(`${dryRun ? 'would fix' : r.error ? 'FAILED' : 'fixed'}: ${r.where} (${r.fields.join(', ')})${r.error ? ` ${r.error}` : ''}`)
} finally {
  process.exit(0)
}
