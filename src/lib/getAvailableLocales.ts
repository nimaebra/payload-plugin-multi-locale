import type { Locale, PayloadRequest } from 'payload'

/** The locales this user may work with, honoring `localization.filterAvailableLocales`. */
export const getAvailableLocales = async (req: PayloadRequest): Promise<Locale[]> => {
  const { localization } = req.payload.config

  if (!localization) {
    return []
  }

  const { filterAvailableLocales, locales } = localization

  return filterAvailableLocales ? await filterAvailableLocales({ locales, req }) : locales
}
