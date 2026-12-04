import { getPayload } from 'payload'
import config from '../payload.config'
import { removeDeletedUploadReferences } from '../utilities/mediaReferences'

/**
 * Removes every choice of a picture or file that was deleted from the library.
 *   payload run src/scripts/cleanMediaReferences.ts            (fix)
 *   payload run src/scripts/cleanMediaReferences.ts --dry-run  (only list)
 */
const dryRun = process.argv.includes('--dry-run')
const payload = await getPayload({ config })
try {
  const reports = await removeDeletedUploadReferences(payload, { dryRun })
  if (!reports.length) console.log('No references to deleted uploads.')
  for (const r of reports) console.log(`${dryRun ? 'would fix' : r.error ? 'FAILED' : 'fixed'}: ${r.where} (${r.fields.join(', ')})${r.error ? ` ${r.error}` : ''}`)
} finally {
  process.exit(0)
}
