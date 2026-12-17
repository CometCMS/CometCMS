// Localize familiar defaults without changing custom schema labels or API names.
export function collectionLabel(type, t) {
  if (type.name === 'pages' && type.label === 'Pages') return t('app.nav.pages')
  if (type.allow_submissions && type.label === 'Kontaktformular') return t('app.nav.contactRequests')
  return type.label
}
