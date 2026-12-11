import { expect, test } from "@playwright/test";
import {
  addTask,
  covers,
  engines,
  expectNamesDay,
  listedTasks,
  openApp,
  withProfile,
  type NewTask,
} from "../../../test/coverage/e2e/support";

test.use({ video: "on" });

const boiler = { title: "Book the boiler service", dueDate: "2027-03-15", tags: "home, bills" };
const library = { title: "Return library books" };
const picnic = { title: "Plan the birthday picnic", dueDate: "2027-04-22", tags: "family" };
const windowCleaner = { title: "Pay the window cleaner", dueDate: "2027-06-19", tags: "home, bills" };

test("walkthrough D-1", { tag: ["@R-2", "@R-12", "@AC-1", "@AC-2", "@AC-3", "@AC-4", "@AC-5", "@AC-6"], annotation: [covers] }, async ({ page, playwright }, testInfo) => {
  const began = Date.now();
  const show = async (criterion: string, testCase: string, body: () => Promise<Buffer>) => {
    const start = Date.now() - began;
    const evidence = await body();
    testInfo.annotations.push({ type: "mark", description: `${criterion} ${testCase} ${start}-${Date.now() - began}` });
    await testInfo.attach(criterion, { body: evidence, contentType: "image/png" });
  };

  // The browser restart runs in its own profile kept on disk; the recorded page then shows what the reopened browser shows.
  const afterRestart = async (tasks: NewTask[], caption: string) => {
    let shot = Buffer.alloc(0);
    let before: Awaited<ReturnType<typeof listedTasks>> = [];
    let after: Awaited<ReturnType<typeof listedTasks>> = [];
    await withProfile(playwright, testInfo, engines[0], async (launch) => {
      const first = await launch();
      const tab = await first.newPage();
      await openApp(tab);
      for (const task of tasks) await addTask(tab, task);
      before = await listedTasks(tab, tasks.length);
      await first.close();
      const second = await launch();
      const reopened = await second.newPage();
      await openApp(reopened);
      after = await listedTasks(reopened, tasks.length);
      shot = await reopened.screenshot({ fullPage: true });
      await second.close();
    });
    expect(after).toEqual(before);
    await page.setContent(
      `<h1 style="font:20px sans-serif">${caption}</h1><img alt="Reopened browser" style="border:2px solid #444;max-width:95%" src="data:image/png;base64,${shot.toString("base64")}">`,
    );
    await expect(page.getByRole("img", { name: "Reopened browser" })).toBeVisible();
    // Holds the frame long enough for a person watching the video to read it.
    await page.waitForTimeout(2000);
    return { shot, after };
  };

  await show("AC-6", "TC-9", async () => {
    await openApp(page);
    await expect(page.getByText("No tasks yet.")).toBeVisible();
    return page.screenshot({ fullPage: true });
  });

  await show("AC-3", "TC-4", async () => {
    await addTask(page, library);
    const [task] = await listedTasks(page, 1);
    expect(task).toMatchObject({ title: "Return library books", due: null, tags: [] });
    return page.screenshot({ fullPage: true });
  });

  await show("AC-2", "TC-1", async () => {
    await addTask(page, boiler);
    const task = (await listedTasks(page, 2)).find((listed) => listed.title === "Book the boiler service");
    expectNamesDay(task!.due, "2027-03-15");
    expect(task!.tags).toEqual(["home", "bills"]);
    return page.screenshot({ fullPage: true });
  });

  await show("AC-1", "TC-5", async () => {
    await addTask(page, windowCleaner);
    await listedTasks(page, 3);
    await page.reload();
    const kept = (await listedTasks(page, 3)).find((listed) => listed.title === "Pay the window cleaner");
    expectNamesDay(kept!.due, "2027-06-19");
    expect(kept!.tags).toEqual(["home", "bills"]);
    const { shot, after } = await afterRestart([windowCleaner], "Chromium closed and opened again: Pay the window cleaner is still listed");
    expect(after.map((task) => task.title)).toEqual(["Pay the window cleaner"]);
    await openApp(page);
    return shot;
  });

  await show("AC-4", "TC-6", async () => {
    await addTask(page, picnic);
    const noted = await listedTasks(page, 4);
    await page.reload();
    expect(await listedTasks(page, 4)).toEqual(noted);
    return page.screenshot({ fullPage: true });
  });

  await show("AC-5", "TC-8", async () => {
    const { shot, after } = await afterRestart([boiler, library, picnic], "Chromium closed and opened again: the three tasks keep their order");
    expect(after.map((task) => task.title).sort()).toEqual(["Book the boiler service", "Plan the birthday picnic", "Return library books"]);
    return shot;
  });
});
