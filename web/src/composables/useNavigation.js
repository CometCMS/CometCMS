import { computed } from 'vue'
import { useAuthStore } from '../stores/auth.js'
import { useContentTypesStore } from '../stores/contentTypes.js'
import { useSiteStore } from '../stores/site.js'
import { useI18n } from '../i18n/index.js'
import { collectionLabel } from './collectionLabel.js'

const DEFAULT_COLLECTION_ICON = 'mdi:file-document-outline'

export function contentTypeIcon(type) {
  return type?.icon || DEFAULT_COLLECTION_ICON
}

/**
 * True when `path` is `prefix` itself or a page below it, so editing an entry
 * keeps its content type highlighted. `/content/pages` does not match
 * `/content/pages-archive`.
 */
export function pathMatches(path, prefix) {
  return path === prefix || path.startsWith(prefix.endsWith('/') ? prefix : `${prefix}/`)
}

/**
 * A section with sub-pages. Its `match` covers all children, and a section left
 * with a single child (missing permissions) becomes that child's plain link.
 */
function section(item, children) {
  const visible = children.filter(Boolean)
  if (visible.length === 0) return null
  if (visible.length === 1) return { ...visible[0], icon: item.icon }
  return { ...item, to: visible[0].to, match: [...(item.match ?? []), ...visible.flatMap((child) => child.match)], children: visible }
}

/**
 * The admin's information architecture in one place: the sidebar and the
 * command palette both render these groups. Groups run from daily editing
 * (content) to rare setup work (system).
 *
 * Each item: { key, label, icon, to, match: [path prefixes], children? }.
 * Children are { key, label, to, match } and mirror the tabs of their page.
 * Descriptions clarify setup destinations without adding noise to content links.
 */
