import type { CollectionSlug, GlobalSlug, PayloadHandler, PayloadRequest } from 'payload'

import {
  addDataAndFileToRequest,
  APIError,
  commitTransaction,
  Forbidden,
  initTransaction,
  killTransaction,
} from 'payload'

import type { DocumentTarget } from '../lib/getDocumentAccess.js'
import type { PartialSave, SaveTranslationsBody, TranslationChange } from '../types.js'

import { buildUpdateData } from '../lib/buildUpdateData.js'
import { collectTranslatableFields } from '../lib/collectTranslatableFields.js'
import { getAvailableLocales } from '../lib/getAvailableLocales.js'
import { getDocumentAccess } from '../lib/getDocumentAccess.js'

const isChange = (change: unknown): change is TranslationChange =>
  Boolean(change) &&
  typeof change === 'object' &&
  typeof (change as TranslationChange).key === 'string' &&
  'value' in (change as TranslationChange)

const parseBody = (data: unknown): SaveTranslationsBody => {
  const { changes, updatedAt } = (data ?? {}) as Partial<SaveTranslationsBody>

  if (
    (typeof updatedAt !== 'string' && updatedAt !== null) ||
    !changes ||
    typeof changes !== 'object' ||
    !Object.values(changes).every((list) => Array.isArray(list) && list.every(isChange))
  ) {
    throw new APIError('Expected a body with "updatedAt" and "changes".', 400, null, true)
  }

  return { changes, updatedAt }
}

const getTarget = (
  req: PayloadRequest,
  entity: { collection: CollectionSlug } | { global: GlobalSlug },
): DocumentTarget => {
  if ('global' in entity) {
    return entity
  }

  const { payload } = req
  const { customIDType } = payload.collections[entity.collection]
  const id = String(req.routeParams?.id)

  return {
    ...entity,
    id: (customIDType ?? payload.db.defaultIDType) === 'number' ? Number(id) : id,
  }
}

/**
 * Saves changes to several locales of one document or global. All or nothing if the database has
 * transactions. Otherwise the error says which locales were saved.
 */
export const createSaveTranslationsHandler =
  (entity: { collection: CollectionSlug } | { global: GlobalSlug }): PayloadHandler =>
  async (req) => {
    if (!req.user) {
      throw new Forbidden(req.t)
    }

    await addDataAndFileToRequest(req)

    const { payload } = req
    const { changes, updatedAt } = parseBody(req.data)
    const document = getDocumentAccess(req, getTarget(req, entity))

    const availableLocales = new Set((await getAvailableLocales(req)).map(({ code }) => code))
    const lockedOutLocale = Object.keys(changes).find((locale) => !availableLocales.has(locale))

    if (lockedOutLocale) {
      throw new APIError(`Locale "${lockedOutLocale}" is not available.`, 400, null, true)
    }

    const shouldCommit = await initTransaction(req)
    const savedLocales: string[] = []

    // Hooks can update the document again after a save, so ask instead of using what `update` returned.
    const getUpdatedAt = async () => {
      const locale = savedLocales[savedLocales.length - 1]

      return locale ? ((await document.read({ locale, req })).updatedAt ?? null) : updatedAt
    }

    try {
      for (const [locale, localeChanges] of Object.entries(changes)) {
        if (!localeChanges.length) {
          continue
        }

        const doc = await document.read({ locale, req })

        // Our own saves change it too, so it only says something before the first one.
        if (!savedLocales.length && (doc.updatedAt ?? null) !== updatedAt) {
          throw new APIError(
            'This document was changed after you opened it. Reload to get the latest version.',
            409,
            null,
            true,
          )
        }

        // Only fields found in the schema can be written, whatever the client sends.
        const fields = new Map(
          collectTranslatableFields({
            data: doc,
            fields: document.config.flattenedFields,
            sharedBlocks: payload.blocks,
          }).fields.map((field) => [field.key, field]),
        )

        const resolvedChanges = localeChanges.map(({ key, value }) => {
          const field = fields.get(key)

          if (!field) {
            throw new APIError(`"${key}" is not a translatable field.`, 400, null, true)
          }

          return { steps: field.steps, value }
        })

        try {
          await document.update({
            data: buildUpdateData(doc, resolvedChanges),
            locale,
            req,
          })

          savedLocales.push(locale)
        } catch (error) {
          if (error instanceof APIError) {
            // Several locales are saved at once, so say which one failed.
            throw new APIError(`[${locale}] ${error.message}`, error.status, error.data, true)
          }

          throw error
        }
      }

      const latestUpdatedAt = await getUpdatedAt()

      if (shouldCommit) {
        await commitTransaction(req)
      }

      return Response.json({ updatedAt: latestUpdatedAt })
    } catch (error) {
      if (shouldCommit) {
        await killTransaction(req)
      } else if (savedLocales.length && error instanceof APIError) {
        const saved: PartialSave = { locales: savedLocales, updatedAt: await getUpdatedAt() }

        throw new APIError(error.message, error.status, { ...error.data, saved }, true)
      }

      throw error
    }
  }
