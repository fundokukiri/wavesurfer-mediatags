// The heart must sit at the right edge of every row: an add used to push it
// left, and the reserved delete slot then pushed it again. The per-track delete
// only appears while a folder is filtered, so nothing here may show it.
import { chromium } from "playwright";
import { join } from "node:path";
import { startServer } from "./server.mjs";

const ROOT = new URL("..", import.meta.url).pathname;
const { server, base } = await startServer(ROOT);
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));

await page.goto(base);
await page.waitForSelector(".tbody-playlist", { timeout: 20000 });
await page.waitForTimeout(1500);

const hearts = () =>
  page.evaluate(() =>
    [...document.querySelectorAll(".tbody-playlist")].map((row) =>
      Math.round(row.querySelector(".p-heart").getBoundingClientRect().right)
    )
  );

const before = await hearts();

// One file-picker add, the same path the "+" button uses.
await page.setInputFiles("#local-files", join(ROOT, "audio/Đừng Lo Anh Đợi Mà.mp3"));
await page.waitForTimeout(2500);
const after = await hearts();

const rows = await page.evaluate(() => document.querySelectorAll(".tbody-playlist").length);
const unique = new Set(after);
const added = after.length > before.length;
const aligned = unique.size === 1;
// No folder is filtered here, so no row may offer the per-track delete.
const shownRemove = await page.evaluate(
  () =>
    [...document.querySelectorAll(".tbody-playlist .p-remove")].filter(
      (b) => getComputedStyle(b).display !== "none"
    ).length
);

console.log(`${added ? "PASS" : "FAIL"}  a file add appends a row (${before.length} -> ${after.length})`);
console.log(`${aligned ? "PASS" : "FAIL"}  hearts share one x for all ${rows} rows: ${[...unique].join(", ")}`);
console.log(`${shownRemove === 0 ? "PASS" : "FAIL"}  no delete button without a folder filter (${shownRemove})`);
console.log(`${errors.length === 0 ? "PASS" : "FAIL"}  no page errors${errors.length ? `: ${errors.join(" | ")}` : ""}`);

await browser.close();
server.close();
process.exit(
  added && aligned && shownRemove === 0 && errors.length === 0 ? 0 : 1
);
