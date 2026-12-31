import type {
  FlattenedBlock,
  FlattenedField,
  SanitizedFieldPermissions,
  SanitizedFieldsPermissions,
} from 'payload'

import type { FieldStep, TranslatableField, TranslatableFieldType } from '../types.js'

import { getFieldBlocks } from './getFieldBlocks.js'

type Data = Record<string, unknown>
type Row = { blockType?: string; id?: string } & Data

type Args = {
  data: Data
  fields: FlattenedField[]
  /** The admin language, used to pick field labels. */
  language?: string
  /** Omit to skip permission checks, for example when Payload enforces them on save. */
  permissions?: SanitizedFieldsPermissions
  /** Blocks defined once in the root config and referenced by slug. */
  sharedBlocks?: Record<string, FlattenedBlock>
}

type Result = {
  fields: TranslatableField[]
  /** Localized fields this view can't edit yet. */
  unsupported: string[]
}

type Context = {
  labels: string[]
  localized: boolean
  path: string
  permissions: SanitizedFieldsPermissions | undefined
  steps: FieldStep[]
}

const supportedTypes = new Set<string>(['richText', 'text', 'textarea'])

const humanize = (name: string) =>
  name.replace(/([a-z\d])([A-Z])/g, '$1 $2').replace(/^./, (char) => char.toUpperCase())

const resolveLabel = (label: unknown, name: string, language: string): string => {
  if (typeof label === 'string' && label) {
    return label
  }

  if (label && typeof label === 'object') {
    const labels = label as Record<string, string>
    return labels[language] ?? labels.en ?? Object.values(labels)[0] ?? humanize(name)
  }

  return humanize(name)
}

const toKey = (steps: FieldStep[]) =>
  steps.map(({ name, rowId }) => (rowId ? `${name}#${rowId}` : name)).join('.')

/** Lists the localized fields of a document, following groups, tabs, arrays and blocks. */
export const collectTranslatableFields = ({
  data,
  fields,
  language = 'en',
  permissions,
  sharedBlocks = {},
}: Args): Result => {
  const result: TranslatableField[] = []
  const unsupported = new Set<string>()

  const visit = (currentFields: FlattenedField[], currentData: Data, context: Context) => {
    for (const field of currentFields) {
      const admin = field.admin as { disabled?: boolean; hidden?: boolean; readOnly?: boolean }

      if (
        ('hidden' in field && field.hidden) ||
        ('virtual' in field && field.virtual) ||
        admin?.hidden ||
        admin?.disabled
      ) {
        continue
      }

      const { name } = field
      const permission: SanitizedFieldPermissions | undefined =
        context.permissions === undefined || context.permissions === true
          ? true
          : context.permissions[name]

      if (!permission || (permission !== true && !permission.read)) {
        continue
      }

      const localized = context.localized || Boolean('localized' in field && field.localized)
      const labels = [
        ...context.labels,
        resolveLabel('label' in field ? field.label : undefined, name, language),
      ]
      const path = context.path ? `${context.path}.${name}` : name
      const value = currentData?.[name]
      const childPermissions = permission === true ? true : permission.fields

      if (field.type === 'array' || field.type === 'blocks') {
        if (localized) {
          // Each locale has its own rows here, so there is nothing to line up side by side.
          unsupported.add(labels.join(' › '))
          continue
        }

        const rows = Array.isArray(value) ? (value as Row[]) : []

        rows.forEach((row, index) => {
          if (!row?.id) {
            return
          }

          let rowFields: FlattenedField[] | undefined
          let rowPermissions: SanitizedFieldsPermissions | undefined = childPermissions
          let rowLabel = String(index + 1)

          if (field.type === 'array') {
            rowFields = field.flattenedFields
          } else {
            const slug = row.blockType ?? ''
            const block =
              sharedBlocks[slug] ??
              getFieldBlocks<FlattenedBlock>(field).find(
                (candidate): candidate is FlattenedBlock =>
                  typeof candidate !== 'string' && candidate.slug === slug,
              )

            rowFields = block?.flattenedFields
            rowLabel = `${index + 1} (${resolveLabel(block?.labels?.singular, slug, language)})`

            if (permission !== true) {
              const blockPermission = permission.blocks === true ? true : permission.blocks?.[slug]
              rowPermissions = blockPermission === true ? true : (blockPermission?.fields ?? {})
            }
          }

          if (rowFields) {
            visit(rowFields, row, {
              labels: [...labels.slice(0, -1), `${labels[labels.length - 1]} ${rowLabel}`],
              localized,
              path: `${path}.${index}`,
              permissions: rowPermissions,
              steps: [...context.steps, { name, rowId: row.id }],
            })
          }
        })

        continue
      }

      if (field.type === 'group' || field.type === 'tab') {
        visit(field.flattenedFields, (value ?? {}) as Data, {
          labels,
          localized,
          path,
          permissions: childPermissions ?? {},
          steps: [...context.steps, { name }],
        })
        continue
      }

      if (!localized) {
        continue
      }

      if (!supportedTypes.has(field.type) || ('hasMany' in field && field.hasMany)) {
        unsupported.add(labels.join(' › '))
        continue
      }

      const steps = [...context.steps, { name }]

      result.push({
        type: field.type as TranslatableFieldType,
        key: toKey(steps),
        label: labels.join(' › '),
        path,
        readOnly: Boolean(admin?.readOnly) || (permission !== true && !permission.update),
        steps,
      })
    }
  }

  visit(fields, data, { labels: [], localized: false, path: '', permissions, steps: [] })

  return { fields: result, unsupported: [...unsupported] }
}
