import type {
  CollectionSlug,
  GlobalSlug,
  PayloadRequest,
  SanitizedCollectionConfig,
  SanitizedGlobalConfig,
} from 'payload'

import { hasDraftsEnabled } from 'payload/shared'

export type DocumentTarget =
  { collection: CollectionSlug; id: number | string } | { global: GlobalSlug }

type Doc = { updatedAt?: string } & Record<string, unknown>

type DocumentAccess = {
  config: SanitizedCollectionConfig | SanitizedGlobalConfig
  draft: boolean
  read: (args: { locale: string; req: PayloadRequest; trash?: boolean }) => Promise<Doc>
  update: (args: { data: Doc; locale: string; req: PayloadRequest }) => Promise<Doc>
}

/** Reads and writes one locale of a collection document or a global, as the current user. */
export const getDocumentAccess = (
  { payload }: PayloadRequest,
  target: DocumentTarget,
): DocumentAccess => {
  if ('global' in target) {
    const slug = target.global
    const config = payload.globals.config.find((global) => global.slug === slug)!
    const draft = hasDraftsEnabled(config)
    const shared = { slug, depth: 0, draft, fallbackLocale: false, overrideAccess: false } as const

    return {
      config,
      draft,
      read: async ({ locale, req }) =>
        (await payload.findGlobal({ ...shared, locale: locale as never, req })) as unknown as Doc,
      update: async ({ data, locale, req }) =>
        (await payload.updateGlobal({
          ...shared,
          data: data as never,
          locale: locale as never,
          overrideLock: false,
          req,
        })) as unknown as Doc,
    }
  }

  const { id, collection } = target
  const { config } = payload.collections[collection]
  const draft = hasDraftsEnabled(config)
  const shared = {
    id,
    collection,
    depth: 0,
    draft,
    fallbackLocale: false,
    overrideAccess: false,
  } as const

  return {
    config,
    draft,
    read: async ({ locale, req, trash }) =>
      (await payload.findByID({
        ...shared,
        locale: locale as never,
        req,
        trash,
      })) as unknown as Doc,
    update: async ({ data, locale, req }) =>
      (await payload.update({
        ...shared,
        data: data as never,
        locale: locale as never,
        overrideLock: false,
        req,
      })) as unknown as Doc,
  }
}
