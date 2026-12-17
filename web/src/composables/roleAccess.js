import {
  PERMISSION_ACTIONS,
  permissionActionLabel,
} from "./permissionLabels.js";
import { t } from "../i18n/index.js";
import { IMPLIED_BY } from "../stores/permissions.js";

const catalog = Object.values(PERMISSION_ACTIONS).flat();
export const areas = {
  content: ["content", "builder"],
  media: ["media"],
  site: ["site"],
  schema: ["schema"],
  general: ["dashboard", "profile", "activity"],
  accounts: ["users", "roles"],
  integrations: ["tokens", "webhooks"],
  workspaces: ["workspaces"],
  maintenance: ["backups", "updates"],
};
export const scoped = ["content", "schema", "media"];
// Editing pages is content work, so it has a row of its own next to content,
// although its actions belong to the website permissions.
const BUILDER_ACTIONS = ["site.pages", "site.elements", "site.structure"];
export function domainOf(action) {
  return BUILDER_ACTIONS.includes(action) ? "builder" : action.split(".")[0];
}
export const actions = Object.fromEntries(
  Object.values(areas)
    .flat()
    .map((domain) => [
      domain,
      catalog.filter((action) => domainOf(action) === domain),
    ]),
);
export const sensitive = (action) =>
  /\.(delete|publish|install|restore|manage)$|^(tokens|roles|users)\.(create|update)$/.test(
    action,
  );
export const dependencies = {
  "content.publish": ["content.create", "content.update"],
  "content.revisions.restore": ["content.update"],
};
export const label = (key) => t("access." + key);
export function resourceFor(domain) {
  return scoped.includes(domain) ? domain + ":*" : "*";
}
export function levels(domain) {
  const all = actions[domain];
  const read = all.filter(
    (a) => a.endsWith(".read") && !a.includes(".revisions."),
  );
  const presets = { none: [] };
  if (read.length && all.length > 1) presets.read = read;
  if (domain === "content") {
    presets.contribute = ["content.read", "content.create", "content.update"];
    presets.edit = [...presets.contribute, "content.revisions.read"];
    presets.publish = [...presets.edit, "content.publish"];
  }
  if (domain === "builder")
    return {
      ...presets,
      basicContent: ["site.pages"],
      pageContent: ["site.pages", "site.elements"],
      pages: all,
    };
  if (domain === "media") presets.upload = [...read, "media.upload"];
  if (["schema", "media", "users", "roles"].includes(domain))
    presets.edit = all.filter((a) => !a.endsWith(".delete"));
  if (domain === "backups") presets.create = [...read, "backups.create"];
  presets.full = all;
  return presets;
}
function rule(resource, actions, effect = "allow", extra = {}) {
  return { effect, actions, resources: [resource], ...extra };
}
export function template(name, workspace = "") {
  const grants = templateDefaults(name);
  if (!workspace || name === "blank" || name === "admin") return grants;
  return [
    ...grants.map((grant) => ({
      ...grant,
      resources: grant.resources.map((r) =>
        scoped.includes(r.split(":")[0])
          ? "workspace:" + workspace + ":" + r
          : r,
      ),
    })),
    rule("workspaces:" + workspace, ["workspaces.read"]),
  ];
}
function templateDefaults(name) {
  if (name === "blank") return [];
  if (name === "admin")
    return Object.entries(actions).map(([domain, list]) =>
      rule(resourceFor(domain), [...list]),
    );
  const base = [
    rule("*", ["dashboard.read", "profile.read", "profile.update"]),
  ];
  if (name === "designer")
    return [
      ...base,
      rule("*", ["site.pages", "site.layouts", "site.design"]),
      rule("media:*", levels("media").edit),
    ];
  if (name === "librarian") return [...base, rule("media:*", actions.media)];
  const level = {
    viewer: "read",
    author: "contribute",
    editor: "edit",
    publisher: "publish",
  }[name];
  return [
    ...base,
    rule("schema:*", ["schema.read"]),
    rule("media:*", levels("media")[name === "viewer" ? "read" : "upload"]),
    ...presetRules("content", "content:*", level),
  ];
}
function presetRules(domain, resource, level) {
  const selected = levels(domain)[level];
  if (level === "contribute")
    return [
      rule(resource, selected.slice(0, 2)),
      rule(resource, ["content.update"], "allow", {
        conditions: { own: true },
      }),
    ];
  return selected.length ? [rule(resource, selected)] : [];
}
function splitWorkspace(resource) {
  const match = resource.match(/^workspace:([^:]+):(.+)$/);
  return match ? match.slice(1) : ["", resource];
}
export function parents(domain, resource) {
  const [ws, local] = splitWorkspace(resource);
  const roots = ["*", domain + ":*"];
  if (domain === "content" && local.split(":").length === 3)
    roots.push(local.split(":").slice(0, 2).join(":") + ":*");
  if (ws)
    roots.push(
      local,
      ...roots.slice(1).map((r) => "workspace:" + ws + ":" + r),
    );
  return [...new Set(roots)].filter((r) => r !== resource);
}
function canonical(domain, r) {
  if (!scoped.includes(domain) && r === actions[domain][0].split(".")[0] + ":*")
    return "*";
  if (scoped.includes(domain) && r === "*") return domain + ":*";
  if (domain === "content") {
    r = r.replace(/content:\*:\*$/, "content:*");
    if (/(^|:)content:[^:*]+$/.test(r)) return r + ":*";
  }
  return r;
}
function matches(pattern, value) {
  return new RegExp(
    "^" +
      pattern
        .split("*")
        .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
        .join(".*") +
      "$",
  ).test(value);
}
export function relevant(grant, domain) {
  return grant.actions.some((p) => actions[domain].some((a) => matches(p, a)));
}
export function summary(grants, domain) {
  const rules = grants.filter((g) => relevant(g, domain));
  if (
    rules.some((g) =>
      g.resources.some((r) => canonical(domain, r) !== resourceFor(domain)),
    )
  )
    return "custom";
  return access(grants, domain, resourceFor(domain)).level;
}

