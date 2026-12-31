/**
 * Lists the blocks of a blocks field, as configs or as slugs of shared blocks.
 * Payload 3 keeps the slugs in `blockReferences`. Payload 4 mixes them into `blocks`.
 */
export const getFieldBlocks = <TBlock>(field: {
  blocks: (string | TBlock)[]
}): (string | TBlock)[] => [
  ...((field as { blockReferences?: (string | TBlock)[] }).blockReferences ?? []),
  ...field.blocks,
]