export function useNavigation() {
  const auth = useAuthStore()
  const typesStore = useContentTypesStore()
  const site = useSiteStore()
  const { t } = useI18n()

  const allTypes = computed(() =>
    typesStore.list.length > 0 ? typesStore.list : (auth.user?.accessible_content_types ?? []),
  )

  const contentTypes = computed(() =>
    allTypes.value.filter((type) => auth.can('content.read', `content:${type.name}:*`)),
  )

  const showPageBuilder = computed(() => (auth.can('site.manage') || auth.can('site.design') || auth.can('site.layouts')) && site.pageBuilderActive)

  const groups = computed(() => {
    const result = [
      {
        key: 'main',
        items: [
          { key: 'dashboard', label: t('app.nav.dashboard'), icon: 'mdi:view-dashboard-outline', to: '/dashboard', match: ['/dashboard'] },
        ],
      },
    ]

    result.push({
      key: 'content',
      label: t('app.nav.content'),
      items: [
        ...contentTypes.value.map((type) => ({
          key: `content:${type.name}`,
          label: collectionLabel(type, t),
          description: type.label,
          icon: contentTypeIcon(type),
          to: `/content/${type.name}`,
          match: [`/content/${type.name}`, `/trash/${type.name}`, `/spam/${type.name}`],
          type,
        })),
        { key: 'media', label: t('app.nav.media'), icon: 'mdi:image-multiple-outline', to: '/media', match: ['/media'] },
      ],
    })

    const website = []
    if (showPageBuilder.value) {
      const manages = auth.can('site.manage')
      const designs = auth.can('site.design')
      const layouts = auth.can('site.layouts')
      if (manages) website.push({ key: 'website-menus', label: t('site.tab.menus'), icon: 'mdi:menu', to: '/page-builder/menus', match: ['/page-builder/menus'] })
      website.push(section({ key: 'page-builder', label: t('app.nav.website'), description: t('app.nav.designHint'), icon: 'mdi:palette-outline', match: ['/page-builder/builder'] }, [
        designs && { key: 'website-design', label: t('site.builder.designSettings'), to: '/page-builder/design', match: ['/page-builder/design'] },
        designs && { key: 'website-fonts', label: t('site.tab.fonts'), to: '/page-builder/fonts', match: ['/page-builder/fonts'] },
        layouts && { key: 'website-templates', label: t('site.templates.title'), to: '/page-builder/templates', match: ['/page-builder/templates'] },
        layouts && { key: 'website-components', label: t('site.component.group'), to: '/page-builder/components', match: ['/page-builder/components'] },
      ]))
    }
    if (auth.can('site.manage')) {
      website.push(section({ key: 'website-settings', label: t('app.nav.websiteSettings'), description: t('app.nav.websiteSettingsHint'), icon: 'mdi:cog-outline' }, [
        { key: 'website-general', label: t('website.tab.general'), to: '/website/general', match: ['/website/general'] },
        { key: 'website-languages', label: t('site.overview.languages'), to: '/website/languages', match: ['/website/languages'] },
        { key: 'website-seo', label: t('website.tab.seo'), to: '/website/seo', match: ['/website/seo'] },
        auth.user?.role === 'admin' && { key: 'website-mail', label: t('website.tab.mail'), to: '/website/mail', match: ['/website/mail'] },
        (site.data?.types ?? allTypes.value).some((type) => type.allow_submissions) && { key: 'website-forms', label: t('website.tab.forms'), to: '/website/forms', match: ['/website/forms'] },
      ]))
      website.push({ key: 'website-extensions', label: t('site.extensions.title'), icon: 'mdi:puzzle-outline', to: '/website/extensions', match: ['/website/extensions'] })
    }
    if (website.length > 0) {
      result.push({ key: 'website', label: t('app.nav.websiteGroup'), items: website })
    }

    const admin = []
    if (auth.can('schema.read')) {
      admin.push({ key: 'content-types', label: t('app.nav.contentTypes'), description: t('app.nav.contentTypesHint'), icon: 'mdi:shape-outline', to: '/content-types', match: ['/content-types'] })
    }
    admin.push(
      section({ key: 'users', label: t('app.nav.usersRoles'), description: t('app.nav.usersRolesHint'), icon: 'mdi:account-group-outline' }, [
        auth.can('users.read') && { key: 'users-list', label: t('app.nav.users'), to: '/users', match: ['/users'] },
        auth.can('roles.read') && { key: 'roles', label: t('app.nav.roles'), to: '/roles', match: ['/roles'] },
      ]),
    )
    admin.push(section({ key: 'connect', label: t('app.nav.connect'), description: t('app.nav.connectHint'), icon: 'mdi:connection', match: ['/connect'] }, [
      { key: 'connect-api', label: t('connect.api'), to: '/connect/api', match: ['/connect/api'] },
      auth.can('tokens.read') && { key: 'connect-tokens', label: t('connect.accessTokens'), to: '/connect/access-tokens', match: ['/connect/access-tokens'] },
      auth.can('webhooks.manage') && { key: 'connect-webhooks', label: t('connect.webhooks'), to: '/connect/webhooks', match: ['/connect/webhooks'] },
      { key: 'connect-mcp', label: t('connect.mcp'), to: '/connect/mcp', match: ['/connect/mcp'] },
    ]))
    result.push({ key: 'admin', label: t('app.nav.administration'), items: admin.filter(Boolean) })

    const system = []
    if (auth.can('workspaces.manage')) {
      system.push({ key: 'workspaces', label: t('workspaces.title'), icon: 'mdi:folder-multiple-outline', to: '/website/workspaces', match: ['/website/workspaces'] })
    }
    if (auth.can('backups.read')) {
      system.push({ key: 'backups', label: t('app.nav.backupRestore'), icon: 'mdi:backup-restore', to: '/backups', match: ['/backups'] })
    }
    if (auth.can('updates.check')) {
      system.push({ key: 'updates', label: t('app.nav.updates'), icon: 'mdi:update', to: '/update', match: ['/update'] })
    }
    result.push({ key: 'system', label: t('app.nav.system'), items: system })

    return result.filter((group) => group.items.length > 0)
  })

  function isActive(item, path) {
    // Bare section URLs render the default tab, without claiming sibling routes.
    if (path === '/website') path = '/website/general'
    if (path === '/connect') path = '/connect/api'
    if (path === '/page-builder') {
      path = auth.can('site.design') ? '/page-builder/design'
        : auth.can('site.layouts') ? '/page-builder/templates' : '/page-builder/menus'
    }
    return item.match.some((prefix) => pathMatches(path, prefix))
  }

  return { groups, contentTypes, allTypes, isActive }
}
