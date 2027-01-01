import { test, expect } from "@playwright/test";
test.use({ channel: "chrome", baseURL: "http://localhost:5173" });
for (const width of [1440, 390])
  test("search " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(page.getByText("Suggested questions")).toBeVisible();
    await expect(page.locator(".mark svg path").first()).toHaveAttribute(
      "stroke",
      /url\(#.+\)/,
    );
    await page.screenshot({ path: "/tmp/searchmind-" + width + ".png" });
    await page.getByTitle("Toggle theme").click();
    await expect(page.locator("html")).toHaveClass("dark");
    await page.getByTitle("Toggle theme").click();
    if (width < 500) {
      await page.getByTitle("Menu").click();
      await page.getByRole("button", { name: "Close", exact: true }).click();
    }
    await page.getByTitle("Account").click();
    await page.getByText("Create an account").click();
    await expect(page.getByText("Name")).toBeVisible();
    await page.keyboard.press("Escape");
    await page.route("**/api/search", (route) =>
      route.fulfill({
        status: 503,
        json: { error: "Unavailable", code: "WEB" },
      }),
    );
    await page.getByText(/What is DevOps/).click();
    await expect(page.getByText("Continue without live search")).toBeVisible();
    await page.route("**/api/search", (route) =>
      route.fulfill({
        json: {
          conversation: {
            _id: "test",
            messages: [
              { role: "user", content: "Question" },
              {
                role: "assistant",
                searchMode: "web",
                content: "**Answer** [1]",
                sources: [
                  {
                    sourceId: 1,
                    url: "https://example.org/",
                    title: "Source",
                    snippet: "Snippet",
                    domain: "example.org",
                  },
                ],
              },
            ],
          },
        },
      }),
    );
    await page.getByText("Retry").click();
    await expect(page.locator(".citation")).toHaveAttribute(
      "href",
      "https://example.org/",
    );
    await expect(page.getByLabel("Follow-up question")).toBeVisible();
    expect(
      await page.evaluate(() => document.body.scrollWidth),
    ).toBeLessThanOrEqual(width);
  });
test("development proxy and validation", async ({ page }) => {
  await page.goto("/");
  expect((await (await page.request.get("/api/health")).json()).ok).toBe(true);
  await expect(page.getByText("Suggested questions")).toBeVisible();
  const status = await page.evaluate(
    async () =>
      (
        await fetch("/api/search", {
          method: "POST",
          headers: { "X-SearchMind": "1", "Content-Type": "application/json" },
          body: "{}",
        })
      ).status,
  );
  expect(status).toBe(400);
});
test("follow up, regenerate, save, reopen and delete", async ({ page }) => {
  const conversation = {
    _id: "topic",
    isSaved: false,
    title: "First topic",
    updatedAt: new Date().toISOString(),
    messages: [],
  };
  let deleted = false;
  await page.route("**/api/conversations**", (route) => {
    const request = route.request();
    if (request.method() === "DELETE") {
      deleted = true;
      return route.fulfill({ json: { ok: true } });
    }
    if (request.method() === "PATCH")
      conversation.isSaved = request.postDataJSON().isSaved;
    return route.fulfill({
      json: request.url().endsWith("/conversations")
        ? {
            conversations:
              !deleted && conversation.messages.length ? [conversation] : [],
          }
        : { conversation },
    });
  });
  let turn = 0;
  await page.route("**/api/search**", (route) => {
    const { question, searchMode } = route.request().postDataJSON();
    if (route.request().url().endsWith("regenerate"))
      conversation.messages.splice(-2);
    conversation.messages.push(
      { role: "user", content: question },
      { role: "assistant", content: "Response " + ++turn, searchMode },
    );
    return route.fulfill({
      contentType: "application/x-ndjson",
      body:
        JSON.stringify({ partial: "Draft" }) +
        "\n" +
        JSON.stringify({ conversation }) +
        "\n",
    });
  });
  await page.goto("/");
  await page.getByText("AI Search", { exact: true }).click();
  await page.getByLabel("Search question").fill("First topic");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.getByLabel("Follow-up question").fill("Why?");
  await page.getByTitle("Send follow-up").click();
  await expect(page.getByText("Response 2")).toBeVisible();
  await page.getByText("Regenerate").click();
  await expect(page.getByText("Response 3")).toBeVisible();
  await expect(page.locator("article")).toHaveCount(2);
  await page.getByText("Save", { exact: true }).click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await page.getByText("New Search").click();
  await page.getByText("Saved searches").click();
  await page.getByText("First topic").click();
  await expect(page.getByText("Response 3")).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByTitle("Delete search").click();
  await expect(page.getByText("Suggested questions")).toBeVisible();
});

test("an expired access cookie triggers one refresh and retries the original search", async ({
  page,
}) => {
  let refreshed = 0,
    attempts = 0,
    expired = false;
  await page.route("**/api/auth/me", (r) =>
    r.fulfill(
      expired
        ? { status: 401, json: { code: "ACCESS_EXPIRED" } }
        : { json: { user: { name: "Test", email: "test@example.org" } } },
    ),
  );
  await page.route("**/api/auth/refresh", (r) => {
    refreshed++;
    expired = false;
    return r.fulfill({ json: { ok: true } });
  });
  await page.route("**/api/conversations", (r) =>
    r.fulfill({ json: { conversations: [] } }),
  );
  await page.route("**/api/search", (r) => {
    attempts++;
    if (attempts === 1) {
      expired = true;
      return r.fulfill({ status: 401, json: { code: "ACCESS_EXPIRED" } });
    }
    return r.fulfill({
      json: {
        conversation: {
          _id: "topic",
          messages: [
            { role: "user", content: "Question" },
            {
              role: "assistant",
              content: "Session restored",
              searchMode: "ai",
            },
          ],
        },
      },
    });
  });
  await page.goto("/");
  await expect(page.getByText("test@example.org")).toBeVisible();
  await page.getByText(/What is DevOps/).click();
  await expect(page.getByText("Session restored")).toBeVisible();
  expect(refreshed).toBe(1);
  expect(attempts).toBe(2);
});
test("an object error does not blank the screen", async ({ page }) => {
  await page.route("**/api/search", (r) =>
    r.fulfill({ status: 502, json: { error: { internal: "private" } } }),
  );
  await page.goto("/");
  await page.getByText(/What is DevOps/).click();
  await expect(page.getByRole("alert")).toContainText("Cannot reach");
  await expect(page.getByText("Retry")).toBeVisible();
});
test("Swagger serves the browser-readable development contract", async ({
  page,
}) => {
  await page.goto("/api/docs/");
  await expect(
    page.getByText("/api/auth/refresh", { exact: true }).first(),
  ).toBeVisible();
});

test("production aliases redirect before making API requests", async ({
  page,
}) => {
  const { readFile } = await import("node:fs/promises");
  const target = "https://searchmind-ai.vercel.app";
  const alias = "https://searchmind-test.vercel.app";
  let called = false;
  await page.route(target + "/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<p>Canonical</p>" }),
  );
  await page.route(alias + "/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.startsWith("/api/")) {
      called = true;
      return route.abort();
    }
    const asset = /^\/assets\/[\w.-]+$/.test(path);
    return route.fulfill({
      body: await readFile(asset ? "dist" + path : "dist/index.html"),
      contentType: !asset
        ? "text/html"
        : path.endsWith(".css")
          ? "text/css"
          : "application/javascript",
    });
  });
  await page.goto(alias + "/thread?view=saved#reply");
  await expect(page).toHaveURL(target + "/thread?view=saved#reply");
  expect(called).toBe(false);
});
