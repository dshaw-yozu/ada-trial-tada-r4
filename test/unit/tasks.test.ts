import { beforeEach, describe, expect, test, vi } from "vitest";
import { STORAGE_KEY, appendTask, createTask, formatDueDate, loadTasks, parseTags, saveTasks, type Task } from "../../src/tasks";

beforeEach(() => localStorage.clear());

describe("loadTasks and saveTasks", () => {
  test("nothing stored loads as an empty list", () => {
    expect(loadTasks()).toEqual([]);
  });

  test("saved tasks load back with every field, in the same order", () => {
    const tasks: Task[] = [
      { title: "Book the boiler service", dueDate: "2027-03-15", tags: ["home", "bills"] },
      { title: "Return library books", tags: [] },
      { title: "Plan the birthday picnic", dueDate: "2027-04-22", tags: ["family"] },
    ];

    saveTasks(tasks);

    expect(loadTasks()).toEqual(tasks);
  });

  test("two tasks with the same title are both kept", () => {
    const tasks: Task[] = [
      { title: "Water the plants", tags: ["garden"] },
      { title: "Water the plants", tags: ["office"] },
    ];

    saveTasks(tasks);

    expect(loadTasks()).toEqual(tasks);
  });

  test("stored data that is not JSON loads as an empty list", () => {
    localStorage.setItem(STORAGE_KEY, "{not json");

    expect(loadTasks()).toEqual([]);
  });

  test("stored JSON that is not a list loads as an empty list", () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ title: "Buy stamps", tags: [] }));

    expect(loadTasks()).toEqual([]);
  });

  test("stored entries that are not tasks are skipped and the rest kept in order", () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([
        { title: "Buy stamps", tags: [] },
        null,
        { title: "", tags: [] },
        { title: "Fix the shed door", tags: "garden" },
        { title: "Clean the gutters", dueDate: "2027-02-30", tags: [] },
        { title: "Water the tomatoes", dueDate: "2027-05-01", tags: ["garden"] },
      ]),
    );

    expect(loadTasks()).toEqual([
      { title: "Buy stamps", tags: [] },
      { title: "Water the tomatoes", dueDate: "2027-05-01", tags: ["garden"] },
    ]);
  });

  test("a storage that cannot be read loads as an empty list", () => {
    const failing = {
      getItem: () => {
        throw new Error("storage is unavailable");
      },
    } as unknown as Storage;

    expect(loadTasks(failing)).toEqual([]);
  });

  test("a browser that blocks its storage loads an empty list and saves nothing", () => {
    const blocked = vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new DOMException("storage is blocked", "SecurityError");
    });

    try {
      expect(loadTasks()).toEqual([]);
      expect(saveTasks([{ title: "Buy stamps", tags: [] }])).toBe(false);
    } finally {
      blocked.mockRestore();
    }
  });

  test("no storage at all loads as an empty list and saves nothing", () => {
    expect(loadTasks(null)).toEqual([]);
    expect(saveTasks([{ title: "Buy stamps", tags: [] }], null)).toBe(false);
  });

  test("saving says whether the tasks were saved", () => {
    expect(saveTasks([{ title: "Buy stamps", tags: [] }])).toBe(true);
  });

  test("a storage that refuses the write saves nothing and does not throw", () => {
    const full = {
      setItem: () => {
        throw new DOMException("storage is full", "QuotaExceededError");
      },
    } as unknown as Storage;

    expect(saveTasks([{ title: "Buy stamps", tags: [] }], full)).toBe(false);
  });
});

