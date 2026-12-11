import { expect, test } from "@playwright/test";
import {
  addTask,
  attachScreenshot,
  covers,
  engines,
  expectNamesDay,
  inEachEngine,
  listedTasks,
  openApp,
  taskItems,
  withProfile,
} from "../../../test/coverage/e2e/support";

const level = { type: "level", description: "browser" };

test(
  "TC-2 A task added with exactly one tag shows that tag",
  { tag: ["@R-2", "@AC-2"], annotation: [covers, level] },
  async ({ playwright }, testInfo) => {
    await inEachEngine(playwright, testInfo, async (page, engine) => {
      await openApp(page);
      await expect(page.getByText("No tasks yet.")).toBeVisible();

      await addTask(page, { title: "Renew the car insurance", dueDate: "2027-05-28", tags: "car" });

      const [task] = await listedTasks(page, 1);
      expect(task.title).toBe("Renew the car insurance");
      expectNamesDay(task.due, "2027-05-28");
      expect(task.tags).toEqual(["car"]);
      await attachScreenshot(page, testInfo, `TC-2 expected result in ${engine.name}`);
    });
  },
);

test(
  "TC-3 A due date shows the same day in a browser set to a time zone west of UTC",
  { tag: ["@R-2", "@AC-2"], annotation: [covers, level] },
  async ({ playwright }, testInfo) => {
    await inEachEngine(
      playwright,
      testInfo,
      async (page, engine) => {
        await openApp(page);
        expect(await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone)).toBe("America/New_York");
        await expect(page.getByText("No tasks yet.")).toBeVisible();

        await addTask(page, { title: "Send new year cards", dueDate: "2027-01-01", tags: "family" });

        const [task] = await listedTasks(page, 1);
        expect(task.title).toBe("Send new year cards");
        expectNamesDay(task.due, "2027-01-01");
        expect(task.due).not.toMatch(/December|2026/);
        expect(task.tags).toEqual(["family"]);
        await attachScreenshot(page, testInfo, `TC-3 expected result in ${engine.name}`);
      },
      { timezoneId: "America/New_York" },
    );
  },
);

test(
  "TC-4 A task added with only a title appears in the list",
  { tag: ["@R-2", "@AC-3"], annotation: [covers, level] },
  async ({ playwright }, testInfo) => {
    await inEachEngine(playwright, testInfo, async (page, engine) => {
      await openApp(page);
      await expect(page.getByText("No tasks yet.")).toBeVisible();

      await addTask(page, { title: "Return library books" });

      const [task] = await listedTasks(page, 1);
      expect(task.title).toBe("Return library books");
      expect(task.due).toBeNull();
      expect(task.tags).toEqual([]);
      expect(task.text.trim()).toBe("Return library books");
      await expect(page.getByText(/Invalid Date|undefined|NaN/)).toHaveCount(0);
      await attachScreenshot(page, testInfo, `TC-4 expected result in ${engine.name}`);
    });
  },
);

test(
  "TC-5 A task with a title, due date and tags is still listed after a reload and after the browser is closed and reopened",
  { tag: ["@R-2", "@R-12", "@AC-1"], annotation: [covers, level] },
  async ({ playwright }, testInfo) => {
    const expectWindowCleaner = async (tasks: Awaited<ReturnType<typeof listedTasks>>) => {
      expect(tasks.map((task) => task.title)).toEqual(["Pay the window cleaner"]);
      expectNamesDay(tasks[0].due, "2027-06-19");
      expect(tasks[0].tags).toEqual(["home", "bills"]);
    };
    for (const engine of engines) {
      await test.step(engine.name, async () => {
        await withProfile(playwright, testInfo, engine, async (launch) => {
          const first = await launch();
          const page = await first.newPage();
          await openApp(page);
          await expect(page.getByText("No tasks yet.")).toBeVisible();
          await addTask(page, { title: "Pay the window cleaner", dueDate: "2027-06-19", tags: "home, bills" });
          await expectWindowCleaner(await listedTasks(page, 1));

          await page.reload();
          await expectWindowCleaner(await listedTasks(page, 1));
          await attachScreenshot(page, testInfo, `TC-5 after reload in ${engine.name}`);
          await first.close();

          const second = await launch();
          try {
            const reopened = await second.newPage();
            await openApp(reopened);
            await expectWindowCleaner(await listedTasks(reopened, 1));
            await attachScreenshot(reopened, testInfo, `TC-5 after browser reopened in ${engine.name}`);
          } finally {
            await second.close();
          }
        });
      });
    }
  },
);

