// Floating Manno panel. Tests 2 and 3 call the real LLM through the app (LLM_* in .env).
import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { BANNED_PATTERNS } from "../lib/safety/banned-words";

const PASSWORD = "E2e-test-pass-1";

/** Signs up a throwaway parent (cookie lands in the page's context) with child "Meera" and a tantrum row. */
async function newFamily(page: Page) {
  const email = `e2e-${randomUUID()}@example.test`;
  const r = await page.request.post("/api/auth/signup", {
    data: { name: "E2E parent", email, password: PASSWORD, language: "en", consent: true },
  });
  expect(r.status()).toBe(201);
  await page.request.put("/api/me", { data: { area: "Kukatpally, Hyderabad" } });
  const child = (await (await page.request.post("/api/children", { data: { firstName: "Meera" } })).json()).child;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const add = await page.request.post("/api/track/entries", {
    data: {
      childId: child.id,
      clientMessageId: randomUUID(),
      newBehaviour: { name: "Tantrums", area: "emotions", direction: "want_less" },
      date: today,
      count: 3,
    },
  });
  expect(add.status()).toBe(201);
  return { child };
}

const panel = (page: Page) => page.getByRole("dialog", { name: "Chat with Manno" });
const launcher = (page: Page) => page.getByRole("button", { name: "Chat with Manno" });

async function tantrumTotal(page: Page) {
  const cells = page.locator('tbody tr:has(th:has-text("Tantrums")) button');
  const texts = await cells.allInnerTexts();
  return texts.reduce((n, t) => n + (Number(t.trim()) || 0), 0);
}

async function lastMannoReply(page: Page) {
  const dlg = panel(page);
  await expect(dlg.getByText("Manno is thinking…")).toHaveCount(0, { timeout: 120_000 });
  return dlg.locator("ol > li").last();
}

// Each test runs in a fresh browser context, so sessionStorage starts empty.
test.beforeEach(async ({ page }) => {
  await newFamily(page);
});

test.afterEach(async ({ page }) => {
  await page.request.delete("/api/me", { data: { confirm: true } });
});

test("1. on /track the button opens the panel with the track context, and hides itself", async ({ page }) => {
  await page.goto("/track");
  await expect(launcher(page)).toBeVisible();
  await launcher(page).click();
  await expect(panel(page)).toBeVisible();
  await expect(panel(page).getByTestId("manno-context")).toContainText("Looking at Meera's track sheet");
  await expect(launcher(page)).toHaveCount(0);
  await expect(page.locator("#manno-panel-composer")).toBeFocused();
});

test("2. 'How were tantrums this week?' answers about the visible week", async ({ page }) => {
  await page.goto("/track");
  await launcher(page).click();
  await panel(page).getByRole("button", { name: "How were tantrums this week?" }).click();
  const reply = await lastMannoReply(page);
  await expect(reply.locator("table")).toBeVisible(); // trackWeek card: cards arrive after the full text
  const text = await reply.innerText();
  expect(text).toMatch(/Tantrums came up 3 times in the week of/);
  for (const re of BANNED_PATTERNS) expect(text).not.toMatch(re);
  await expect(reply.locator("table")).toBeVisible(); // trackWeek card
});

test("3. saving a track entry from the panel updates the grid without a reload", async ({ page }) => {
  await page.goto("/track");
  expect(await tantrumTotal(page)).toBe(3);
  await page.evaluate(() => ((window as unknown as { __noReload: boolean }).__noReload = true));
  await launcher(page).click();
  await page.locator("#manno-panel-composer").fill("Aaj shaam 2 baar tantrum hua, TV band kiya tab");
  await page.locator("#manno-panel-composer").press("Enter");
  const reply = await lastMannoReply(page);
  await reply.getByRole("button", { name: "Save" }).click();
  await expect(panel(page).getByText("Saved", { exact: false }).first()).toBeVisible();
  await expect.poll(() => tantrumTotal(page), { timeout: 20_000 }).toBe(5);
  expect(await page.evaluate(() => (window as unknown as { __noReload?: boolean }).__noReload)).toBe(true);
});

test("4. Esc closes the panel and focus returns to the button", async ({ page }) => {
  await page.goto("/track");
  await launcher(page).click();
  await expect(panel(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel(page)).toHaveCount(0);
  await expect(launcher(page)).toBeFocused();
});

test("5. the button is not shown on /chat, /settings or /login", async ({ page, browser }) => {
  for (const path of ["/chat", "/settings"]) {
    await page.goto(path);
    await expect(page.locator("main")).toBeVisible();
    await expect(launcher(page)).toHaveCount(0);
  }
  const anon = await browser.newPage();
  await anon.goto("/login");
  await expect(anon.locator("#email")).toBeVisible();
  await expect(anon.getByRole("button", { name: "Chat with Manno" })).toHaveCount(0);
  await anon.close();
});

test("6. the panel stays open from /track to /sessions, with the sessions context", async ({ page }) => {
  await page.goto("/track");
  await launcher(page).click();
  await expect(panel(page)).toBeVisible();
  await page.getByRole("navigation").getByRole("link", { name: "CDC sessions" }).click();
  await page.waitForURL(/\/sessions/);
  await expect(panel(page)).toBeVisible();
  await expect(panel(page).getByTestId("manno-context")).toHaveText("Helping you find CDC sessions near Kukatpally, Hyderabad");
  // Also survives a full reload (sessionStorage).
  await page.reload();
  await expect(panel(page)).toBeVisible();
});
