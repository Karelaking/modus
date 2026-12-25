import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const PKG_PATH = path.join(ROOT, "package.json");
const TAURI_CONF_PATH = path.join(ROOT, "src-tauri", "tauri.conf.json");
const CARGO_TOML_PATH = path.join(ROOT, "src-tauri", "Cargo.toml");

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const bumpFlagIdx = args.indexOf("--bump");
const requestedBump =
  (bumpFlagIdx !== -1 ? args[bumpFlagIdx + 1] : "auto")?.toLowerCase() ?? "auto";

const VALID_BUMPS = new Set(["auto", "major", "minor", "patch", "none"]);
if (!VALID_BUMPS.has(requestedBump)) {
  console.error(
    `Invalid --bump value "${requestedBump}". Expected: auto | major | minor | patch | none`,
  );
  process.exit(1);
}

function parseSemver(raw) {
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/.exec(String(raw).trim());
  if (!match) {
    throw new Error(`Invalid SemVer version: "${raw}"`);
  }
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
  };
}

function applyBump(version, bump) {
  const { major, minor, patch } = parseSemver(version);
  switch (bump) {
    case "major":
      return `${major + 1}.0.0`;
    case "minor":
      return `${major}.${minor + 1}.0`;
    case "patch":
      return `${major}.${minor}.${patch + 1}`;
    default:
      return `${major}.${minor}.${patch}`;
  }
}

function getLatestVersionTag() {
  try {
    const out = execSync('git describe --tags --abbrev=0 --match "v[0-9]*"', {
      cwd: ROOT,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    return out || null;
  } catch {
    return null;
  }
}

function detectBumpFromCommits(sinceTag) {
  const range = sinceTag ? `${sinceTag}..HEAD` : "HEAD";
  let raw = "";
  try {
    raw = execSync(`git log ${range} --format=%s%n%b%n---COMMIT_END---`, {
      cwd: ROOT,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
  } catch {
    return "none";
  }

  const commits = raw
    .split("---COMMIT_END---")
    .map((block) => block.trim())
    .filter(Boolean);

  let detected = "none";
  const rank = { none: 0, patch: 1, minor: 2, major: 3 };
  const promote = (next) => {
    if (rank[next] > rank[detected]) detected = next;
  };

  for (const commit of commits) {
    const lines = commit.split(/\r?\n/);
    const subject = lines[0]?.trim() ?? "";
    if (/^chore\((?:release|changelog)\):/i.test(subject)) continue;

    if (/^[a-z]+(?:\([^)]+\))?!:/i.test(subject) || /^BREAKING[ -]CHANGE:/im.test(commit)) {
      promote("major");
      break;
    }
    if (/^feat(?:\([^)]+\))?:/i.test(subject)) {
      promote("minor");
    } else if (/^(?:fix|perf|refactor|revert)(?:\([^)]+\))?:/i.test(subject)) {
      promote("patch");
    }
  }

  return detected;
}

function writeJsonVersion(filePath, nextVersion) {
  const original = fs.readFileSync(filePath, "utf8");
  const eol = original.includes("\r\n") ? "\r\n" : "\n";
  const parsed = JSON.parse(original);
  parsed.version = nextVersion;
  fs.writeFileSync(filePath, JSON.stringify(parsed, null, 2).replace(/\n/g, eol) + eol);
}

function writeCargoVersion(filePath, nextVersion) {
  const original = fs.readFileSync(filePath, "utf8");
  const lines = original.split(/(\r?\n)/);
  let inPackage = false;
  let updated = false;

  for (let i = 0; i < lines.length; i += 2) {
    const line = lines[i];
    const sectionMatch = /^\s*\[([^\]]+)\]\s*$/.exec(line);
    if (sectionMatch) {
      inPackage = sectionMatch[1].trim() === "package";
      continue;
    }
    if (inPackage && /^\s*version\s*=\s*"[^"]+"/.test(line)) {
      lines[i] = line.replace(/^(\s*version\s*=\s*)"[^"]+"/, `$1"${nextVersion}"`);
      updated = true;
      break;
    }
  }

  if (!updated) {
    throw new Error(`Could not locate [package].version in ${filePath}`);
  }
  fs.writeFileSync(filePath, lines.join(""));
}

function writeGithubOutput(entries) {
  const outputPath = process.env.GITHUB_OUTPUT;
  if (!outputPath) return;
  const lines = Object.entries(entries).map(([k, v]) => `${k}=${v}`);
  fs.appendFileSync(outputPath, lines.join("\n") + "\n");
}

const tauriConf = JSON.parse(fs.readFileSync(TAURI_CONF_PATH, "utf8"));
const currentVersion = String(tauriConf.version);
const sinceTag = getLatestVersionTag();
const bump = requestedBump === "auto" ? detectBumpFromCommits(sinceTag) : requestedBump;
const shouldRelease = bump !== "none";
const nextVersion = shouldRelease ? applyBump(currentVersion, bump) : currentVersion;
const tag = `v${nextVersion}`;

if (shouldRelease && !dryRun) {
  writeJsonVersion(PKG_PATH, nextVersion);
  writeJsonVersion(TAURI_CONF_PATH, nextVersion);
  writeCargoVersion(CARGO_TOML_PATH, nextVersion);
}

const summary = {
  since_tag: sinceTag ?? "",
  current_version: currentVersion,
  bump,
  should_release: String(shouldRelease),
  next_version: nextVersion,
  tag,
  dry_run: String(dryRun),
};

writeGithubOutput(summary);
console.log(JSON.stringify(summary, null, 2));
