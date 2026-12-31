import type { DocumentViewServerProps } from 'payload'

import { TranslationsClientV3 } from '../components/TranslationsView/ClientV3.js'
import { renderTranslationsView } from '../components/TranslationsView/index.js'

export const TranslationsView = (props: DocumentViewServerProps) =>
  renderTranslationsView(props, TranslationsClientV3)
