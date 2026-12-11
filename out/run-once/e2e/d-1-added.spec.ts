import { expect, test } from "@playwright/test";
import { addTask, attachScreenshot, covers, inEachEngine, listedTasks, openApp } from "../../../test/coverage/e2e/support";

const level = { type: "level", description: "browser" };
const scenario = (added: string, given: string, when: string, then: string) => [
  { type: "added", description: added },
  { type: "given", description: given },
  { type: "when", description: when },
  { type: "then", description: then },
];

test(
  "TC-12 Tasks added in two tabs open at once are both kept",
  {
    tag: ["@R-12", "@AC-4"],
    annotation: [
      covers,
      level,
      ...scenario(
        "Review comment C-1 found a second tab could overwrite the first tab's task; Build fixed it, and only a real browser with two tabs shows the fix works.",
        "The user has the app open in two tabs of the same browser, with no tasks yet.",
        "They add Buy stamps in the first tab, then Fix the shed door in the second tab, then reload the first tab.",
        "Both tasks are listed in the first tab after the reload, and in the second tab once it has added its task.",
      ),
    ],
  },
  async ({ playwright }, testInfo) => {
    await inEachEngine(playwright, testInfo, async (first, engine) => {
      const second = await first.context().newPage();
      await openApp(first);
      await openApp(second);
      await expect(second.getByText("No tasks yet.")).toBeVisible();

      await addTask(first, { title: "Buy stamps" });
      await listedTasks(first, 1);
      await addTask(second, { title: "Fix the shed door" });

      expect((await listedTasks(second, 2)).map((task) => task.title).sort()).toEqual(["Buy stamps", "Fix the shed door"]);
      await first.reload();
      expect((await listedTasks(first, 2)).map((task) => task.title).sort()).toEqual(["Buy stamps", "Fix the shed door"]);
      await attachScreenshot(first, testInfo, `TC-12 first tab after reload in ${engine.name}`);
    });
  },
);

test(
  "TC-13 A task added when the browser's storage is full is listed or the user is told it was not saved",
  {
    tag: ["@R-12", "@AC-1"],
    annotation: [
      covers,
      level,
      ...scenario(
        "Review comment C-2 found that a failed save is not caught; a user would notice a task that silently fails to add.",
        "The app is open and the browser's storage for the app's site is full.",
        "The user adds a task titled Buy stamps.",
        "Either Buy stamps is listed, or the page tells the user the task could not be saved; the form does not just sit there with no response.",
      ),
    ],
  },
  async ({ playwright }, testInfo) => {
    await inEachEngine(playwright, testInfo, async (page, engine) => {
      await openApp(page);
      await expect(page.getByText("No tasks yet.")).toBeVisible();
      // Fill the site's storage with other data until no more fits, as another feature or old data could.
      const filled = await page.evaluate(() => {
        let size = 1 << 20;
        let index = 0;
        while (size >= 1) {
          try {
            localStorage.setItem(`filler-${index++}`, "x".repeat(size));
          } catch {
            size = Math.floor(size / 2);
          }
        }
        try {
          localStorage.setItem("probe", "x".repeat(64));
          localStorage.removeItem("probe");
          return false;
        } catch {
          return true;
        }
      });
      expect(filled, "storage is full").toBe(true);

      await addTask(page, { title: "Buy stamps" });

      const listed = page.getByRole("list", { name: "Tasks" }).getByText("Buy stamps", { exact: true });
      const told = page.getByText(/could not|couldn.t|not saved|storage is full|failed/i);
      // Soft, so each engine reports its own result.
      await expect.soft(listed.or(told).first()).toBeVisible({ timeout: 5000 });
      await attachScreenshot(page, testInfo, `TC-13 after adding with full storage in ${engine.name}`);
    });
  },
);

test(
  "TC-14 A title of only spaces adds no task",
  {
    tag: ["@R-2", "@AC-3"],
    annotation: [
      covers,
      level,
      ...scenario(
        "The design left a blank title untested as a gap; R-2 says a task has a title, so no blank task should appear, and a person should rule on what the user is told.",
        "The app is open in a browser with no tasks yet.",
        "The user submits the form first with an empty title, then with a title of three spaces and a due date and tag.",
        "No task is added either time, and the list still says there are no tasks yet.",
      ),
    ],
  },
  async ({ playwright }, testInfo) => {
    await inEachEngine(playwright, testInfo, async (page, engine) => {
      await openApp(page);
      const title = page.getByRole("textbox", { name: "Title", exact: true });

      await page.getByRole("button", { name: "Add task" }).click();
      expect(await title.evaluate((input: HTMLInputElement) => input.validationMessage)).not.toBe("");

      await addTask(page, { title: "   ", dueDate: "2027-03-15", tags: "home" });

      await expect(page.getByText("No tasks yet.")).toBeVisible();
      await expect(page.getByRole("list", { name: "Tasks" })).toHaveCount(0);
      expect(await page.evaluate(() => localStorage.getItem("ta-da.tasks"))).toBeNull();
      await attachScreenshot(page, testInfo, `TC-14 after a blank title in ${engine.name}`);
    });
  },
);

test(
  "TC-15 Pressing Enter in the title field adds the task and clears the form for the next one",
  {
    tag: ["@R-2", "@AC-3"],
    annotation: [
      covers,
      level,
      ...scenario(
        "Users naturally press Enter to add a task and then type the next one; the design drives only the button.",
        "The app is open in a browser with no tasks yet.",
        "The user types Buy stamps in the title field and presses Enter, then types Water the tomatoes and presses Enter.",
        "Both tasks are listed and the title, due date and tags fields are empty again.",
      ),
    ],
  },
  async ({ playwright }, testInfo) => {
    await inEachEngine(playwright, testInfo, async (page, engine) => {
      await openApp(page);
      const title = page.getByRole("textbox", { name: "Title", exact: true });

      await title.fill("Buy stamps");
      await title.press("Enter");
      await listedTasks(page, 1);
      await expect(title).toHaveValue("");
      await title.fill("Water the tomatoes");
      await title.press("Enter");

      expect((await listedTasks(page, 2)).map((task) => task.title).sort()).toEqual(["Buy stamps", "Water the tomatoes"]);
      await expect(title).toHaveValue("");
      await expect(page.getByLabel("Due date", { exact: true })).toHaveValue("");
      await expect(page.getByRole("textbox", { name: "Tags", exact: true })).toHaveValue("");
      await attachScreenshot(page, testInfo, `TC-15 expected result in ${engine.name}`);
    });
  },
);
