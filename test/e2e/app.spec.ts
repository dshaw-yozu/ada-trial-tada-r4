import { expect, test } from "@playwright/test";

test("the app opens on its heading", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle("Starter app");
  await expect(page.getByRole("heading", { level: 1, name: "Starter app" })).toBeVisible();
});
