import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { App } from "../../src/App";

test("the app shows its name as the page's heading", () => {
  render(<App />);

  expect(screen.getByRole("heading", { level: 1, name: "Starter app" })).toBeDefined();
});
