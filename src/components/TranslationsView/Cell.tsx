'use client'

import { TextareaInput, TextInput, useField } from '@payloadcms/ui'
import React from 'react'

import type { TranslatableField } from '../../types.js'

import classes from './styles.module.css'

type Props = {
  field: TranslatableField
  isMissing: boolean
  locale: string
  readOnly: boolean
  rtl: boolean
}

export const Cell: React.FC<Props> = ({ field, isMissing, locale, readOnly, rtl }) => {
  const { customComponents, setValue, value } = useField<unknown>({ path: field.path })

  const shared = {
    label: field.label,
    // Input IDs come from the path, and the same field appears once per locale.
    path: `${locale}__${field.path}`,
    readOnly,
    rtl,
    value: typeof value === 'string' ? value : '',
  }

  return (
    <>
      {isMissing && <span className={classes.missing}>Missing</span>}
      {field.type === 'text' && (
        <TextInput
          {...shared}
          onChange={(event: React.ChangeEvent<HTMLInputElement>) => setValue(event.target.value)}
        />
      )}
      {field.type === 'textarea' && (
        <TextareaInput {...shared} onChange={(event) => setValue(event.target.value)} />
      )}
      {field.type === 'richText' && customComponents?.Field}
    </>
  )
}