// Work on one cell at a time. Never flatten a conditional grant or rewrite
// unrelated action/resource pairs when editing another cell.
export function access(grants, domain, resource) {
  const ancestors = parents(domain, resource)
    .map((r) => canonical(domain, r))
    .filter((r) => r !== resource);
  const own = [],
    inherited = [];
  for (const grant of grants) {
    if (!relevant(grant, domain)) continue;
    for (const r of grant.resources) {
      const key = canonical(domain, r);
      const target =
        key === resource
          ? own
          : ancestors.includes(key) || matches(key, resource)
            ? inherited
            : null;
      if (target) target.push(grant);
    }
  }
  const state = {};
  for (const action of actions[domain]) {
    const forAction = (list) =>
      list.filter((g) => g.actions.some((p) => matches(p, action)));
    const local = forAction(own),
      global = forAction(inherited);
    const blocked = global.some((g) => g.effect === "deny");
    const direct = local.find((g) => g.effect === "deny") ?? local[0];
    const source = blocked
      ? global.find((g) => g.effect === "deny")
      : (direct ?? global[0]);
    const complex =
      [...local, ...global].some(
        (g) =>
          g.actions.some((a) => a.includes("*")) ||
          Object.keys(g.conditions ?? {}).some((k) => k !== "own") ||
          (g.effect === "deny" && (g.fields || g.conditions)),
      ) ||
      local.length > 1 ||
      (local.length &&
        global.length &&
        local[0].effect !== "deny" &&
        (local[0].fields || local[0].conditions)) ||
      (global.length > 1 && global.some((g) => g.fields || g.conditions));
    state[action] = {
      direct,
      source,
      blocked,
      complex,
      inherited: global.length > 0,
      allowed: !!source && source.effect !== "deny",
    };
  }
  // In order: a narrower action follows the broader one that implies it.
  for (const [a, b] of Object.entries(IMPLIED_BY)) {
    if (!state[a] || state[a].source) continue;
    const outside = state[b]
      ? null
      : access(grants, domainOf(b), resource).state[b];
    if ((state[b] ?? outside).allowed)
      Object.assign(state[a], { allowed: true, implied: true });
    // A conditional rule of another row cannot be summarized here either.
    if (outside?.complex) state[a].complex = true;
  }
  const complex = Object.values(state).some((s) => s.complex);
  const level = complex
    ? "custom"
    : (Object.entries(levels(domain)).find(([name, list]) =>
        actions[domain].every((a) => {
          const s = state[a];
          return (
            s.allowed === list.includes(a) &&
            (!s.allowed ||
              (!s.source?.fields &&
                !!s.source?.conditions?.own ===
                  (name === "contribute" && a === "content.update")))
          );
        }),
      )?.[0] ?? "custom");
  return { state, level, complex, local: own.length > 0 };
}

