import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const app = JSON.parse(readFileSync("package.json", "utf8"));

it("rejects an unreviewed install script even without lock metadata", () => {
  const dir = mkdtempSync(join(tmpdir(), "safe-install-"));
  const npm = (...args: string[]) =>
    spawnSync(process.execPath, [process.env.npm_execpath!, ...args], {
      cwd: dir,
      encoding: "utf8",
      env: { ...process.env, npm_config_offline: "true" },
    });
  try {
    mkdirSync(join(dir, "dep"));
    writeFileSync(
      join(dir, "dep/package.json"),
      JSON.stringify({
        name: "unreviewed-fixture",
        version: "1.0.0",
        scripts: {
          postinstall: "node -e \"require('fs').writeFileSync('ran', '')\"",
        },
      }),
    );
    copyFileSync(".npmrc", join(dir, ".npmrc"));
    mkdirSync(join(dir, "scripts"));
    copyFileSync(
      "scripts/check-install-scripts.mjs",
      join(dir, "scripts/check-install-scripts.mjs"),
    );
    const spec = "file:unreviewed-fixture-1.0.0.tgz";
    const project = {
      name: "fixture-app",
      version: "1.0.0",
      scripts: {
        "safe-install": app.scripts["safe-install"],
        "check:install-scripts": app.scripts["check:install-scripts"],
      },
      dependencies: { "unreviewed-fixture": spec },
    };
    const manifest = join(dir, "package.json");
    writeFileSync(manifest, JSON.stringify(project));
    expect(npm("pack", "./dep", "--ignore-scripts").status).toBe(0);
    expect(
      npm("install", "--package-lock-only", "--ignore-scripts").status,
    ).toBe(0);
    const lockPath = join(dir, "package-lock.json");
    const lock = JSON.parse(readFileSync(lockPath, "utf8"));
    delete lock.packages["node_modules/unreviewed-fixture"].hasInstallScript;
    writeFileSync(lockPath, JSON.stringify(lock));

    const marker = join(dir, "node_modules/unreviewed-fixture/ran");
    const pending = npm("run", "safe-install");
    expect(pending.status).toBe(1);
    expect(pending.stderr).toContain("unreviewed-fixture");
    expect(existsSync(marker)).toBe(false);

    expect(npm("install-scripts", "deny", "unreviewed-fixture").status).toBe(0);
    const denied = npm("run", "safe-install");
    expect(denied.status).toBe(0);
    expect(existsSync(marker)).toBe(false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}, 15000);
