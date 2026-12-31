import type { DocumentViewServerProps, FormState } from 'payload'

import { Gutter } from '@payloadcms/ui'
import { buildFormState } from '@payloadcms/ui/utilities/buildFormState'
import { docAccessOperation, docAccessOperationGlobal, isolateObjectProperty } from 'payload'
import React from 'react'

import type { LocaleColumn, TranslationsClientProps } from './Client.js'

import { collectTranslatableFields } from '../../lib/collectTranslatableFields.js'
import { getAvailableLocales } from '../../lib/getAvailableLocales.js'
import { getDocumentAccess } from '../../lib/getDocumentAccess.js'

const resolveLocaleLabel = (label: Record<string, string> | string, code: string, lang: string) =>
  typeof label === 'string' ? label : (label?.[lang] ?? Object.values(label ?? {})[0] ?? code)

export const renderTranslationsView = async (
  { doc, initPageResult }: DocumentViewServerProps,
  TranslationsClient: React.ComponentType<TranslationsClientProps>,
) => {
  const { collectionConfig, docID, globalConfig, req } = initPageResult
  const { payload } = req
  const { localization } = payload.config

  if (!localization || !(globalConfig || (collectionConfig && docID))) {
    return null
  }

  const id = globalConfig ? undefined : (doc?.id ?? docID)
  const document = getDocumentAccess(
    req,
    globalConfig
      ? { global: globalConfig.slug as never }
      : { id: id!, collection: collectionConfig!.slug as never },
  )
  const { slug } = document.config
  const isTrashed = Boolean(doc?.deletedAt)

  const [locales, docPermissions] = await Promise.all([
    getAvailableLocales(req),
    globalConfig
      ? docAccessOperationGlobal({
          data: doc,
          globalConfig,
          req: isolateObjectProperty(req, 'transactionID'),
        })
      : docAccessOperation({
          id: id!,
          collection: { config: collectionConfig } as never,
          data: doc,
          req: isolateObjectProperty(req, 'transactionID'),
        }),
  ])

  if (!locales.length) {
    return (
      <Gutter>
        <p>No locales are available to you.</p>
      </Gutter>
    )
  }

  const readOnly = isTrashed || !docPermissions.update

  const loaded = await Promise.all(
    locales.map(async (locale) => {
      // The Local API writes the locale onto `req`, so every locale needs its own.
      const localeReq = isolateObjectProperty(req, ['fallbackLocale', 'locale', 'transactionID'])

      const data = await document.read({ locale: locale.code, req: localeReq, trash: true })

      const { state } = await buildFormState({
        ...(globalConfig ? { globalSlug: slug } : { id, collectionSlug: slug }),
        data: structuredClone(data),
        docPermissions,
        docPreferences: { fields: {} },
        operation: 'update',
        readOnly,
        renderAllFields: true,
        req: localeReq,
        schemaPath: slug,
        skipValidation: true,
      })

      return { data, locale, state }
    }),
  )

  const source =
    loaded.find(({ locale }) => locale.code === localization.defaultLocale) ?? loaded[0]

  const { fields: allFields, unsupported } = collectTranslatableFields({
    data: source.data,
    fields: document.config.flattenedFields,
    language: req.i18n.language,
    permissions: docPermissions.fields,
    sharedBlocks: payload.blocks,
  })

  // Leave out fields hidden by `admin.condition`.
  const fields = allFields.filter(({ path }) => source.state[path]?.passesCondition !== false)

  const columns: LocaleColumn[] = loaded.map(({ locale, state }) => ({
    code: locale.code,
    label: resolveLocaleLabel(locale.label, locale.code, req.i18n.language),
    rtl: Boolean(locale.rtl),
    state: fields.reduce<FormState>((acc, { path }) => {
      if (state[path]) {
        acc[path] = state[path]
      }
      return acc
    }, {}),
  }))

  return (
    <TranslationsClient
      apiPath={globalConfig ? `/globals/${slug}/translations` : `/${slug}/${id}/translations`}
      columns={columns}
      fields={fields}
      isDraft={document.draft}
      readOnly={readOnly}
      sourceLocale={source.locale.code}
      unsupported={unsupported}
      updatedAt={source.data.updatedAt ?? null}
    />
  )
}
