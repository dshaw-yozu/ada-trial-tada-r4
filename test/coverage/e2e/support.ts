import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { devices, expect, test, type BrowserContext, type BrowserContextOptions, type Page, type PlaywrightTestArgs, type TestInfo } from "@playwright/test";

// The design asks each browser test to run in the three engines the project tests.
export const engines = [
  { name: "chromium", device: devices["Desktop Chrome"] },
  { name: "firefox", device: devices["Desktop Firefox"] },
  { name: "webkit", device: devices["Desktop Safari"] },
] as const;

export type Engine = (typeof engines)[number];
type Playwright = PlaywrightTestArgs["playwright"];

export const covers = { type: "covers", description: "src/App.tsx, src/tasks.ts" };

function contextOptions(engine: Engine, testInfo: TestInfo, extra: BrowserContextOptions = {}): BrowserContextOptions {
  const { defaultBrowserType: _ignored, ...device } = engine.device;
  // The QA certificate's issuer is trusted by Chromium and WebKit but not by Firefox's own store; TLS is not under test.
  return { ...device, baseURL: testInfo.project.use.baseURL, ignoreHTTPSErrors: true, ...extra };
}

// Runs the body once in each engine, each in its own step, with a fresh browser and empty storage.
export async function inEachEngine(
  playwright: Playwright,
  testInfo: TestInfo,
  body: (page: Page, engine: Engine) => Promise<void>,
  extra: BrowserContextOptions = {},
) {
  for (const engine of engines) {
    await test.step(engine.name, async () => {
      const browser = await playwright[engine.name].launch();
      try {
        const context = await browser.newContext(contextOptions(engine, testInfo, extra));
        await body(await context.newPage(), engine);
      } finally {
        await browser.close();
      }
    });
  }
}

// A browser profile kept on disk, so storage survives the browser being closed and launched again.
export async function withProfile(
  playwright: Playwright,
  testInfo: TestInfo,
  engine: Engine,
  body: (launch: () => Promise<BrowserContext>) => Promise<void>,
) {
  const dir = await mkdtemp(path.join(os.tmpdir(), `ta-da-${engine.name}-`));
  try {
    await body(() => playwright[engine.name].launchPersistentContext(dir, contextOptions(engine, testInfo)));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export async function openApp(page: Page) {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Ta-Da tasks" })).toBeVisible();
}

export type NewTask = { title: string; dueDate?: string; tags?: string };

// Fills the form as a user does: tags are typed comma-separated, as the field's placeholder asks.
export async function addTask(page: Page, { title, dueDate, tags }: NewTask) {
  await page.getByRole("textbox", { name: "Title", exact: true }).fill(title);
  if (dueDate) await page.getByLabel("Due date", { exact: true }).fill(dueDate);
  if (tags) await page.getByRole("textbox", { name: "Tags", exact: true }).fill(tags);
  await page.getByRole("button", { name: "Add task" }).click();
}

export type ListedTask = { title: string; due: string | null; tags: string[]; text: string };

export function taskItems(page: Page) {
  return page.getByRole("list", { name: "Tasks" }).locator(":scope > li");
}

// Reads the list as a user sees it, once it holds the expected number of tasks.
export async function listedTasks(page: Page, count: number): Promise<ListedTask[]> {
  await expect(taskItems(page)).toHaveCount(count);
  return taskItems(page).evaluateAll((items) =>
    items.map((item) => ({
      title: item.querySelector(":scope > span")?.textContent ?? "",
      due: item.querySelector(":scope > time")?.textContent ?? null,
      tags: [...item.querySelectorAll(":scope > ul > li")].map((tag) => tag.textContent ?? ""),
      text: (item as HTMLElement).innerText,
    })),
  );
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

// The design accepts any format that names the day: the year, the day of the month and the month, by name or number.
export function expectNamesDay(shown: string | null, isoDate: string) {
  const [year, month, day] = isoDate.split("-").map(Number);
  expect(shown, `due date shown for ${isoDate}`).not.toBeNull();
  const text = shown!;
  expect(text).toMatch(new RegExp(`\\b${year}\\b`));
  expect(text).toMatch(new RegExp(`(^|\\D)0?${day}(\\D|$)`));
  const monthName = MONTHS[month - 1];
  const namesMonth = new RegExp(`\\b${monthName.slice(0, 3)}`, "i").test(text) || new RegExp(`(^|\\D)0?${month}(\\D|$)`).test(text.replace(String(year), ""));
  expect(namesMonth, `${text} names ${monthName}`).toBe(true);
  for (const other of MONTHS.filter((name) => name !== monthName)) expect(text).not.toContain(other);
}

export async function attachScreenshot(page: Page, testInfo: TestInfo, name: string) {
  await testInfo.attach(name, { body: await page.screenshot({ fullPage: true }), contentType: "image/png" });
}
