import { expect, test } from "@playwright/test";
import { addTask, attachScreenshot, covers, expectNamesDay, inEachEngine, listedTasks, openApp } from "./support";

test(
  "TC-1 A task added with a title, a due date and two tags shows all three in the list",
  { tag: ["@R-2", "@AC-2"], annotation: [covers] },
  async ({ playwright }, testInfo) => {
    await inEachEngine(playwright, testInfo, async (page, engine) => {
      await openApp(page);
      await expect(page.getByText("No tasks yet.")).toBeVisible();

      await addTask(page, { title: "Book the boiler service", dueDate: "2027-03-15", tags: "home, bills" });

      const [task, ...others] = await listedTasks(page, 1);
      expect(others).toEqual([]);
      expect(task.title).toBe("Book the boiler service");
      expectNamesDay(task.due, "2027-03-15");
      expect(task.tags).toEqual(["home", "bills"]);
      await attachScreenshot(page, testInfo, `TC-1 expected result in ${engine.name}`);
    });
  },
);
