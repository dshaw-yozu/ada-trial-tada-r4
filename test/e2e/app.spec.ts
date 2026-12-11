import { expect, test, type Page } from "@playwright/test";

// Firefox's own store does not trust the QA environment's certificate issuer; TLS is not under test.
test.use({ ignoreHTTPSErrors: true });

test("the app opens on its heading", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle("Ta-Da tasks");
  await expect(page.getByRole("heading", { level: 1, name: "Ta-Da tasks" })).toBeVisible();
});

test.describe("west of UTC", () => {
  // A due date shown a day early only shows in a time zone behind UTC.
  test.use({ timezoneId: "America/New_York" });

  test("added tasks are still listed, in order and with their due date and tags, after a reload", { tag: "@D-1" }, async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("No tasks yet.")).toBeVisible();

    await addTask(page, { title: "Book the boiler service", dueDate: "2027-01-01", tags: "home, bills" });
    await addTask(page, { title: "Return library books" });
    await expectListed(page);

    await page.reload();

    await expectListed(page);
    await expect(page.getByText("No tasks yet.")).toBeHidden();
  });
});

async function addTask(page: Page, { title, dueDate, tags }: { title: string; dueDate?: string; tags?: string }) {
  await page.getByRole("textbox", { name: "Title", exact: true }).fill(title);
  if (dueDate) await page.getByLabel("Due date", { exact: true }).fill(dueDate);
  if (tags) await page.getByRole("textbox", { name: "Tags", exact: true }).fill(tags);
  await page.getByRole("button", { name: "Add task" }).click();
}

async function expectListed(page: Page) {
  const tasks = page.getByRole("list", { name: "Tasks" }).locator(":scope > li");
  await expect(tasks).toHaveCount(2);
  await expect(tasks.nth(0).getByText("Book the boiler service", { exact: true })).toBeVisible();
  await expect(tasks.nth(0).getByText("1 January 2027", { exact: true })).toBeVisible();
  await expect(tasks.nth(0).getByRole("list", { name: "Tags for Book the boiler service" }).getByRole("listitem")).toHaveText(["home", "bills"]);
  await expect(tasks.nth(1)).toHaveText("Return library books");
}