describe("appendTask", () => {
  test("adds the task at the end of the stored list and saves it", () => {
    saveTasks([{ title: "Water the tomatoes", tags: [] }]);

    const { tasks: next, saved } = appendTask([{ title: "Water the tomatoes", tags: [] }], {
      title: "Fix the shed door",
      tags: ["garden"],
    });

    expect(next).toEqual([
      { title: "Water the tomatoes", tags: [] },
      { title: "Fix the shed door", tags: ["garden"] },
    ]);
    expect(saved).toBe(true);
    expect(loadTasks()).toEqual(next);
  });

  test("keeps tasks another tab saved after this one loaded", () => {
    const shown = loadTasks();
    saveTasks([{ title: "Buy stamps", tags: [] }]);

    expect(appendTask(shown, { title: "Fix the shed door", tags: [] }).tasks).toEqual([
      { title: "Buy stamps", tags: [] },
      { title: "Fix the shed door", tags: [] },
    ]);
    expect(loadTasks()).toEqual([
      { title: "Buy stamps", tags: [] },
      { title: "Fix the shed door", tags: [] },
    ]);
  });

  test("into empty storage makes a list of one", () => {
    expect(appendTask([], { title: "Buy stamps", tags: [] }).tasks).toEqual([{ title: "Buy stamps", tags: [] }]);
    expect(loadTasks()).toEqual([{ title: "Buy stamps", tags: [] }]);
  });

  test("stored data that is not JSON is replaced by a list of the new task", () => {
    localStorage.setItem(STORAGE_KEY, "{not json");

    expect(appendTask([], { title: "Buy stamps", tags: [] }).tasks).toEqual([{ title: "Buy stamps", tags: [] }]);
    expect(loadTasks()).toEqual([{ title: "Buy stamps", tags: [] }]);
  });

  test("with no storage at all, adds to the tasks shown and says it was not saved", () => {
    expect(appendTask([{ title: "Water the tomatoes", tags: [] }], { title: "Buy stamps", tags: [] }, null)).toEqual({
      tasks: [
        { title: "Water the tomatoes", tags: [] },
        { title: "Buy stamps", tags: [] },
      ],
      saved: false,
    });
  });

  test("with a storage that cannot be read, adds to the tasks shown", () => {
    const saved: string[] = [];
    const unreadable = {
      getItem: () => {
        throw new Error("storage is unavailable");
      },
      setItem: (_key: string, value: string) => saved.push(value),
    } as unknown as Storage;

    const next = appendTask([{ title: "Water the tomatoes", tags: [] }], { title: "Buy stamps", tags: [] }, unreadable);

    expect(next).toEqual({
      tasks: [
        { title: "Water the tomatoes", tags: [] },
        { title: "Buy stamps", tags: [] },
      ],
      saved: true,
    });
    expect(saved).toEqual([JSON.stringify(next.tasks)]);
  });

  test("with a storage that is full, adds to the tasks shown, says it was not saved and keeps what was stored", () => {
    saveTasks([{ title: "Water the tomatoes", tags: [] }]);
    const full = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("storage is full", "QuotaExceededError");
    });

    try {
      expect(appendTask([{ title: "Clean the gutters", tags: [] }], { title: "Buy stamps", tags: [] })).toEqual({
        tasks: [
          { title: "Clean the gutters", tags: [] },
          { title: "Buy stamps", tags: [] },
        ],
        saved: false,
      });
    } finally {
      full.mockRestore();
    }
    expect(loadTasks()).toEqual([{ title: "Water the tomatoes", tags: [] }]);
  });
});

describe("createTask", () => {
  test("keeps the title, due date and tags", () => {
    expect(createTask("Book the boiler service", "2027-03-15", "home, bills")).toEqual({
      title: "Book the boiler service",
      dueDate: "2027-03-15",
      tags: ["home", "bills"],
    });
  });

  test("a title alone makes a task with no due date and no tags", () => {
    expect(createTask("Return library books", "", "")).toEqual({ title: "Return library books", tags: [] });
  });

  test("trims the title", () => {
    expect(createTask("  Buy stamps  ", "", "")?.title).toBe("Buy stamps");
  });

  test.each(["", "   "])("a blank title %j makes no task", (title) => {
    expect(createTask(title, "2027-03-15", "home")).toBeNull();
  });

  test("a due date that is not a calendar day is left out", () => {
    expect(createTask("Buy stamps", "2027-13-01", "")).toEqual({ title: "Buy stamps", tags: [] });
  });
});

describe("parseTags", () => {
  test("splits on commas and trims each tag", () => {
    expect(parseTags(" home ,bills,  family")).toEqual(["home", "bills", "family"]);
  });

  test("one tag", () => {
    expect(parseTags("car")).toEqual(["car"]);
  });

  test("drops empty tags", () => {
    expect(parseTags(", home,, ,")).toEqual(["home"]);
  });

  test("keeps a repeated tag once", () => {
    expect(parseTags("home, bills, home")).toEqual(["home", "bills"]);
  });

  test("no text gives no tags", () => {
    expect(parseTags("")).toEqual([]);
  });
});

describe("formatDueDate", () => {
  test("shows the day, month name and year", () => {
    expect(formatDueDate("2027-03-15")).toBe("15 March 2027");
  });

  test("keeps the first day of a year in that year", () => {
    expect(formatDueDate("2027-01-01")).toBe("1 January 2027");
  });

  test("shows a value that is not a date as it is", () => {
    expect(formatDueDate("soon")).toBe("soon");
  });
});
