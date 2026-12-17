import { expect, it } from 'vitest'
import { newEntryLabel } from './collectionLabel.js'
import { messages } from '../i18n/index.js'

const translate = (language) => (key, values = {}) =>
  messages[language][key].replace(/\{(\w+)\}/g, (_, name) => values[name])

it('uses localized quick actions for starter collections', () => {
  expect(newEntryLabel({ label: 'Pages' }, translate('en'))).toBe('New page')
  expect(newEntryLabel({ label: 'Events' }, translate('de'))).toBe('Neue Veranstaltung')
  expect(newEntryLabel({ label: 'Inquiries' }, translate('en'))).toBe('New inquiry')
})

it('prefers the configured singular, and preserves arbitrary plural labels without guessing', () => {
  const type = { label: 'People', singular_label: ' person ' }
  expect(newEntryLabel(type, translate('en'))).toBe('New person')
  expect(newEntryLabel({ label: 'People' }, translate('en'))).toBe('New entry in People')
})
