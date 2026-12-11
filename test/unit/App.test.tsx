import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { App } from "../../src/App";
import { STORAGE_KEY, saveTasks } from "../../src/tasks";

beforeEach(() => localStorage.clear());

function addTask(
  { title, dueDate = "", tags = "" }: { title: string; dueDate?: string; tags?: string },
  page: ReturnType<typeof within> = screen,
) {
  fireEvent.change(page.getByLabelText("Title"), { target: { value: title } });
  fireEvent.change(page.getByLabelText("Due date"), { target: { value: dueDate } });
  fireEvent.change(page.getByLabelText("Tags"), { target: { value: tags } });
  fireEvent.submit(page.getByRole("form", { name: "Add a task" }));
}

function listedTitles() {
  return within(screen.getByRole("list", { name: "Tasks" }))
    .getAllByRole("listitem")
    .filter((item) => item.parentElement?.getAttribute("aria-label") === "Tasks")
    .map((item) => item.querySelector("span")?.textContent);
}

test("the app shows its name as the page's heading", () => {
  render(<App />);

  expect(screen.getByRole("heading", { level: 1, name: "Ta-Da tasks" })).toBeDefined();
});

test("the list says there are no tasks yet when none are stored", () => {
  render(<App />);

  expect(screen.getByText("No tasks yet.")).toBeDefined();
  expect(screen.queryByRole("list", { name: "Tasks" })).toBeNull();
});

test("a task added with a title, due date and tags is listed with all three", () => {
  render(<App />);

  addTask({ title: "Book the boiler service", dueDate: "2027-03-15", tags: "home, bills" });

  const item = within(screen.getByRole("list", { name: "Tasks" })).getByText("Book the boiler service").closest("li")!;
  expect(within(item).getByText("15 March 2027").getAttribute("datetime")).toBe("2027-03-15");
  const tags = within(item).getByRole("list", { name: "Tags for Book the boiler service" });
  expect(within(tags).getAllByRole("listitem").map((tag) => tag.textContent)).toEqual(["home", "bills"]);
  expect(screen.queryByText("No tasks yet.")).toBeNull();
});

test("a task added with only a title is listed with no due date and no tags", () => {
  render(<App />);

  addTask({ title: "Return library books" });

  const item = within(screen.getByRole("list", { name: "Tasks" })).getByText("Return library books").closest("li")!;
  expect(item.querySelector("time")).toBeNull();
  expect(within(item).queryByRole("list", { name: /^Tags for / })).toBeNull();
  expect(item.textContent).toBe("Return library books");
});

test("a blank title adds no task", () => {
  render(<App />);

  addTask({ title: "   ", dueDate: "2027-03-15", tags: "home" });

  expect(screen.getByText("No tasks yet.")).toBeDefined();
  expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
});

test("adding a task clears the form for the next one", () => {
  render(<App />);

  addTask({ title: "Book the boiler service", dueDate: "2027-03-15", tags: "home" });

  expect((screen.getByLabelText("Title") as HTMLInputElement).value).toBe("");
  expect((screen.getByLabelText("Due date") as HTMLInputElement).value).toBe("");
  expect((screen.getByLabelText("Tags") as HTMLInputElement).value).toBe("");
});

test("added tasks are stored and listed again in the same order when the app opens again", () => {
  const { unmount } = render(<App />);
  addTask({ title: "Book the boiler service", dueDate: "2027-03-15", tags: "home, bills" });
  addTask({ title: "Return library books" });
  addTask({ title: "Plan the birthday picnic", dueDate: "2027-04-22", tags: "family" });
  unmount();

  render(<App />);

  expect(listedTitles()).toEqual(["Book the boiler service", "Return library books", "Plan the birthday picnic"]);
  expect(screen.getByText("22 April 2027")).toBeDefined();
});

test("a task added after the app opens again joins the stored ones at the end", () => {
  saveTasks([
    { title: "Water the tomatoes", tags: [] },
    { title: "Clean the gutters", tags: [] },
  ]);
  const { unmount } = render(<App />);

  addTask({ title: "Fix the shed door" });
  unmount();
  render(<App />);

  expect(listedTitles()).toEqual(["Water the tomatoes", "Clean the gutters", "Fix the shed door"]);
});

test("two tasks with the same title are both listed with their own tags", () => {
  const { unmount } = render(<App />);
  addTask({ title: "Water the plants", tags: "garden" });
  addTask({ title: "Water the plants", tags: "office" });
  unmount();

  render(<App />);

  const items = within(screen.getByRole("list", { name: "Tasks" })).getAllByText("Water the plants");
  expect(items.map((title) => within(title.closest("li")!).getByRole("listitem").textContent)).toEqual([
    "garden",
    "office",
  ]);
});

test("tasks added in two pages open at once are both kept", () => {
  const first = render(<App />);
  const second = render(<App />);

  addTask({ title: "Buy stamps" }, within(first.container));
  addTask({ title: "Fix the shed door" }, within(second.container));

  expect(within(second.container).getAllByText(/^(Buy stamps|Fix the shed door)$/).map((title) => title.textContent)).toEqual(
    ["Buy stamps", "Fix the shed door"],
  );
  first.unmount();
  second.unmount();

  render(<App />);

  expect(listedTitles()).toEqual(["Buy stamps", "Fix the shed door"]);
});

test("a task added when storage is full is listed and the page says it was not saved", () => {
  render(<App />);
  const full = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("storage is full", "QuotaExceededError");
  });

  try {
    addTask({ title: "Buy stamps" });
  } finally {
    full.mockRestore();
  }

  expect(listedTitles()).toEqual(["Buy stamps"]);
  expect(screen.getByRole("alert").textContent).toBe(
    "Buy stamps could not be saved in this browser's storage, so it will be gone after a reload.",
  );
  expect((screen.getByLabelText("Title") as HTMLInputElement).value).toBe("");
  expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
});

test("the not-saved message goes once a later task is saved", () => {
  render(<App />);
  const full = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("storage is full", "QuotaExceededError");
  });
  try {
    addTask({ title: "Buy stamps" });
  } finally {
    full.mockRestore();
  }

  addTask({ title: "Fix the shed door" });

  expect(screen.queryByRole("alert")).toBeNull();
  expect(listedTitles()).toEqual(["Fix the shed door"]);
});
