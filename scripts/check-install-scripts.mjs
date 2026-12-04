import { deepStrictEqual } from "node:assert";
import { execFileSync } from "node:child_process";
import { rmSync } from "node:fs";

// Read the installed manifests even if the hidden lock omits install hooks.
rmSync("node_modules/.package-lock.json", { force: true });
const report = execFileSync(
  process.execPath,
  [
    process.env.npm_execpath,
    "install-scripts",
    "ls",
    "--json",
    "--no-dangerously-allow-all-scripts",
  ],
  { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] },
);

// npm exits successfully even when it lists unreviewed packages.
deepStrictEqual(JSON.parse(report), { allowScripts: [] });
