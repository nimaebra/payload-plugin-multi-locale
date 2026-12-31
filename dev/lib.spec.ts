import type { FlattenedField } from 'payload'

import { describe, expect, test } from 'vitest'

import { buildUpdateData } from '../src/lib/buildUpdateData.js'
import { collectTranslatableFields } from '../src/lib/collectTranslatableFields.js'
import { hasLocalizedField } from '../src/lib/hasLocalizedField.js'
import { isEmptyValue } from '../src/lib/isEmptyValue.js'

const lexical = (...children: unknown[]) => ({ root: { type: 'root', children } })

describe('isEmptyValue', () => {
  test.each([
    [undefined, true],
    [null, true],
    ['  ', true],
    ['Hallo', false],
    [lexical(), true],
    [lexical({ type: 'paragraph', children: [] }), true],
    [lexical({ type: 'paragraph', children: [{ type: 'text', text: 'Hallo' }] }), false],
    [lexical({ type: 'upload', value: 1 }), false],
  ])('%j -> %s', (value, expected) => {
    expect(isEmptyValue(value)).toBe(expected)
  })
})

describe('hasLocalizedField', () => {
  const text = { name: 'a', type: 'text' } as const

  test('looks inside tabs, rows and blocks', () => {
    const localized = { ...text, localized: true }

    expect(hasLocalizedField([text])).toBe(false)
    expect(hasLocalizedField([{ type: 'row', fields: [localized] }])).toBe(true)
    expect(hasLocalizedField([{ type: 'tabs', tabs: [{ fields: [localized], label: 'x' }] }])).toBe(
      true,
    )
    expect(
      hasLocalizedField([
        { name: 'b', type: 'blocks', blocks: [{ slug: 'c', fields: [localized] }] },
      ]),
    ).toBe(true)
  })

  test('finds shared blocks the way Payload 3 and 4 reference them', () => {
    const shared = [{ slug: 'cta', fields: [{ ...text, localized: true }] }]
    const v3 = { name: 'b', type: 'blocks', blockReferences: ['cta'], blocks: [] }
    const v4 = { name: 'b', type: 'blocks', blocks: ['cta'] }

    expect(hasLocalizedField([v3 as never], shared)).toBe(true)
    expect(hasLocalizedField([v4 as never], shared)).toBe(true)
  })

  test('survives shared blocks that contain themselves', () => {
    const block = {
      slug: 'loop',
      fields: [
        { name: 'b', type: 'blocks' as const, blockReferences: ['loop' as never], blocks: [] },
      ],
    }

    expect(hasLocalizedField(block.fields, [block])).toBe(false)
  })
})

describe('collectTranslatableFields', () => {
  const fields = [
    { name: 'title', type: 'text', localized: true },
    { name: 'secret', type: 'text', localized: true },
    { name: 'locked', type: 'text', localized: true },
    { name: 'price', type: 'number', localized: true },
    {
      name: 'items',
      type: 'array',
      flattenedFields: [{ name: 'label', type: 'text', localized: true }],
    },
    { name: 'perLocale', type: 'array', flattenedFields: [], localized: true },
  ] as unknown as FlattenedField[]

  test('applies permissions and reports what it cannot edit', () => {
    const result = collectTranslatableFields({
      data: { items: [{ id: 'x' }, { id: 'y' }] },
      fields,
      permissions: {
        items: true,
        locked: { read: true } as never,
        perLocale: true,
        price: true,
        title: true,
      },
    })

    expect(result.fields.map(({ key, path, readOnly }) => [key, path, readOnly])).toEqual([
      ['title', 'title', false],
      ['locked', 'locked', true],
      ['items#x.label', 'items.0.label', false],
      ['items#y.label', 'items.1.label', false],
    ])
    expect(result.unsupported).toEqual(['Price', 'Per Locale'])
  })
})

test('buildUpdateData sends every row, but only the changed values', () => {
  const doc = {
    layout: [
      { id: 'a', blockType: 'cta', links: [{ id: '1', href: '/x' }, { id: '2' }], url: '/y' },
      { id: 'b', blockType: 'quote' },
    ],
  }

  expect(
    buildUpdateData(doc, [
      {
        steps: [{ name: 'layout', rowId: 'a' }, { name: 'links', rowId: '2' }, { name: 'label' }],
        value: 'Los',
      },
      { steps: [{ name: 'seo' }, { name: 'metaTitle' }], value: 'Titel' },
    ]),
  ).toEqual({
    layout: [
      { id: 'a', blockType: 'cta', links: [{ id: '1' }, { id: '2', label: 'Los' }] },
      { id: 'b', blockType: 'quote' },
    ],
    seo: { metaTitle: 'Titel' },
  })
})
