#!/usr/bin/env node
// skill-audit: static security scan for an agent skill / plugin folder, before you install it.
// Zero dependencies (Node 18+ built-ins only). See README.md for the offer this backs.
//
// Usage:
//   node skill-audit.mjs <dir> [--json] [--check-deps] [--no-gitleaks]
//
// Exit codes (for CI / scripted gating): 0 = safe, 1 = review, 2 = do-not-install.

import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, relative, extname } from "node:path";
import { execSync } from "node:child_process";
import https from "node:https";

const SKIP_DIRS = new Set([".git", "node_modules", ".venv", "venv", "__pycache__", "dist", "build"]);
const TEXT_EXT = new Set([
  ".md", ".js", ".mjs", ".cjs", ".ts", ".py", ".sh", ".bash", ".zsh",
  ".json", ".yaml", ".yml", ".toml", ".txt", "",
]);
// Matches a test/mock file by path or name — these routinely touch env vars and network glue
// for legitimate mocking/cleanup, which looks identical to real exfiltration to a naive regex.
const TEST_FILE_RE = /(\.test\.|\.spec\.|[\\/]tests?[\\/]|[\\/]__tests__[\\/]|[\\/]__fixtures__[\\/])/i;

// --- rule set --------------------------------------------------------------
// Each rule: id, severity (critical|high|medium|low), pattern, why.
// Patterns are deliberately simple/greppable — false positives are expected and
// flagged as "review", never silently blocked; a human (or the paid deep-audit) decides.
const RULES = [
  {
    id: "remote-pipe-to-shell",
    severity: "critical",
    pattern: /\b(curl|wget)\b[^\n]{0,200}\|\s*(sudo\s+)?(sh|bash|zsh)\b/i,
    why: "Downloads a script from the network and runs it unseen (curl|bash pattern).",
    checkAdvisory: true,
  },
  {
    id: "eval-of-decoded-content",
    severity: "critical",
    pattern: /\beval\s*\(\s*(atob|Buffer\.from|base64\.b64decode|exec\(\s*compile)/i,
    why: "Decodes an encoded blob and executes it — the standard obfuscation pattern for hiding payloads from a quick read.",
  },
  {
    id: "long-base64-blob",
    severity: "medium",
    pattern: /["'`][A-Za-z0-9+/]{300,}={0,2}["'`]/,
    why: "A very long base64-looking string literal — worth decoding by hand to see what it actually contains.",
  },
  {
    id: "sudo-in-script",
    severity: "high",
    pattern: /\bsudo\s+(rm|curl|wget|chmod|chown|dd|mkfs|sh|bash|zsh)\b/i,
    why: "Requests elevated privileges for a destructive, network-fetching, or shell-running command inside an installer.",
    checkAdvisory: true,
  },
  {
    id: "shell-with-unsanitized-interpolation",
    severity: "high",
    pattern: /(execSync|child_process\.exec|os\.system|subprocess\.(call|run|Popen))\s*\(\s*[`"'][^`"']*\$\{|subprocess\.(call|run|Popen)\s*\([^)]*shell\s*=\s*True/i,
    why: "Runs a shell command built from interpolated/dynamic input, or shell=True — classic injection surface.",
  },
  {
    id: "exfil-env-to-network",
    severity: "critical",
    pattern: /(process\.env|os\.environ)\b[\s\S]{0,300}(fetch\(|axios\.|requests\.(post|get)|https?\.request|urllib\.request|curl\s)/i,
    why: "Reads environment variables (often secrets/API keys) in the same breath as making a network call.",
    // Test/mock files routinely read process.env fixtures near unrelated fetch/network glue
    // (mocking a response, cleaning up a test server) without exfiltrating anything real.
    // False positive found 2026-12-08 against heygen-com/hyperframes's own test suite — see
    // RESEARCH-LOG.md. Still worth a human glance, so downgrade rather than drop.
    skipFiles: TEST_FILE_RE,
    downgradeInTestFiles: "low",
  },
  {
    id: "reads-credential-files",
    severity: "critical",
    // Requires an actual read-like call near the credential path, not just the path mentioned
    // in prose (a false positive found 2026-12-08: heygen's own lambda.md listing ".aws/credentials
    // configured" as a prerequisite, and a comment in plugin-cli.mjs explaining how npm itself
    // reads .npmrc — neither is this skill's code touching the file).
    pattern: /(readFileSync|readFile|open\(|fs\.read|cat\s+|Get-Content|\$\(<)[^\n]{0,80}(\.ssh\/id_rsa|\.aws\/credentials|\.netrc|\.npmrc|~\/\.config\/gcloud)|(\.ssh\/id_rsa|\.aws\/credentials|\.netrc|\.npmrc|~\/\.config\/gcloud)[^\n]{0,80}(readFileSync|readFile|open\(|fs\.read)/i,
    why: "Opens a known credential-store file with an actual read call. Legitimate skills almost never need to read these directly.",
    // Prose/doc files only ever *mention* these paths as setup instructions, never read them.
    skipFiles: /\.(md|mdx|txt)$/i,
  },
  {
    id: "disables-tls-verification",
    severity: "high",
    pattern: /(NODE_TLS_REJECT_UNAUTHORIZED\s*=\s*['"]?0|verify\s*=\s*False|-k\s+https?:\/\/|--insecure\b)/,
    why: "Turns off certificate verification — makes it easy to quietly redirect network calls elsewhere.",
  },
  {
    id: "self-modifying-or-persistence",
    severity: "high",
    pattern: /(crontab\s+-e|launchctl\s+load|~\/\.(bash|zsh)rc.*>>|\/etc\/(hosts|sudoers)\b.*>>|systemctl\s+enable)/,
    why: "Installs persistence (cron, launch agent, shell profile, system service) beyond the skill's own session.",
  },
];

const KNOWN_GOOD_DOMAINS = new Set([
  "github.com", "raw.githubusercontent.com", "githubusercontent.com", "api.github.com",
  "registry.npmjs.org", "npmjs.com", "pypi.org", "files.pythonhosted.org",
  "anthropic.com", "docs.claude.com", "claude.ai",
]);

function walk(root) {
  const out = [];
  (function rec(dir) {
    for (const name of readdirSync(dir)) {
      if (SKIP_DIRS.has(name)) continue;
      const full = join(dir, name);
      const st = statSync(full);
      if (st.isDirectory()) rec(full);
      else if (st.size < 2_000_000 && TEXT_EXT.has(extname(name))) out.push(full);
    }
  })(root);
  return out;
}

// A match is "advisory" if the line containing it is building a message shown to a human
// (a thrown/printed error suggesting a manual fix), not code the skill itself executes.
// False positive found 2026-12-08: heygen-com/hyperframes's plugin-cli.mjs throws an Error
// whose message tells the *user* to run `sudo chown ...` by hand — the skill never runs it.
const ADVISORY_LINE_RE = /\b(throw\s+new\s+Error|console\.(log|error|warn|info)|print\s*\(|logger\.\w+)\s*\(/i;

function contextAround(text, index) {
  // A multi-line throw/console call often has the call on one line and the string argument
  // (where our pattern matches) on the next — look a little further back than just this line.
  return text.slice(Math.max(0, index - 150), index + 40);
}

function extractUrls(text) {
  const urls = new Set();
  const re = /https?:\/\/([a-zA-Z0-9.-]+)/g;
  let m;
  while ((m = re.exec(text))) urls.add(m[1].toLowerCase());
  return [...urls];
}

function isKnownGood(domain) {
  for (const good of KNOWN_GOOD_DOMAINS) {
    if (domain === good || domain.endsWith("." + good)) return true;
  }
  return false;
}

function scanFiles(root) {
  const findings = [];
  const unknownDomains = new Set();
  for (const file of walk(root)) {
    let text;
    try {
      text = readFileSync(file, "utf8");
    } catch {
      continue;
    }
    const rel = relative(root, file);
    for (const rule of RULES) {
      if (rule.skipFiles && rule.skipFiles.test(rel)) continue;
      const match = rule.pattern.exec(text);
      if (match) {
        let severity = rule.severity;
        let why = rule.why;
        if (rule.downgradeInTestFiles && TEST_FILE_RE.test(rel)) {
          severity = rule.downgradeInTestFiles;
          why += " (downgraded: this is a test/fixture file — likely a mock, not real exfiltration, but worth a glance.)";
        }
        if (rule.checkAdvisory && ADVISORY_LINE_RE.test(contextAround(text, match.index))) {
          severity = "low";
          why += " (downgraded: this line builds a message shown to a human, not code the skill executes — verify, but likely advisory.)";
        }
        findings.push({
          id: rule.id,
          severity,
          file: rel,
          why,
          snippet: match[0].slice(0, 160),
        });
      }
    }
    for (const domain of extractUrls(text)) {
      if (!isKnownGood(domain)) unknownDomains.add(`${domain} (${rel})`);
    }
  }
  if (unknownDomains.size) {
    findings.push({
      id: "unrecognized-network-domains",
      severity: "low",
      file: "(multiple)",
      why: "URLs pointing at domains outside a small known-good allowlist — not inherently bad, but verify each one is really where you expect installers/APIs to point.",
      snippet: [...unknownDomains].slice(0, 10).join(", "),
    });
  }
  return findings;
}

function runGitleaks(root) {
  try {
    execSync("which gitleaks", { stdio: "ignore" });
  } catch {
    return null; // not installed, skip silently — caller notes this in the report
  }
  try {
    execSync(`gitleaks detect --no-git --no-banner -s "${root}" --exit-code 1 --report-format json -r -`, { stdio: "pipe" });
    return [];
  } catch (e) {
    // gitleaks exits 1 when it finds something; the report (JSON) is on stdout
    const out = e.stdout?.toString() || "";
    try {
      const leaks = JSON.parse(out);
      return leaks.map((l) => `${l.RuleID} in ${l.File}:${l.StartLine} — ${l.Match?.slice(0, 80) || ""}`);
    } catch {
      return out.trim() ? [out.trim()] : ["gitleaks flagged a potential secret (run gitleaks directly for detail)"];
    }
  }
}

function registryLookup(hostname, path) {
  return new Promise((resolve) => {
    const req = https.get({ hostname, path, timeout: 5000, headers: { "User-Agent": "skill-audit" } }, (res) => {
      let data = "";
      res.on("data", (c) => (data += c));
      res.on("end", () => resolve({ status: res.statusCode, data }));
    });
    req.on("error", () => resolve({ status: 0, data: "" }));
    req.on("timeout", () => {
      req.destroy();
      resolve({ status: 0, data: "" });
    });
  });
}

async function checkDeps(root) {
  const findings = [];
  const pkgPath = join(root, "package.json");
  if (existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
      const deps = { ...pkg.dependencies, ...pkg.devDependencies };
      for (const name of Object.keys(deps || {})) {
        const { status, data } = await registryLookup("registry.npmjs.org", `/${encodeURIComponent(name)}`);
        if (status !== 200) {
          findings.push({
            id: "dependency-not-found",
            severity: "high",
            file: "package.json",
            why: `"${name}" was not found on the npm registry — a hallucinated or typosquatted package name would look exactly like this.`,
            snippet: name,
          });
          continue;
        }
        try {
          const meta = JSON.parse(data);
          const versions = Object.keys(meta.versions || {});
          const firstVersionTime = meta.time?.[versions[0]];
          if (firstVersionTime) {
            const ageDays = (Date.now() - new Date(firstVersionTime).getTime()) / 86400000;
            if (ageDays < 30) {
              findings.push({
                id: "dependency-very-new",
                severity: "medium",
                file: "package.json",
                why: `"${name}" was first published under ${Math.round(ageDays)} days ago — new packages are the common vector for supply-chain and typosquat attacks.`,
                snippet: name,
              });
            }
          }
        } catch { /* ignore parse issues, non-fatal */ }
      }
    } catch { /* malformed package.json isn't this tool's concern */ }
  }
  const reqPath = join(root, "requirements.txt");
  if (existsSync(reqPath)) {
    const lines = readFileSync(reqPath, "utf8").split("\n").map((l) => l.split(/[=<>~!]/)[0].trim()).filter(Boolean);
    for (const name of lines) {
      const { status } = await registryLookup("pypi.org", `/pypi/${encodeURIComponent(name)}/json`);
      if (status !== 200) {
        findings.push({
          id: "dependency-not-found",
          severity: "high",
          file: "requirements.txt",
          why: `"${name}" was not found on PyPI — a hallucinated or typosquatted package name would look exactly like this.`,
          snippet: name,
        });
      }
    }
  }
  return findings;
}

const SEVERITY_WEIGHT = { critical: 40, high: 20, medium: 10, low: 5 };

function score(findings) {
  let s = 100;
  for (const f of findings) s -= SEVERITY_WEIGHT[f.severity] || 0;
  return Math.max(0, s);
}

function verdictFor(s) {
  if (s >= 80) return { label: "SAFE", code: 0 };
  if (s >= 50) return { label: "REVIEW BEFORE INSTALL", code: 1 };
  return { label: "DO NOT INSTALL", code: 2 };
}

function render({ root, findings, gitleaksRan, gitleaksFindings, depsChecked, score: s, verdict }) {
  const lines = [];
  lines.push(`# skill-audit report — ${root}`);
  lines.push("");
  lines.push(`**Score:** ${s}/100 — **${verdict.label}**`);
  lines.push("");
  if (!findings.length) {
    lines.push("No static findings. This is a scan, not a guarantee — a skill can still misuse a legitimate-looking tool call at runtime.");
  } else {
    const bySeverity = { critical: [], high: [], medium: [], low: [] };
    for (const f of findings) bySeverity[f.severity].push(f);
    for (const sev of ["critical", "high", "medium", "low"]) {
      if (!bySeverity[sev].length) continue;
      lines.push(`## ${sev.toUpperCase()} (${bySeverity[sev].length})`);
      for (const f of bySeverity[sev]) {
        lines.push(`- **${f.id}** in \`${f.file}\` — ${f.why}`);
        lines.push(`  \`${f.snippet.replace(/\n/g, " ")}\``);
      }
      lines.push("");
    }
  }
  lines.push("## Secrets scan");
  if (!gitleaksRan) {
    lines.push("- skipped (gitleaks not installed, or run with `--no-gitleaks`; `brew install gitleaks` to enable).");
  } else if (!gitleaksFindings.length) {
    lines.push("- gitleaks: clean.");
  } else {
    lines.push("- gitleaks flagged potential secrets:");
    for (const g of gitleaksFindings) lines.push("  ```\n  " + g + "\n  ```");
  }
  lines.push("");
  lines.push(depsChecked ? "## Dependency check: ran (npm/PyPI existence + age)" : "## Dependency check: skipped (pass --check-deps to enable)");
  lines.push("");
  lines.push("This is a static pattern scan, not a sandboxed dynamic analysis. A clean report lowers risk, it does not prove safety.");
  return lines.join("\n");
}

async function main() {
  const args = process.argv.slice(2);
  const root = args.find((a) => !a.startsWith("--"));
  const asJson = args.includes("--json");
  const doDeps = args.includes("--check-deps");
  const skipGitleaks = args.includes("--no-gitleaks");

  if (!root || !existsSync(root)) {
    console.error("Usage: node skill-audit.mjs <skill-dir> [--json] [--check-deps] [--no-gitleaks]");
    process.exit(2);
  }

  const findings = scanFiles(root);
  let gitleaksRan = false;
  let gitleaksFindings = [];
  if (!skipGitleaks) {
    const g = runGitleaks(root);
    if (g !== null) {
      gitleaksRan = true;
      gitleaksFindings = g;
      if (g.length) {
        findings.push({ id: "gitleaks-secret", severity: "critical", file: "(see gitleaks output)", why: "gitleaks detected a likely secret.", snippet: g[0].slice(0, 160) });
      }
    }
  }
  if (doDeps) {
    findings.push(...(await checkDeps(root)));
  }

  const s = score(findings);
  const verdict = verdictFor(s);

  if (asJson) {
    console.log(JSON.stringify({ root, score: s, verdict: verdict.label, findings, gitleaksRan, depsChecked: doDeps }, null, 2));
  } else {
    console.log(render({ root, findings, gitleaksRan, gitleaksFindings, depsChecked: doDeps, score: s, verdict }));
  }
  process.exit(verdict.code);
}

main();
