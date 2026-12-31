import type { FieldStep } from '../types.js'

type Data = Record<string, unknown>
type Row = { blockType?: string; id?: string } & Data

/**
 * Turns field changes into `data` for `payload.update`.
 *
 * Rows are sent as bare IDs plus the changed values. Payload matches rows by ID and keeps the
 * stored value of every field that is left out, so nothing else in the row is touched.
 */
export const buildUpdateData = (
  doc: Data,
  changes: { steps: FieldStep[]; value: unknown }[],
): Data => {
  const data: Data = {}

  for (const { steps, value } of changes) {
    let source: Data = doc
    let target: Data = data

    steps.forEach(({ name, rowId }, index) => {
      if (index === steps.length - 1) {
        target[name] = value
        return
      }

      if (rowId) {
        const sourceRows = source[name] as Row[]

        target[name] ??= sourceRows.map(({ id, blockType }) => ({
          id,
          ...(blockType ? { blockType } : {}),
        }))

        source = sourceRows.find(({ id }) => id === rowId)!
        target = (target[name] as Row[]).find(({ id }) => id === rowId)!
        return
      }

      target[name] ??= {}
      source = (source[name] ?? {}) as Data
      target = target[name] as Data
    })
  }

  return data
}
