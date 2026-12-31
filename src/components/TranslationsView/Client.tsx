'use client'

import type { FormState } from 'payload'

import {
  Button,
  CheckboxInput,
  Form,
  Gutter,
  LeaveWithoutSaving,
  PageLocaleProvider,
  toast,
  useAllFormFields,
  useConfig,
  useDocumentInfo,
} from '@payloadcms/ui'
import { formatAdminURL } from 'payload/shared'
import React, { useCallback, useEffect, useMemo, useState, useTransition } from 'react'

import type { PartialSave, SaveTranslationsBody, TranslatableField } from '../../types.js'

import { isEmptyValue } from '../../lib/isEmptyValue.js'
import { Cell } from './Cell.js'
import classes from './styles.module.css'

export type LocaleColumn = {
  code: string
  label: string
  rtl: boolean
  state: FormState
}

export type TranslationsClientProps = {
  /** Where changes are saved, below the API route. */
  apiPath: `/${string}`
  columns: LocaleColumn[]
  fields: TranslatableField[]
  isDraft: boolean
  readOnly: boolean
  sourceLocale: string
  unsupported: string[]
  updatedAt: null | string
}

/** Payload 3 and 4 get their router from different places, so it is passed in. */
type Props = { refresh: () => void } & TranslationsClientProps

type Values = Record<string, unknown>

const getValues = (state: FormState, fields: TranslatableField[]): Values =>
  Object.fromEntries(fields.map(({ path }) => [path, state[path]?.value]))

const serialize = (value: unknown) => JSON.stringify(value === '' ? null : (value ?? null))

/** Reports a locale's current values to the parent, which saves all locales together. */
const ReportValues: React.FC<{
  code: string
  fields: TranslatableField[]
  onChange: (code: string, values: Values) => void
}> = ({ code, fields, onChange }) => {
  const [state] = useAllFormFields()

  useEffect(() => {
    onChange(code, getValues(state, fields))
  }, [code, fields, onChange, state])

  return null
}

/** Holds what should survive a save. The editor itself restarts from the saved values. */
export const TranslationsClient: React.FC<Props> = (props) => {
  const { columns, sourceLocale, updatedAt } = props

  const [missingOnly, setMissingOnly] = useState(false)
  const [visible, setVisible] = useState<string[]>(() => {
    const firstTarget = columns.find(({ code }) => code !== sourceLocale)
    return firstTarget ? [sourceLocale, firstTarget.code] : [sourceLocale]
  })

  return (
    <Editor
      {...props}
      key={updatedAt}
      missingOnly={missingOnly}
      setMissingOnly={setMissingOnly}
      setVisible={setVisible}
      visible={visible}
    />
  )
}

type EditorProps = {
  missingOnly: boolean
  setMissingOnly: React.Dispatch<React.SetStateAction<boolean>>
  setVisible: React.Dispatch<React.SetStateAction<string[]>>
  visible: string[]
} & Props