test(
  "TC-6 Three tasks keep the same order after a reload",
  { tag: ["@R-12", "@AC-4"], annotation: [covers, level] },
  async ({ playwright }, testInfo) => {
    await inEachEngine(playwright, testInfo, async (page, engine) => {
      await openApp(page);
      await addTask(page, { title: "Book the boiler service", dueDate: "2027-03-15", tags: "home, bills" });
      await addTask(page, { title: "Return library books" });
      await addTask(page, { title: "Plan the birthday picnic", dueDate: "2027-04-22", tags: "family" });
      const noted = await listedTasks(page, 3);

      await page.reload();

      const listed = await listedTasks(page, 3);
      expect(listed).toEqual(noted);
      const byTitle = Object.fromEntries(listed.map((task) => [task.title, task]));
      expect(Object.keys(byTitle).sort()).toEqual(["Book the boiler service", "Plan the birthday picnic", "Return library books"]);
      expectNamesDay(byTitle["Book the boiler service"].due, "2027-03-15");
      expect(byTitle["Book the boiler service"].tags).toEqual(["home", "bills"]);
      expect(byTitle["Return library books"].due).toBeNull();
      expect(byTitle["Return library books"].tags).toEqual([]);
      expectNamesDay(byTitle["Plan the birthday picnic"].due, "2027-04-22");
      expect(byTitle["Plan the birthday picnic"].tags).toEqual(["family"]);
      await attachScreenshot(page, testInfo, `TC-6 expected result in ${engine.name}`);
    });
  },
);

test(
  "TC-7 A task added after a reload joins the earlier ones, and all keep their order after a second reload",
  { tag: ["@R-12", "@AC-4"], annotation: [covers, level] },
  async ({ playwright }, testInfo) => {
    await inEachEngine(playwright, testInfo, async (page, engine) => {
      await openApp(page);
      await addTask(page, { title: "Water the tomatoes" });
      await addTask(page, { title: "Clean the gutters" });
      await page.reload();
      expect((await listedTasks(page, 2)).map((task) => task.title).sort()).toEqual(["Clean the gutters", "Water the tomatoes"]);

      await addTask(page, { title: "Fix the shed door" });
      const noted = await listedTasks(page, 3);
      await page.reload();

      const listed = await listedTasks(page, 3);
      expect(listed).toEqual(noted);
      expect(listed.map((task) => task.title).sort()).toEqual(["Clean the gutters", "Fix the shed door", "Water the tomatoes"]);
      await attachScreenshot(page, testInfo, `TC-7 expected result in ${engine.name}`);
    });
  },
);

test(
  "TC-9 The list says there are no tasks yet in a browser that has never held one",
  { tag: ["@R-2", "@AC-6"], annotation: [covers, level] },
  async ({ playwright }, testInfo) => {
    await inEachEngine(playwright, testInfo, async (page, engine) => {
      await openApp(page);
      expect(await page.evaluate(() => localStorage.length)).toBe(0);

      await expect(page.getByText("No tasks yet.")).toBeVisible();
      await expect(page.getByRole("list", { name: "Tasks" })).toHaveCount(0);
      await expect(page.getByRole("listitem")).toHaveCount(0);
      await attachScreenshot(page, testInfo, `TC-9 expected result in ${engine.name}`);
    });
  },
);

test(
  "TC-10 The no-tasks message goes once a task is added",
  { tag: ["@R-2", "@AC-6"], annotation: [covers, level] },
  async ({ playwright }, testInfo) => {
    await inEachEngine(playwright, testInfo, async (page, engine) => {
      await openApp(page);
      await expect(page.getByText("No tasks yet.")).toBeVisible();

      await addTask(page, { title: "Buy stamps" });

      expect((await listedTasks(page, 1)).map((task) => task.title)).toEqual(["Buy stamps"]);
      await expect(page.getByText("No tasks yet.")).toHaveCount(0);
      await expect(page.getByText(/no tasks/i)).toHaveCount(0);
      await attachScreenshot(page, testInfo, `TC-10 expected result in ${engine.name}`);
    });
  },
);

test(
  "TC-11 Two tasks with the same title are both kept, in order, after a reload",
  { tag: ["@R-12", "@AC-4"], annotation: [covers, level] },
  async ({ playwright }, testInfo) => {
    await inEachEngine(playwright, testInfo, async (page, engine) => {
      await openApp(page);
      await addTask(page, { title: "Water the plants", tags: "garden" });
      await addTask(page, { title: "Water the plants", tags: "office" });
      const noted = await listedTasks(page, 2);
      expect(noted.map((task) => task.tags).sort()).toEqual([["garden"], ["office"]]);

      await page.reload();

      const listed = await listedTasks(page, 2);
      expect(listed).toEqual(noted);
      expect(listed.map((task) => task.title)).toEqual(["Water the plants", "Water the plants"]);
      await expect(taskItems(page)).toHaveCount(2);
      await attachScreenshot(page, testInfo, `TC-11 expected result in ${engine.name}`);
    });
  },
);
