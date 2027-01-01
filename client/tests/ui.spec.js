import { test, expect } from "@playwright/test";
test.use({ channel: "chrome", baseURL: "http://localhost:5173" });
for (const width of [1440, 390])
  test("search " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(page.locator(".home h1")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "SearchMind AI" }),
    ).toBeVisible();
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
    await submitQuestion(page);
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
                suggestions: ["Hidden legacy prompt"],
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
    await expect(page.getByText("Hidden legacy prompt")).toHaveCount(0);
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
  await expect(page.locator(".home h1")).toBeVisible();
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
      json: ["/api/conversations", "/api/conversations/saved"].includes(
        new URL(request.url()).pathname,
      )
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
  await page.getByLabel("Search mode").click();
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
  await page.getByText("New Chat").click();
  await page.getByText("Saved searches").click();
  await page.getByText("First topic").click();
  await expect(page.getByText("Response 3")).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByTitle("Delete search").click();
  await expect(page.locator(".home h1")).toBeVisible();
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
  await submitQuestion(page);
  await expect(page.getByText("Session restored")).toBeVisible();
  expect(refreshed).toBe(1);
  expect(attempts).toBe(2);
});
test("an object error does not blank the screen", async ({ page }) => {
  await page.route("**/api/search", (r) =>
    r.fulfill({ status: 502, json: { error: { internal: "private" } } }),
  );
  await page.goto("/");
  await submitQuestion(page);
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

test("only Stop aborts a search, never a completed answer", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = window.fetch;
    window.searchSignals = [];
    window.fetch = (input, init) => {
      if (String(input).endsWith("/api/search"))
        window.searchSignals.push(init.signal);
      return original(input, init);
    };
  });
  let release;
  const waiting = new Promise((resolve) => {
    release = resolve;
  });
  let n = 0;
  await page.route("**/api/search", async (route) => {
    if (++n === 1) {
      await waiting;
      return route.abort().catch(() => {});
    }
    return route.fulfill({
      contentType: "application/x-ndjson",
      body:
        JSON.stringify({
          conversation: {
            _id: "complete",
            title: "Done",
            messages: [
              { role: "user", content: "Sample" },
              {
                role: "assistant",
                searchMode: "ai",
                content: "Finished normally",
              },
            ],
          },
        }) + "\n",
    });
  });
  await page.goto("/");
  await submitQuestion(page);
  await expect.poll(() => n).toBe(1);
  await page.getByText("Stop", { exact: true }).click();
  release();
  await expect(page.locator(".home h1")).toBeVisible();
  expect(n).toBe(1);
  await submitQuestion(page);
  await expect(page.getByText("Finished normally")).toBeVisible();
  expect(
    await page.evaluate(() => window.searchSignals.map((s) => s.aborted)),
  ).toEqual([true, false]);
});

test("saved searches include older results outside the first history page", async ({
  page,
}) => {
  await page.route("**/api/conversations**", (route) => {
    const url = new URL(route.request().url());
    const saved = url.pathname.endsWith("/saved");
    const more = url.searchParams.has("cursor");
    return route.fulfill({
      json: {
        conversations: [
          {
            _id: saved ? (more ? "older" : "old") : "recent",
            title: saved
              ? more
                ? "Oldest bookmark"
                : "Older bookmark"
              : "Recent question",
            updatedAt: new Date().toISOString(),
            isSaved: saved,
          },
        ],
        nextCursor: more ? null : "next",
      },
    });
  });
  await page.goto("/");
  await expect(page.getByText("Recent question")).toBeVisible();
  await page.getByText("Saved searches").click();
  await expect(page.getByText("Older bookmark")).toBeVisible();
  await page.getByText("Load older searches").click();
  await expect(page.getByText("Oldest bookmark")).toBeVisible();
  await page.getByText("New Chat").click();
  await expect(page.getByText("Recent question")).toBeVisible();
});

test("a malformed history response shows Retry without crashing the sidebar", async ({
  page,
}) => {
  let count = 0;
  await page.route("**/api/conversations", (route) =>
    route.fulfill({
      json: ++count === 1 ? {} : { conversations: [], nextCursor: null },
    }),
  );
  await page.goto("/");
  await expect(page.getByText("History")).toBeVisible();
  await page.getByText("Retry").click();
  await expect.poll(() => count).toBe(2);
  await expect(page.getByRole("alert")).toHaveCount(0);
});
test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toHaveLength(0);
});

async function submitQuestion(page) {
  await page.getByLabel("Search question").fill("What is DevOps?");
  await page.getByRole("button", { name: "Search", exact: true }).click();
}
test("signed-in home has one theme toggle and no suggested questions", async ({
  page,
}) => {
  await page.route("**/api/auth/me", (r) =>
    r.fulfill({ json: { user: { name: "Demo", email: "demo@example.org" } } }),
  );
  await page.goto("/");
  await expect(page.getByText("demo@example.org")).toBeVisible();
  await expect(page.getByText("Suggested questions")).toHaveCount(0);
  await expect(page.getByTitle("Toggle theme")).toHaveCount(1);
  await page.getByTitle("Account").click();
  await expect(page.getByText("Log out on all devices")).toBeVisible();
  await expect(page.locator("dialog")).not.toContainText(
    /dark mode|light mode/i,
  );
});

