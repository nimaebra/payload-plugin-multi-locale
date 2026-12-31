'use client'

import { useRouter } from 'next/navigation.js'
import React from 'react'

import { TranslationsClient, type TranslationsClientProps } from './Client.js'

export const TranslationsClientV3: React.FC<TranslationsClientProps> = (props) => {
  const router = useRouter()

  return <TranslationsClient {...props} refresh={() => router.refresh()} />
}
