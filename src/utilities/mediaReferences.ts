import type { CollectionAfterDeleteHook, Field, Payload, PayloadRequest } from 'payload'

/**
 * Pictures (and other uploads) that were deleted from the library but are still chosen in a
 * field elsewhere: a photo set, a cover, a slide, an image inside rich text. Payload keeps the
 * old id, and every later save of that record fails ("invalid selections"). This removes such
 * ids: from a list the picture is taken out, a single field is emptied, an array row that cannot
 * live without its picture is dropped, and a rich text image block is removed.
 *
 * `removeDeletedUploadReferences` runs after every delete in an upload collection (see
 * `cleanUpReferencesAfterDelete`), and once over everything with
 * `payload run src/scripts/cleanMediaReferences.ts` (add `--dry-run` to only list).
 */

type Dead = (collection: string, id: string) => boolean
type Data = Record<string, unknown>

const DROP = Symbol('drop row')
const isObject = (v: unknown): v is Data => Boolean(v) && typeof v === 'object' && !Array.isArray(v)
const idOf = (v: unknown): string | null => {
  if (v == null) return null
  if (isObject(v)) return v.id != null ? String(v.id) : null
  return String(v)
}

/** Removes dead upload ids from `data` (in place); true when something changed */
function cleanFields(fields: Field[], data: Data, dead: Dead): boolean {
  let changed = false
  for (const field of fields) {
    if (field.type === 'tabs') {
      for (const tab of field.tabs) {
        if ('name' in tab && tab.name) {
          const value = data[tab.name]
          if (isObject(value)) changed = cleanFields(tab.fields, value, dead) || changed
        } else changed = cleanFields(tab.fields, data, dead) || changed
      }
      continue
    }
    if (field.type === 'row' || field.type === 'collapsible') {
      changed = cleanFields(field.fields, data, dead) || changed
      continue
    }
    if (!('name' in field) || !field.name || !(field.name in data)) continue
    const value = data[field.name]

    switch (field.type) {
      case 'group':
        if (isObject(value)) changed = cleanFields(field.fields, value, dead) || changed
        break
      case 'array':
        if (Array.isArray(value)) {
          for (const row of value) if (isObject(row)) changed = cleanFields(field.fields, row, dead) || changed
          const kept = value.filter((row) => !(isObject(row) && row[DROP as unknown as string]))
          if (kept.length !== value.length) {
            data[field.name] = kept
            changed = true
          }
        }
        break
      case 'blocks':
        if (Array.isArray(value)) {
          for (const row of value) {
            const block = isObject(row) ? field.blocks?.find((b) => b.slug === row.blockType) : undefined
            if (block && isObject(row)) changed = cleanFields(block.fields, row, dead) || changed
          }
        }
        break
      case 'upload':
      case 'relationship': {
        const relationTo = field.relationTo
        const isDead = (item: unknown) => {
          if (Array.isArray(relationTo)) {
            return isObject(item) && typeof item.relationTo === 'string' && dead(item.relationTo, idOf(item.value) ?? '')
          }
          const id = idOf(item)
          return id != null && dead(relationTo, id)
        }
        if (Array.isArray(value)) {
          const kept = value.filter((item) => !isDead(item))
          if (kept.length !== value.length) {
            data[field.name] = kept
            changed = true
          }
        } else if (value != null && isDead(value)) {
          data[field.name] = null
          if (field.required) (data as Record<symbol, boolean>)[DROP] = true
          changed = true
        }
        break
      }
      case 'richText':
        if (isObject(value) && isObject(value.root)) changed = cleanLexical(value.root, dead) || changed
        break
    }
  }
  return changed
}

/** Rich text: drop image blocks whose upload is gone */
function cleanLexical(node: Data, dead: Dead): boolean {
  if (!Array.isArray(node.children)) return false
  let changed = false
  const kept = node.children.filter((child) => {
    if (!isObject(child)) return true
    if (child.type === 'upload' && typeof child.relationTo === 'string' && dead(child.relationTo, idOf(child.value) ?? '')) {
      changed = true
      return false
    }
    changed = cleanLexical(child, dead) || changed
    return true
  })
  if (changed) node.children = kept
  return changed
}

