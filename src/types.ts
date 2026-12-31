import type { CollectionSlug, GlobalSlug } from 'payload'

export type MultiLocalePluginConfig = {
  /**
   * Collections that get the Translations tab.
   * Defaults to every collection that has at least one localized field.
   */
  collections?: CollectionSlug[]
  /** Turns the plugin off without removing it from the config. */
  disabled?: boolean
  /**
   * Globals that get the Translations tab.
   * Defaults to every global that has at least one localized field.
   */
  globals?: GlobalSlug[]
}

export type TranslatableFieldType = 'richText' | 'text' | 'textarea'

/** One step into a document. `rowId` is set when the step enters an array or blocks row. */
export type FieldStep = {
  name: string
  rowId?: string
}

export type TranslatableField = {
  /** Identifies the field by row ID, so it stays correct when rows are reordered. */
  key: string
  label: string
  /** Form state path, which uses row indexes. */
  path: string
  readOnly: boolean
  steps: FieldStep[]
  type: TranslatableFieldType
}

export type TranslationChange = {
  key: string
  value: unknown
}

/**
 * Sent with an error when the database has no transactions, so the locales before the failing one
 * are already saved.
 */
export type PartialSave = {
  locales: string[]
  updatedAt: null | string
}

export type SaveTranslationsBody = {
  changes: Record<string, TranslationChange[]>
  /**
   * `updatedAt` of the document the editor loaded, or `null` for a global that was never saved.
   * The save is refused if it has changed since.
   */
  updatedAt: null | string
}
