import { computed, ref } from 'vue'
import { api, getActiveWorkspace } from '../api/index.js'
import { componentIcon } from '../components/site/builder/kindIcons.js'
import { messages, useI18n } from '../i18n/index.js'
import { useAuthStore } from '../stores/auth.js'
import { useSiteStore } from '../stores/site.js'
import { templateList, templateName } from './templates.js'

/**
 * Where each setting lives: [label key, hash of its section or field, icon,
 * further words people search for]. Labels are found in every admin language,
 * so "maintenance" also works in a German admin; the words only add synonyms.
 */
const GENERAL = [
  ['site.overview.siteTitle', 'site-title', 'mdi:format-title', 'name website identity identität'],
  ['site.overview.tagline', 'site-tagline', 'mdi:text-short', 'slogan claim subtitle'],
  ['site.overview.logo', 'site-logo-setting', 'mdi:image-outline', 'brand marke'],
  ['site.overview.favicon', 'site-favicon-setting', 'mdi:star-four-points-outline', 'icon browser tab'],
  ['site.overview.homepage', 'homepage', 'mdi:home-outline', 'home frontpage landing'],
  ['site.overview.maintenance', 'maintenance', 'mdi:tools', 'pages offline 503 wartungsseite'],
  ['site.overview.domains', 'domains', 'mdi:web', 'url address adresse host'],
]
const SEO = [
  ['site.overview.titleTemplate', 'site-title-template', 'mdi:format-title', 'seo meta title'],
  ['site.overview.shareImage', 'site-share-image-setting', 'mdi:image-outline', 'seo og open graph social media vorschau preview'],
  ['site.overview.metaDescription', 'site-description', 'mdi:text', 'seo meta description beschreibung'],
  ['site.overview.noindex', 'site-noindex', 'mdi:eye-off-outline', 'seo noindex robots google'],
]
/** Hashes are the groups of SiteDesignPanel (see its openGroup()) and the custom CSS below it. */
const DESIGN = [
  ['site.theme.presets', 'design-presets', 'mdi:view-dashboard-outline', 'design vorlage preset'],
  ['site.theme.colors', 'design-colors', 'mdi:palette-outline', 'palette dark mode dunkel'],
  ['site.theme.typography', 'design-typography', 'mdi:format-font', 'font schriftart schriftgröße text'],
  ['site.theme.links', 'design-links', 'mdi:link-variant', ''],
  ['site.theme.buttons', 'design-buttons', 'mdi:gesture-tap-button', 'schaltflächen'],
  ['site.theme.fields', 'design-fields', 'mdi:form-textbox', 'form input formular'],
  ['site.theme.headings', 'design-headings', 'mdi:format-header-pound', 'h1 h2 h3 font'],
  ['site.theme.layout', 'design-layout', 'mdi:view-quilt-outline', 'container width breite padding'],
  ['site.theme.spacingScale', 'design-spacing', 'mdi:arrow-expand-horizontal', 'gap padding margin'],
  ['site.theme.corners', 'design-corners', 'mdi:rounded-corner', 'border radius rund'],
  ['site.theme.shadows', 'design-shadows', 'mdi:box-shadow', ''],
  ['site.theme.motion', 'design-motion', 'mdi:animation-outline', 'animation transition'],
  ['site.theme.customCss', 'design-css', 'mdi:language-css3', 'code stylesheet'],
]
const PROFILE = [
  ['profile.picture.title', 'profile-picture', 'mdi:account-circle-outline', 'avatar'],
  ['profile.displayName', 'profile-display-name', 'mdi:account-outline', ''],
  ['profile.email', 'profile-email', 'mdi:email-outline', 'mail'],
  ['profile.colorMode', 'profile-color-mode', 'mdi:theme-light-dark', 'dark light mode dunkel hell'],
  ['profile.theme', 'profile-theme', 'mdi:palette-outline', 'color farbe'],
  ['profile.language', 'profile-language', 'mdi:translate', ''],
  ['profile.password.title', 'profile-password', 'mdi:lock-outline', ''],
]
/** The site-wide parts edited in the builder, as in its page switcher. */
const REGIONS = [
  ['header', 'mdi:page-layout-header', 'kopfzeile'],
  ['footer', 'mdi:page-layout-footer', 'fußzeile'],
  ['not_found', 'mdi:file-question-outline', 'error fehler'],
  ['maintenance', 'mdi:tools', 'offline wartungsmodus mode pages'],
  ['modal', 'mdi:dock-window', 'dialog popup'],
  ['search_results', 'mdi:text-search', ''],
]

const inEveryLanguage = (key) => Object.values(messages).map((texts) => texts[key] ?? '').join(' ')