/** Top-level fields of `after` that differ from `before` */
function changedTopLevel(before: Data, after: Data): Data {
  const out: Data = {}
  for (const key of Object.keys(after)) {
    if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) out[key] = after[key]
  }
  return out
}

export type CleanReport = { where: string; fields: string[]; error?: string }

/**
 * Removes references to uploads that no longer exist. `only` limits it to ids just deleted
 * (the delete hook); without it, every upload collection is read to find what is missing.
 */
export async function removeDeletedUploadReferences(
  payload: Payload,
  { only, dryRun = false, req }: { only?: Record<string, Set<string>>; dryRun?: boolean; req?: PayloadRequest } = {},
): Promise<CleanReport[]> {
  const uploadSlugs = payload.config.collections.filter((c) => c.upload).map((c) => c.slug)
  let dead: Dead
  if (only) {
    dead = (collection, id) => Boolean(only[collection]?.has(id))
  } else {
    const existing: Record<string, Set<string>> = {}
    for (const slug of uploadSlugs) {
      const { docs } = await payload.find({ collection: slug, pagination: false, depth: 0, overrideAccess: true, req })
      existing[slug] = new Set(docs.map((d) => String(d.id)))
    }
    dead = (collection, id) => Boolean(existing[collection]) && !existing[collection].has(id)
  }

  const reports: CleanReport[] = []
  const context = { mediaCleanup: true, skipAudit: true }

  for (const collection of payload.config.collections) {
    if (collection.slug.startsWith('payload-')) continue
    const drafts = Boolean(collection.versions && typeof collection.versions === 'object' && collection.versions.drafts)
    const { docs } = await payload.find({
      collection: collection.slug,
      pagination: false,
      depth: 0,
      draft: drafts,
      overrideAccess: true,
      req,
    })
    for (const doc of docs as unknown as Data[]) {
      const copy = structuredClone(doc)
      if (!cleanFields(collection.fields, copy, dead)) continue
      const data = changedTopLevel(doc, copy)
      const report: CleanReport = { where: `${collection.slug} ${doc.id}`, fields: Object.keys(data) }
      reports.push(report)
      if (dryRun) continue
      try {
        await payload.update({
          collection: collection.slug,
          id: doc.id as string,
          data,
          depth: 0,
          draft: drafts && doc._status === 'draft',
          overrideAccess: true,
          context,
          req,
        })
      } catch (error) {
        report.error = error instanceof Error ? error.message : String(error)
      }
    }
  }

  for (const global of payload.config.globals) {
    const doc = (await payload.findGlobal({ slug: global.slug, depth: 0, overrideAccess: true, req })) as unknown as Data
    const copy = structuredClone(doc)
    if (!cleanFields(global.fields, copy, dead)) continue
    const data = changedTopLevel(doc, copy)
    const report: CleanReport = { where: `global ${global.slug}`, fields: Object.keys(data) }
    reports.push(report)
    if (dryRun) continue
    try {
      await payload.updateGlobal({ slug: global.slug, data, depth: 0, overrideAccess: true, context, req })
    } catch (error) {
      report.error = error instanceof Error ? error.message : String(error)
    }
  }
  return reports
}

/** For an upload collection's hooks.afterDelete: the deleted file leaves no broken choices behind */
export const cleanUpReferencesAfterDelete: CollectionAfterDeleteHook = async ({ req, doc, collection }) => {
  try {
    const reports = await removeDeletedUploadReferences(req.payload, {
      only: { [collection.slug]: new Set([String(doc.id)]) },
      req,
    })
    for (const r of reports) {
      if (r.error) req.payload.logger.warn(`Could not remove deleted ${collection.slug} ${doc.id} from ${r.where}: ${r.error}`)
    }
  } catch (error) {
    req.payload.logger.warn(`Removing references to deleted ${collection.slug} ${doc.id} failed: ${String(error)}`)
  }
  return doc
}
