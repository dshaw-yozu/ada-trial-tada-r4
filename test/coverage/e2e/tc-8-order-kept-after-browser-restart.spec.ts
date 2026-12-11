import { expect, test } from "@playwright/test";
import { addTask, attachScreenshot, covers, engines, expectNamesDay, listedTasks, openApp, withProfile } from "./support";

test(
  "TC-8 Three tasks keep the same order after the browser is closed and opened again",
  { tag: ["@R-12", "@AC-5"], annotation: [covers] },
  async ({ playwright }, testInfo) => {
    for (const engine of engines) {
      await test.step(engine.name, async () => {
        await withProfile(playwright, testInfo, engine, async (launch) => {
          const before = await launch();
          const page = await before.newPage();
          await openApp(page);
          await expect(page.getByText("No tasks yet.")).toBeVisible();
          await addTask(page, { title: "Book the boiler service", dueDate: "2027-03-15", tags: "home, bills" });
          await addTask(page, { title: "Return library books" });
          await addTask(page, { title: "Plan the birthday picnic", dueDate: "2027-04-22", tags: "family" });
          const noted = await listedTasks(page, 3);
          await before.close();

          const after = await launch();
          const reopened = await after.newPage();
          try {
            await openApp(reopened);
            const listed = await listedTasks(reopened, 3);

            expect(listed).toEqual(noted);
            const byTitle = Object.fromEntries(listed.map((task) => [task.title, task]));
            expect(Object.keys(byTitle).sort()).toEqual(["Book the boiler service", "Plan the birthday picnic", "Return library books"]);
            expectNamesDay(byTitle["Book the boiler service"].due, "2027-03-15");
            expect(byTitle["Book the boiler service"].tags).toEqual(["home", "bills"]);
            expect(byTitle["Return library books"].due).toBeNull();
            expect(byTitle["Return library books"].tags).toEqual([]);
            expectNamesDay(byTitle["Plan the birthday picnic"].due, "2027-04-22");
            expect(byTitle["Plan the birthday picnic"].tags).toEqual(["family"]);
            await attachScreenshot(reopened, testInfo, `TC-8 expected result in ${engine.name}`);
          } finally {
            await after.close();
          }
        });
      });
    }
  },
);