/** What the command palette finds besides pages and entries: single settings, and the parts the website is built from. */
export function useSiteSearch() {
  const auth = useAuthStore()
  const site = useSiteStore()
  const { t } = useI18n()
  /** Layouts, menus and components by name, loaded when searching starts. */
  const named = ref({ site: null, components: [] })
  let loaded = ''
  let namedWorkspace = ''

  const setting = (path, hint) => ([key, hash, icon, words]) => ({
    id: `setting:${path}#${hash}`,
    label: t(key),
    hint,
    icon,
    keywords: `${inEveryLanguage(key)} ${words}`,
    to: { path, hash: `#${hash}` },
  })

  const settingItems = computed(() => {
    const items = []
    if (auth.can('site.manage')) {
      items.push(
        ...GENERAL.map(setting('/website/general', t('website.title'))),
        setting('/website/languages', t('website.title'))(['site.overview.languages', 'languages', 'mdi:translate', 'locales sprache übersetzung translation']),
        ...SEO.map(setting('/website/seo', t('website.tab.seo'))),
      )
      if (auth.user?.role === 'admin') {
        items.push({ id: 'setting:mail', label: t('mail.delivery'), hint: t('website.tab.mail'), icon: 'mdi:email-outline', keywords: 'email smtp php', to: '/website/mail' })
      }
      if (named.value.site?.types?.some((type) => type.allow_submissions)) {
        items.push({ id: 'setting:captcha', label: t('site.forms.captcha'), hint: t('website.tab.forms'), icon: 'mdi:shield-check-outline', keywords: 'recaptcha turnstile spam', to: '/website/forms' })
      }
    }
    if (auth.can('site.design') && site.pageBuilderActive) {
      items.push(...DESIGN.map(setting('/page-builder/design', t('site.builder.designSettings'))))
    }
    if (auth.can('site.manage')) {
      items.push(setting('/media', t('app.nav.media'))(['media.sizes.title', 'image-sizes', 'mdi:image-size-select-large', 'thumbnail vorschaubild']))
    }
    items.push(...PROFILE.map(setting('/profile', t('app.account.profile'))))
    return items
  })

  const siteItems = computed(() => {
    if (!site.pageBuilderActive) return []
    const { site: data, components } = named.value
    const items = []
    if (auth.can('site.layouts')) {
      items.push(...REGIONS.map(([region, icon, words]) => ({
        id: `region:${region}`,
        label: t(`site.region.${region}`),
        hint: t('site.builder.siteWide'),
        icon,
        keywords: `${inEveryLanguage(`site.region.${region}`)} ${words}`,
        to: `/page-builder/builder/region/${region}`,
      })))
      for (const type of (data?.types ?? []).filter((type) => data.layouts?.[type.name])) {
        items.push(...templateList(data.templates, type.name, 'detail').map((template) => ({
          id: `layout:${type.name}:${template.id}`,
          label: templateName(t, template),
          hint: `${t('contentEdit.template')} · ${type.label ?? type.name}`,
          icon: 'mdi:page-layout-header-footer',
          to: { path: `/page-builder/builder/layout/${encodeURIComponent(type.name)}/detail`, query: { template: template.id } },
        })))
      }
      items.push(...components.map((component) => ({
        id: `component:${component.id}`,
        label: component.name,
        hint: t('site.component.group'),
        icon: componentIcon(component),
        to: `/page-builder/builder/component/${encodeURIComponent(component.id)}`,
      })))
    }
    if (auth.can('site.manage')) {
      items.push(...(data?.menus ?? []).map((menu) => ({
        id: `menu:${menu.name}`,
        label: menu.label || menu.name,
        hint: t('site.tab.menus'),
        icon: 'mdi:menu',
        keywords: menu.name,
        to: { path: '/page-builder/menus', query: { menu: menu.name } },
      })))
    }
    return items
  })

  /** Forget what was loaded, so a newly opened search shows the current names. */
  function reset() {
    loaded = ''
  }

  /** Load the names once per opened search. The rest stays searchable if that fails. */
  async function load() {
    const workspace = getActiveWorkspace()
    if (loaded === workspace || !['site.manage', 'site.layouts'].some((action) => auth.can(action))) return
    if (namedWorkspace !== workspace) named.value = { site: null, components: [] }
    loaded = namedWorkspace = workspace
    const [data, components] = await Promise.allSettled([
      api.site.get(),
      auth.can('site.layouts') ? api.site.components() : Promise.resolve({ data: [] }),
    ])
    if (workspace !== getActiveWorkspace()) return
    named.value = { site: data.value?.data ?? null, components: components.value?.data ?? [] }
  }

  return { settingItems, siteItems, load, reset }
}
