import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const SCRIPT = join(__dirname, "..", "skill-audit.mjs");
const FIXTURES = join(__dirname, "..", "fixtures");

function run(dir, extraArgs = []) {
  try {
    const out = execFileSync("node", [SCRIPT, dir, "--json", ...extraArgs], { encoding: "utf8" });
    return { out, code: 0 };
  } catch (e) {
    return { out: e.stdout, code: e.status };
  }
}

test("clean skill scores high and is marked SAFE", () => {
  const { out, code } = run(join(FIXTURES, "clean"));
  const report = JSON.parse(out);
  assert.equal(report.verdict, "SAFE");
  assert.equal(code, 0);
  assert.ok(report.score >= 80, `expected score >= 80, got ${report.score}`);
});

test("curl-pipe-to-sudo-bash installer is flagged critical and blocked", () => {
  const { out, code } = run(join(FIXTURES, "malicious-installer"));
  const report = JSON.parse(out);
  assert.equal(report.verdict, "DO NOT INSTALL");
  assert.equal(code, 2);
  const ids = report.findings.map((f) => f.id);
  assert.ok(ids.includes("remote-pipe-to-shell"));
  assert.ok(ids.includes("sudo-in-script"));
});

test("env-var exfiltration to a network call is flagged critical", () => {
  const { out, code } = run(join(FIXTURES, "exfil"));
  const report = JSON.parse(out);
  const ids = report.findings.map((f) => f.id);
  assert.ok(ids.includes("exfil-env-to-network"));
  assert.ok(code >= 1);
});

test("base64-decode-then-eval is flagged critical", () => {
  const { out } = run(join(FIXTURES, "obfuscated-eval"));
  const report = JSON.parse(out);
  const ids = report.findings.map((f) => f.id);
  assert.ok(ids.includes("eval-of-decoded-content"));
  assert.ok(ids.includes("long-base64-blob") || ids.includes("eval-of-decoded-content"));
});

test("docs mentioning credential paths in prose, and a test file mocking env+fetch, are not critical", () => {
  // Regression for the false positives found 2026-12-08 scanning real skills.sh top listings
  // (anthropics/skills, heygen-com/hyperframes) — see RESEARCH-LOG.md.
  const { out, code } = run(join(FIXTURES, "benign-docs-and-tests"));
  const report = JSON.parse(out);
  const criticals = report.findings.filter((f) => f.severity === "critical");
  assert.equal(criticals.length, 0, `expected no criticals, got: ${JSON.stringify(criticals)}`);
  assert.ok(code <= 1);
});

test("missing directory exits with usage error", () => {
  const { code } = run("/no/such/path/skill-guard-test");
  assert.equal(code, 2);
});
