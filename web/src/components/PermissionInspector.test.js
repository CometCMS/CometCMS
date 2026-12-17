import { createSSRApp } from "vue";
import { renderToString } from "vue/server-renderer";
import { expect, it } from "vitest";
import PermissionInspector from "./PermissionInspector.vue";

it("renders the user picker when the role has members", async () => {
  const html = await renderToString(
    createSSRApp(PermissionInspector, {
      workspace: "main",
      permissions: [],
      users: [{ id: "u1", username: "sample-editor" }],
    }),
  );
  expect(html).toContain("sample-editor");
});
