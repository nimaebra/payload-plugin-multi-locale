type LexicalNode = {
  children?: LexicalNode[]
  text?: string
  type?: string
}

const textContainers = new Set([
  'heading',
  'linebreak',
  'list',
  'listitem',
  'paragraph',
  'quote',
  'root',
])

const nodeHasContent = (node: LexicalNode): boolean => {
  if (typeof node.text === 'string') {
    return node.text.trim() !== ''
  }

  if (node.children?.some(nodeHasContent)) {
    return true
  }

  // Uploads, blocks, horizontal rules and similar nodes are content even without text.
  return Boolean(node.type && !textContainers.has(node.type) && !node.children)
}

/** Whether a text, textarea or Lexical rich text value has nothing in it to read. */
export const isEmptyValue = (value: unknown): boolean => {
  if (value === null || value === undefined) {
    return true
  }

  if (typeof value === 'string') {
    return value.trim() === ''
  }

  if (typeof value === 'object' && 'root' in value) {
    return !nodeHasContent(value.root as LexicalNode)
  }

  return false
}
