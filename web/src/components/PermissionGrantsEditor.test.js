import { createSSRApp } from "vue";
import { renderToString } from "vue/server-renderer";
import { describe, expect, it } from "vitest";
import PermissionGrantsEditor from "./PermissionGrantsEditor.vue";
import { PERMISSION_ACTIONS } from "../composables/permissionLabels.js";
import {
  access,
  actions,
  difference,
  levels,
  setAction,
  setLevel,
  summary,
  template,
} from "../composables/roleAccess.js";

const rule = (actions, resources, extra = {}) => ({
  effect: "allow",
  actions,
  resources,
  ...extra,
});
describe("permission editor", () => {
  it("renders existing permissions without rewriting the draft", async () => {
    const grants = template("editor");
    const html = await renderToString(
      createSSRApp(PermissionGrantsEditor, { modelValue: grants }),
    );
    expect(html).toContain("Default access");
    expect(html).toContain("All rules");
    expect(grants).toEqual(template("editor"));
  });
  it("covers the entire catalog and round trips all presets", () => {
    expect(Object.values(actions).flat().sort()).toEqual(
      Object.values(PERMISSION_ACTIONS).flat().sort(),
    );
    for (const [domain, options] of Object.entries(actions)) {
      expect(options.length).toBeGreaterThan(0);
      for (const name of Object.keys(levels(domain))) {
        const resource = ["content", "media", "schema"].includes(domain)
          ? domain + ":*"
          : "*";
        expect(
          summary(setLevel([], domain, resource, name), domain),
          domain + " " + name,
        ).toBe(name);
      }
    }
  });
  it("preserves mixed areas, multiple resources, conditions and denials", () => {
    const original = [
      rule(
        ["content.update", "content.read"],
        ["content:posts:*", "content:news:*"],
        { conditions: { own: true }, fields: ["title"] },
      ),
      rule(["content.delete"], ["content:*"], { effect: "deny" }),
      rule(["media.upload"], ["media:*"], { conditions: { locales: ["de"] } }),
    ];
    const changed = setAction(
      original,
      "content",
      "content:posts:*",
      "content.update",
      false,
    );
    expect(difference(original, changed)).toEqual([
      {
        action: "content.update",
        resource: "content:posts:*",
        effect: "allow",
        conditions: { own: true },
        fields: ["title"],
      },
    ]);
    expect(difference(changed, original)).toEqual([]);
    expect(changed.slice(-2)).toEqual(original.slice(-2));
    const mixed = rule(["profile.read", "site.pages"], ["*"]);
    expect(setLevel([mixed], "site", "*", "none")).toEqual([
      rule(["profile.read"], ["*"]),
    ]);
  });
  it("reduces inherited edit rights and can reset the override", () => {
    const base = setLevel([], "content", "content:*", "edit");
    const scope = "workspace:main:content:posts:*";
    const reduced = setLevel(base, "content", scope, "read");
    expect(
      reduced.some(
        (g) => g.effect === "deny" && g.actions.includes("content.update"),
      ),
    ).toBe(true);
    expect(access(reduced, "content", scope).level).toBe("read");
    expect(
      access(reduced, "content", "workspace:other:content:posts:*").level,
    ).toBe("edit");
    expect(setLevel(reduced, "content", scope, "inherit")).toEqual(base);
    expect(setLevel(base, "content", scope, "contribute")).toBe(base);
  });
  it("protects conflicting, wildcard and conditional grants", () => {
    for (const grants of [
      [rule(["content.*"], ["content:*"])],
      [
        rule(["content.read"], ["content:*"], {
          conditions: { status: ["draft"] },
        }),
      ],
      [
        rule(["content.read"], ["content:*"]),
        rule(["content.read"], ["content:*"], { effect: "deny" }),
      ],
    ]) {
      expect(setLevel(grants, "content", "content:*", "full")).toBe(grants);
    }
  });
  it("locks page structure for a role that edits page content", () => {
    const pages = [rule(["site.pages"], ["*"])];
    expect(access(pages, "site", "*").level).toBe("pages");
    const locked = setLevel(pages, "site", "*", "pageContent");
    expect(locked.at(-1)).toMatchObject({
      effect: "deny",
      actions: ["site.structure"],
    });
    expect(access(locked, "site", "*").level).toBe("pageContent");
    expect(
      access(setLevel(locked, "site", "*", "pages"), "site", "*").state[
        "site.structure"
      ].allowed,
    ).toBe(true);
    expect(
      access(setAction(pages, "site", "*", "site.structure", false), "site", "*")
        .level,
    ).toBe("pageContent");
  });
  it("does not silently remove inherited site permissions or grant unrestricted editing to contributors", () => {
    const site = [rule(["site.manage"], ["*"])];
    expect(access(site, "site", "*").state["site.pages"].implied).toBe(true);
    expect(
      setAction(site, "site", "*", "site.pages", false).at(-1).effect,
    ).toBe("deny");
    const author = template("author");
    expect(
      author.find((g) => g.actions.includes("content.update")).conditions,
    ).toEqual({ own: true });
    expect(author.flatMap((g) => g.actions)).not.toContain("content.publish");
  });
});

it("scopes templates explicitly and allows additional access on individual types", () => {
  const author = template("author", "news");
  expect(
    access(author, "content", "workspace:news:content:stories:*").level,
  ).toBe("contribute");
  expect(
    access(author, "content", "workspace:other:content:stories:*").level,
  ).toBe("none");
  const base = setLevel([], "content", "workspace:news:content:*", "read");
  const posts = "workspace:news:content:posts:*";
  expect(
    access(setLevel(base, "content", posts, "edit"), "content", posts).level,
  ).toBe("edit");
});
