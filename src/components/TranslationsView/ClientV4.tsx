'use client'

// Payload 3 doesn't export this. Importing it from Next.js would break other frameworks on Payload 4.
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
import { useRouter } from '@payloadcms/ui'
import React from 'react'

import { TranslationsClient, type TranslationsClientProps } from './Client.js'

export const TranslationsClientV4: React.FC<TranslationsClientProps> = (props) => {
  const router = (useRouter as () => { refresh: () => void })()

  return <TranslationsClient {...props} refresh={() => router.refresh()} />
}