const Editor: React.FC<EditorProps> = ({
  apiPath,
  columns,
  fields,
  isDraft,
  missingOnly,
  readOnly,
  refresh,
  setMissingOnly,
  setVisible,
  sourceLocale,
  unsupported,
  updatedAt,
  visible,
}) => {
  const { config } = useConfig()
  const { incrementVersionCount } = useDocumentInfo()

  // What the server has, as far as this editor knows.
  const [saved, setSaved] = useState<{ updatedAt: null | string; values: Record<string, Values> }>(
    () => ({
      updatedAt,
      values: Object.fromEntries(
        columns.map(({ code, state }) => [code, getValues(state, fields)]),
      ),
    }),
  )
  const initialValues = saved.values

  const [values, setValues] = useState(initialValues)
  const [isSaving, setIsSaving] = useState(false)
  const [isRefreshing, startRefresh] = useTransition()
  const isBusy = isSaving || isRefreshing
  const [uncountedVersions, setUncountedVersions] = useState(0)

  // Payload's counter only goes up by one per render, however often it is called.
  useEffect(() => {
    if (uncountedVersions > 0) {
      incrementVersionCount()
      setUncountedVersions(uncountedVersions - 1)
    }
    // Running again when incrementVersionCount changes would count a version twice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uncountedVersions])
  // Hidden locales stay mounted once opened, so hiding a column never drops unsaved edits.
  const [opened, setOpened] = useState(visible)

  const handleChange = useCallback((code: string, next: Values) => {
    setValues((previous) => ({ ...previous, [code]: next }))
  }, [])

  const toggleLocale = (code: string) => {
    if (code === sourceLocale) {
      return
    }

    setVisible((previous) =>
      previous.includes(code) ? previous.filter((item) => item !== code) : [...previous, code],
    )
    setOpened((previous) => (previous.includes(code) ? previous : [...previous, code]))
  }

  const changes = useMemo(() => {
    const result: SaveTranslationsBody['changes'] = {}

    for (const { code } of columns) {
      const changed = fields.filter(
        ({ path }) => serialize(values[code][path]) !== serialize(initialValues[code][path]),
      )

      if (changed.length) {
        result[code] = changed.map(({ key, path }) => ({ key, value: values[code][path] ?? null }))
      }
    }

    return result
  }, [columns, fields, initialValues, values])

  const dirtyLocales = Object.keys(changes)

  const isMissing = (source: Record<string, Values>, code: string, path: string) =>
    code !== sourceLocale &&
    !isEmptyValue(source[sourceLocale][path]) &&
    isEmptyValue(source[code][path])

  // Filters on saved values, so a row doesn't disappear while someone is typing in it.
  const shownFields = new Set(
    fields
      .filter(
        ({ path }) => !missingOnly || visible.some((code) => isMissing(initialValues, code, path)),
      )
      .map(({ key }) => key),
  )

  const sourceFields = fields.filter(({ path }) => !isEmptyValue(values[sourceLocale][path]))

  const save = async () => {
    setIsSaving(true)

    try {
      const body: SaveTranslationsBody = { changes, updatedAt: saved.updatedAt }
      const response = await fetch(
        formatAdminURL({
          apiRoute: config.routes.api,
          path: apiPath,
          serverURL: config.serverURL,
        }),
        {
          body: JSON.stringify(body),
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          method: 'PATCH',
        },
      )

      if (!response.ok) {
        const result = (await response.json().catch(() => null)) as {
          errors?: { data?: { saved?: PartialSave }; message: string }[]
        } | null
        const partial = result?.errors?.[0]?.data?.saved

        // Without this, the next save would be refused because of our own half-finished one.
        if (partial) {
          setSaved({
            updatedAt: partial.updatedAt,
            values: {
              ...saved.values,
              ...Object.fromEntries(partial.locales.map((code) => [code, values[code]])),
            },
          })
          setUncountedVersions(partial.locales.length)
        }

        throw new Error(result?.errors?.map(({ message }) => message).join('\n'))
      }

      // Without timestamps nothing tells the editor to restart, so it has to know what was saved.
      const result = (await response.json()) as { updatedAt: null | string }
      setSaved({ updatedAt: result.updatedAt, values })

      toast.success(isDraft ? 'Translations saved as draft.' : 'Translations saved.')

      // Each locale is saved as its own version.
      setUncountedVersions(dirtyLocales.length)

      startRefresh(refresh)
    } catch (error) {
      toast.error((error instanceof Error && error.message) || 'Translations could not be saved.')
    } finally {
      setIsSaving(false)
    }
  }

  if (!fields.length) {
    return (
      <Gutter className={classes.view}>
        <p>This document has no text to translate yet.</p>
      </Gutter>
    )
  }

  return (
    <Gutter className={classes.view}>
      <div className={classes.toolbar}>
        {/* Not Payload's PillSelector, which the keyboard can't reach in Payload 4. */}
        <div aria-label="Languages" className={classes.locales} role="group">
          {columns
            .filter(({ code }) => code !== sourceLocale)
            .map(({ code, label }) => (
              <button
                aria-pressed={visible.includes(code)}
                className={classes.locale}
                key={code}
                onClick={() => toggleLocale(code)}
                type="button"
              >
                <span aria-hidden="true">{visible.includes(code) ? '×' : '+'}</span>
                {label}
              </button>
            ))}
        </div>
        <CheckboxInput
          checked={missingOnly}
          id="translations-missing-only"
          label="Missing only"
          // Payload shows it as the tooltip. If it equals `id`, screen readers read it instead of the label.
          name="Missing only"
          onToggle={() => setMissingOnly((previous) => !previous)}
        />
        <Button
          buttonStyle="primary"
          className={classes.save}
          disabled={readOnly || isBusy || !dirtyLocales.length}
          margin={false}
          onClick={() => void save()}
          size="medium"
        >
          {isSaving ? 'Saving…' : isDraft ? 'Save draft' : 'Save'}
        </Button>
      </div>

      {unsupported.length > 0 && (
        <p className={classes.note}>Edit these in the main tab: {unsupported.join(', ')}.</p>
      )}

      {missingOnly && shownFields.size === 0 && (
        <p className={classes.note}>Nothing is missing in the languages shown.</p>
      )}

      <div
        className={classes.grid}
        // The editor restarts with the saved values, which would drop anything typed meanwhile.
        inert={isBusy}
        style={{ gridTemplateRows: `repeat(${fields.length + 1}, auto)` }}
      >
        {columns
          .filter(({ code }) => opened.includes(code))
          .map(({ code, label, rtl, state }) => {
            const translated = sourceFields.filter(
              ({ path }) => !isEmptyValue(values[code][path]),
            ).length

            return (
              // Rich text reads the locale from context for its label, direction and links.
              <PageLocaleProvider key={code} locale={code}>
                <Form
                  className={[classes.column, !visible.includes(code) && classes.hidden]
                    .filter(Boolean)
                    .join(' ')}
                  disableSuccessStatus
                  el="div"
                  initialState={state}
                >
                  <ReportValues code={code} fields={fields} onChange={handleChange} />
                  {dirtyLocales[0] === code && <LeaveWithoutSaving />}
                  <div className={classes.header}>
                    <h3>{label}</h3>
                    <span>
                      {code === sourceLocale
                        ? 'Source'
                        : sourceFields.length > 0 &&
                          `${translated} of ${sourceFields.length} translated`}
                    </span>
                  </div>
                  {fields.map((field, index) => (
                    <div
                      // The same field label appears once per language.
                      aria-label={label}
                      className={shownFields.has(field.key) ? classes.cell : classes.hidden}
                      data-locale={code}
                      data-path={field.path}
                      key={field.key}
                      role="group"
                      style={{ gridRow: index + 2 }}
                    >
                      <Cell
                        field={field}
                        isMissing={isMissing(values, code, field.path)}
                        locale={code}
                        readOnly={readOnly || field.readOnly}
                        rtl={rtl}
                      />
                    </div>
                  ))}
                </Form>
              </PageLocaleProvider>
            )
          })}
      </div>
    </Gutter>
  )
}
