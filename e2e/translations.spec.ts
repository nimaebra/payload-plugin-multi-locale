import type { APIRequestContext, Page } from '@playwright/test'

import { expect, test } from '@playwright/test'

const create = async (request: APIRequestContext, slug: string, data: unknown) => {
  const response = await request.post(`/api/${slug}?locale=en`, { data })
  expect(response.ok()).toBe(true)

  return (await response.json()).doc as { id: number | string }
}

const read = async (request: APIRequestContext, slug: string, id: number | string) =>
  (await request.get(`/api/${slug}/${id}?locale=all&draft=true`)).json()

const cell = (page: Page, locale: string, path: string) =>
  page.locator(`[role=group][data-locale="${locale}"][data-path="${path}"]`)

const input = (page: Page, locale: string, path: string) =>
  cell(page, locale, path).locator('input, textarea, [contenteditable=true]').first()

const saveButton = (page: Page) => page.getByRole('button', { name: /^Save( draft)?$/ })

const openPage = async (page: Page, request: APIRequestContext) => {
  const { id } = await create(request, 'pages', {
    _status: 'published',
    summary: 'A small bakery.',
    title: 'Welcome',
  })
  await page.goto(`/admin/collections/pages/${id}/translations`)
  await expect(input(page, 'en', 'title')).toHaveValue('Welcome')

  return id
}

test('saves several languages at once', async ({ page, request }) => {
  const id = await openPage(page, request)

  await expect(saveButton(page)).toBeDisabled()
  await input(page, 'de', 'title').fill('Willkommen')
  await page.getByRole('button', { name: 'French', exact: true }).click()
  await input(page, 'fr', 'title').fill('Bienvenue')
  await input(page, 'fr', 'content').click()
  await page.keyboard.type('Du pain frais')
  await saveButton(page).click()

  await expect(page.getByText('Translations saved as draft.')).toBeVisible()
  await expect(saveButton(page)).toBeDisabled()

  const saved = await read(request, 'pages', id)
  expect(saved.title).toMatchObject({ de: 'Willkommen', en: 'Welcome', fr: 'Bienvenue' })
  expect(JSON.stringify(saved.content.fr)).toContain('Du pain frais')
})

test('counts what is missing and can show only that', async ({ page, request }) => {
  await openPage(page, request)

  await expect(page.getByText('0 of 2 translated')).toBeVisible()
  await input(page, 'de', 'title').fill('Willkommen')
  await expect(page.getByText('1 of 2 translated')).toBeVisible()
  await saveButton(page).click()
  await expect(page.getByText('Translations saved as draft.')).toBeVisible()

  await page.getByLabel('Missing only').check()
  await expect(cell(page, 'de', 'title')).toBeHidden()
  await expect(cell(page, 'de', 'summary')).toBeVisible()
})

test('keeps unsaved text when a language is hidden and shown again', async ({ page, request }) => {
  await openPage(page, request)
  const german = page.getByRole('button', { name: 'German', exact: true })

  await input(page, 'de', 'title').fill('Willkommen')
  await german.click()
  await expect(cell(page, 'de', 'title')).toBeHidden()
  await german.click()
  await expect(input(page, 'de', 'title')).toHaveValue('Willkommen')
})

test('shows languages with the keyboard', async ({ page, request }) => {
  await openPage(page, request)
  const french = page.getByRole('button', { name: 'French', exact: true })

  await expect(french).toHaveAttribute('aria-pressed', 'false')
  await french.focus()
  await page.keyboard.press('Enter')
  await expect(french).toHaveAttribute('aria-pressed', 'true')
  await expect(cell(page, 'fr', 'title')).toBeVisible()
})

test('cannot be edited while a save is running', async ({ page, request }) => {
  await openPage(page, request)
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))

  await page.route('**/translations', async (route) => {
    if (route.request().method() === 'PATCH') {
      await held
    }
    await route.continue()
  })

  await input(page, 'de', 'title').fill('Willkommen')
  await saveButton(page).click()
  await expect(page.locator('[inert]').filter({ has: cell(page, 'de', 'title') })).toHaveCount(1)
  release()

  await expect(page.getByText('Translations saved as draft.')).toBeVisible()
  await input(page, 'de', 'title').fill('Herzlich willkommen')
  await expect(saveButton(page)).toBeEnabled()
})

test('keeps the text when someone else saved first', async ({ page, request }) => {
  const id = await openPage(page, request)

  await input(page, 'de', 'title').fill('Willkommen')
  await request.patch(`/api/pages/${id}?locale=en`, { data: { title: 'Newer' } })
  await saveButton(page).click()

  await expect(page.getByText('This document was changed after you opened it.')).toBeVisible()
  await expect(input(page, 'de', 'title')).toHaveValue('Willkommen')
  expect((await read(request, 'pages', id)).title.en).toBe('Newer')
})

test('knows what was saved in a collection without timestamps', async ({ page, request }) => {
  const { id } = await create(request, 'glossary', { term: 'Dough' })
  await page.goto(`/admin/collections/glossary/${id}/translations`)

  for (const term of ['Teig', 'Brotteig']) {
    await input(page, 'de', 'term').fill(term)
    await saveButton(page).click()
    await expect(saveButton(page)).toBeDisabled()
    await expect.poll(async () => (await read(request, 'glossary', id)).term.de).toBe(term)
    await expect(input(page, 'de', 'term')).toHaveValue(term)
  }
})

test('saves a global that was never saved before', async ({ page, request }) => {
  await page.goto('/admin/globals/announcement/translations')
  await input(page, 'en', 'message').fill('Closed today')
  await input(page, 'de', 'message').fill('Heute geschlossen')
  await saveButton(page).click()
  await expect(page.getByText('Translations saved as draft.')).toBeVisible()

  const saved = await (await request.get('/api/globals/announcement?locale=all&draft=true')).json()
  expect(saved.message).toMatchObject({ de: 'Heute geschlossen', en: 'Closed today' })
})

test('shows right-to-left languages from right to left', async ({ page, request }) => {
  await openPage(page, request)
  await page.getByRole('button', { name: 'Persian', exact: true }).click()

  await expect(input(page, 'fa', 'title')).toHaveAttribute('data-rtl', 'true')
})

test('fits a phone, where the columns scroll sideways', async ({ page, request }) => {
  await page.setViewportSize({ height: 800, width: 375 })
  await openPage(page, request)

  await input(page, 'de', 'title').scrollIntoViewIfNeeded()
  await input(page, 'de', 'title').fill('Willkommen')
  await expect(saveButton(page)).toBeInViewport()

  const pageOverflows = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  )
  expect(pageOverflows).toBe(false)
})
