// Localize familiar defaults without changing custom schema labels or API names.
export function collectionLabel(type, t) {
  if (type.name === 'pages' && type.label === 'Pages') return t('app.nav.pages')
  if (type.allow_submissions && type.label === 'Kontaktformular') return t('app.nav.contactRequests')
  return type.label
}

// Never guess the singular of a custom label, especially in translated workspaces.
export function newEntryLabel(type, t) {
  if (type.singular_label?.trim()) return t('dashboard.newNamed', { name: type.singular_label.trim() })
  if (type.label === 'Pages') return t('dashboard.newPage')
  if (type.label === 'Events') return t('dashboard.newEvent')
  if (type.label === 'Inquiries') return t('dashboard.newInquiry')
  return t('app.search.newEntry', { type: collectionLabel(type, t) })
}
