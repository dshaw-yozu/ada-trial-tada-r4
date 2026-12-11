import path from "node:path";
import { defineConfig } from "@playwright/test";
import suite1 from "../playwright.config";

const addresses = {"head":"HEAD_URL","pre-change":"PRE_CHANGE_URL"};
const apps = Object.fromEntries(Object.entries(addresses).filter(([, variable]) => process.env[variable]).map(([name, variable]) => [name, process.env[variable]]));
if (!apps["head"]) throw new Error("HEAD_URL isn't set, so this run has no app to test: Ada gives a run in a QA environment its apps' addresses");
const ownTests = ["**/test/coverage/**/*.@(spec|test).?(c|m)[jt]s?(x)","**/out/run-once/**/*.@(spec|test).?(c|m)[jt]s?(x)"];
const suites = [{ folder: "..", config: suite1 }];
const within = (folder, dir = ".") => (path.isAbsolute(dir) ? dir : path.join(folder, dir));
const suiteProjects = suites.flatMap(({ folder, config }) => (config.projects ?? [{}]).map((project) => ({
  testDir: within(folder, project.testDir ?? config.testDir), testMatch: project.testMatch ?? config.testMatch,
  testIgnore: [project.testIgnore ?? config.testIgnore ?? [], ownTests].flat(), timeout: project.timeout ?? config.timeout,
  expect: { ...config.expect, ...project.expect }, use: { ...config.use, ...project.use } })));

export default defineConfig({
  testDir: "..",
  retries: 1,
  outputDir: "../out/test-results/",
  reporter: [["list"], ["json", { outputFile: "playwright-report.json" }]],
  projects: Object.entries(apps).flatMap(([name, baseURL]) => [
    { name, testMatch: ownTests, use: { baseURL } },
    ...suiteProjects.map((project) => ({ ...project, name, use: { ...project.use, baseURL } }))
  ])
});
