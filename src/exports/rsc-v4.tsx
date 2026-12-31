import type { DocumentViewServerProps } from 'payload'

import { TranslationsClientV4 } from '../components/TranslationsView/ClientV4.js'
import { renderTranslationsView } from '../components/TranslationsView/index.js'

export const TranslationsView = (props: DocumentViewServerProps) =>
  renderTranslationsView(props, TranslationsClientV4)