function without(grants, domain, resource, selected) {
  return grants.flatMap((g) => {
    const keep = g.actions.filter((a) => !selected.includes(a));
    const rest = g.resources.filter((r) => canonical(domain, r) !== resource);
    if (keep.length === g.actions.length || rest.length === g.resources.length)
      return [g];
    const result = [];
    if (rest.length) result.push({ ...g, resources: rest });
    if (keep.length)
      result.push({
        ...g,
        actions: keep,
        resources: g.resources.filter((r) => canonical(domain, r) === resource),
      });
    return result;
  });
}
export function setLevel(grants, domain, resource, level) {
  const current = access(grants, domain, resource);
  if (current.complex) return grants;
  const rest = without(grants, domain, resource, actions[domain]);
  if (level === "inherit") return rest;
  const base = access(rest, domain, resource).state;
  const list = levels(domain)[level];
  if (
    list.some((a) => base[a].blocked) ||
    (level === "contribute" && base["content.update"].allowed)
  )
    return grants;
  const granted = [...rest, ...presetRules(domain, resource, level)];
  // Deny only rights that are inherited or come with the level's own. Denying
  // every unselected action would also block more specific allows on child resources.
  const given = access(granted, domain, resource).state;
  const deny = actions[domain].filter(
    (a) => !list.includes(a) && given[a].allowed,
  );
  return [
    ...granted,
    ...(deny.length ? [rule(resource, deny, "deny")] : []),
  ];
}
export function setAction(
  grants,
  domain,
  resource,
  action,
  enabled,
  extra = {},
) {
  const s = access(grants, domain, resource).state[action];
  if (s.complex || s.blocked) return grants;
  const rest = without(grants, domain, resource, [action]);
  const base = access(rest, domain, resource).state[action];
  if (enabled && base.allowed && (extra.fields || extra.conditions))
    return grants;
  if (enabled || base.allowed)
    rest.push(rule(resource, [action], enabled ? "allow" : "deny", extra));
  return rest;
}
export function lines(grants) {
  return grants.flatMap((g) =>
    g.resources.flatMap((resource) =>
      g.actions.map((action) => ({
        action,
        resource,
        effect: g.effect ?? "allow",
        fields: g.fields,
        conditions: g.conditions,
      })),
    ),
  );
}
export function difference(left, right) {
  const keys = new Set(lines(right).map((item) => JSON.stringify(item)));
  return lines(left).filter((item) => !keys.has(JSON.stringify(item)));
}
export function scopeLabel(resource) {
  if (resource.includes(", ")) return resource;
  const [workspace, local] = splitWorkspace(resource);
  const [domain, ...parts] = local.split(":");
  if (!actions[domain] && local !== "*") return resource;
  const names = parts.filter((name) => name !== "*");
  if (domain === "media" && names[0] === "category") names.shift();
  const target = names.length ? names.join(" / ") : label("everywhere");
  if (workspace) return t("perm.workspace") + " " + workspace + " · " + target;
  return scoped.includes(domain)
    ? t("perm.allWorkspaces") + " · " + target
    : target;
}

// A single workspace-wide grant can be summarized without hiding its scope.
export function workspaceSummary(grants, domain) {
  if (!scoped.includes(domain)) return null;
  const rules = grants.filter((g) => relevant(g, domain));
  const resources = new Set(rules.flatMap((g) => g.resources));
  if (resources.size !== 1) return null;
  const [resource] = resources;
  const [workspace, local] = splitWorkspace(resource);
  if (!workspace || workspace === "*" || local !== resourceFor(domain))
    return null;
  return { workspace, level: access(rules, domain, resource).level };
}
export function describe(item) {
  const { action, resource, effect, fields, conditions } = item;
  const domain = domainOf(action);
  const scope = scopeLabel(resource);
  return [
    effect === "deny" ? label("deny") : null,
    actions[domain] ? label(domain) : domain,
    permissionActionLabel(action),
    scope,
    fields && t("perm.fields") + " (" + fields.join(", ") + ")",
    conditions?.own && t("perm.ownOnly"),
    conditions &&
      Object.keys(conditions).some((k) => k !== "own") &&
      JSON.stringify(conditions),
  ]
    .filter(Boolean)
    .join(" · ");
}