test("desktop collapse and tablet drawer keep the workspace usable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByTitle("Collapse sidebar").click();
  await expect(page.locator("aside")).toHaveCSS("width", "64px");
  await page.getByTitle("Expand sidebar").filter({ visible: true }).click();
  await page.setViewportSize({ width: 820, height: 900 });
  await expect(page.locator("aside")).toHaveCSS("width", "64px");
  await page.getByTitle("Expand sidebar").filter({ visible: true }).click();
  await expect(page.getByText("New Chat")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("main")).not.toHaveAttribute("inert", "");
  await expect(page.locator("aside")).toHaveCSS("width", "64px");
});
test("Shift Enter adds a line and Enter submits once", async ({ page }) => {
  await page.goto("/");
  const field = page.getByLabel("Search question");
  await field.fill("First");
  await field.press("Shift+Enter");
  await field.pressSequentially("Second");
  await expect(field).toHaveValue("First\nSecond");
  await page.route("**/api/search", (r) =>
    r.fulfill({ status: 400, json: { error: "Invalid input" } }),
  );
  const pending = page.waitForRequest("**/api/search");
  await field.press("Enter");
  expect((await pending).postDataJSON().question).toBe("First\nSecond");
  await expect(page.getByRole("alert")).toBeVisible();
});

test("tablet History opens with recent conversations visible", async ({
  page,
}) => {
  await page.setViewportSize({ width: 820, height: 900 });
  await page.route("**/api/conversations", (r) =>
    r.fulfill({
      json: {
        conversations: [
          {
            _id: "old",
            title: "Earlier thread",
            updatedAt: new Date().toISOString(),
          },
        ],
      },
    }),
  );
  await page.goto("/");
  await expect(page.getByText("Earlier thread")).toHaveCount(1);
  await page.getByTitle("History", { exact: true }).click();
  await expect(page.getByText("Earlier thread")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTitle("History", { exact: true })).toBeFocused();
});
test("phone keeps long code inside the thread and composer accessible", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 600 });
  await page.route("**/api/conversations/layout", (r) =>
    r.fulfill({
      json: {
        conversation: {
          _id: "layout",
          messages: [
            { role: "user", content: "Layout check" },
            {
              role: "assistant",
              searchMode: "ai",
              content:
                "Long paragraph. ".repeat(200) +
                "\n\n~~~\n" +
                "x".repeat(300) +
                "\n~~~",
            },
          ],
        },
      },
    }),
  );
  await page.goto("/layout");
  await expect(page.locator("pre")).toBeVisible();
  const thread = page.locator(".thread");
  expect(
    await thread.evaluate(
      (el) =>
        el.scrollWidth <= el.clientWidth && el.scrollHeight > el.clientHeight,
    ),
  ).toBe(true);
  await thread.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  await expect(page.getByLabel("Follow-up question")).toBeInViewport();
  expect(
    await page.evaluate(
      () =>
        document.body.scrollWidth <= innerWidth &&
        document.querySelector("article").getBoundingClientRect().bottom <=
          document.querySelector("footer").getBoundingClientRect().top,
    ),
  ).toBe(true);
  await page.getByTitle("Menu").click();
  await page.getByTitle("New Chat").click();
  await expect(page.getByLabel("Search question")).toBeFocused();
});

test("standalone greetings skip retrieval while real questions retain web mode", async ({
  page,
}) => {
  await page.setViewportSize({ width: 393, height: 800 });
  const requests = [];
  await page.route("**/api/search**", (route) => {
    const data = route.request().postDataJSON();
    requests.push(data.searchMode);
    return route.fulfill({
      json: {
        conversation: {
          _id: "greeting",
          messages: [
            { role: "user", content: data.question },
            {
              role: "assistant",
              content: "Response " + requests.length,
              searchMode: data.searchMode,
              sources: [],
            },
          ],
        },
      },
    });
  });
  await page.goto("/");
  for (const [index, question] of [
    "How r u?",
    "Hi, how are you doing!",
    "कैसे हो?",
    "What does how r u mean?",
    "Hello, what is the weather today?",
  ].entries()) {
    const field = page.getByLabel(
      index ? "Follow-up question" : "Search question",
    );
    await field.fill(question);
    await field.press("Enter");
    await expect(page.getByText("Response " + (index + 1))).toBeVisible();
    if (index === 0) {
      await expect(page.getByText("Gemini · No live search")).toBeVisible();
      await expect(page.locator(".sources")).toHaveCount(0);
    }
  }
  expect(requests).toEqual(["ai", "ai", "ai", "web", "web"]);
});
