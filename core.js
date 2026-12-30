import { parser as python } from "@lezer/python";
import { parser as js } from "@lezer/javascript";
import { countTokens } from "gpt-tokenizer/encoding/o200k_base";
import ignore from "ignore";
export const MAX = 1024 * 1024,
  TOTAL = 12 * MAX,
  LIMIT = 1500;
export const skipDir =
  /^(?:\.git|\.svn|\.hg|node_modules|dist|build|target|coverage|\.next|\.cache|\.venv|venv|__pycache__|\.idea|\.vscode|vendor|out|\.gradle|\.nuxt|\.ssh|\.aws|\.gnupg|\.kube|\.terraform)$/i;
export function blocked(path) {
  const parts = path.split("/"),
    f = parts.pop();
  return (
    parts.some((x) => skipDir.test(x) || !x || x === ".." || x === ".") ||
    /[\x00-\x1f\\]/.test(path) ||
    path.length > 500 ||
    /^(?:\.env.*|\.npmrc|\.netrc|\.pypirc|\.gitconfig|id_(rsa|ed25519|dsa|ecdsa).*|.*(?:credentials|secrets?|service[-_]?account|keystore).*|.*\.min\..*|package-lock\.json|yarn.lock|pnpm-lock.yaml|.*\.lock)$/i.test(
      f,
    ) ||
    !/^(?:(?:readme|license|makefile|dockerfile|procfile|gemfile)|.*\.(?:js|jsx|ts|tsx|cjs|mjs|mts|vue|svelte|html?|css|scss|sass|less|pyi?|rb|php|go|rs|java|scala|swift|kt|dart|lua|cs|c|cc|cpp|h|hpp|sh|bash|zsh|ps1|bat|sql|graphql|proto|r|jl|ex|exs|fs|m|pl|ipynb|mdx?|txt|log|rst|toml|ya?ml|jsonc?|xml|csv|ini|conf|properties|gradle|tf|gitignore))$/i.test(
      f,
    )
  );
}
export function reader() {
  let bytes = 0,
    skipped = 0,
    rules = [],
    items = [],
    seen = new Set();
  return {
    skip() {
      skipped++;
    },
    async add(path, size, load) {
      const isRules = /(^|\/)\.gitignore$/.test(path);
      if (
        isRules &&
        (size > 32768 || size + bytes > TOTAL || items.length >= LIMIT)
      )
        throw Error("Cannot safely read ignore rules");
      if (
        blocked(path) ||
        rules.some(
          ([dir, ig]) =>
            path.startsWith(dir) && ig.ignores(path.slice(dir.length)),
        ) ||
        size > MAX ||
        size + bytes > TOTAL ||
        items.length >= LIMIT ||
        seen.has(path)
      ) {
        skipped++;
        return;
      }
      try {
        const text = new TextDecoder("utf-8", { fatal: true }).decode(
          await load(),
        );
        if (!text.trim()) {
          skipped++;
          return;
        }
        if (text.includes("\0")) throw Error();
        if (isRules) {
          if (text.split("\n").some((l) => l.length > 500))
            throw Error("Oversized .gitignore");
          rules.push([path.slice(0, -10), ignore().add(text)]);
        }
        bytes += size;
        items.push({ path, text });
        seen.add(path);
      } catch {
        if (isRules) throw Error("Cannot read ignore rules");
        skipped++;
      }
    },
    finish() {
      const files = items.filter(
        ({ path }) =>
          !path.endsWith(".gitignore") &&
          !rules.some(
            ([dir, ig]) =>
              path.startsWith(dir) && ig.ignores(path.slice(dir.length)),
          ),
      );
      return { files, skipped: skipped + items.length - files.length };
    },
  };
}
export function tokens(s) {
  return countTokens(s, { disallowedSpecial: new Set() });
}
export function sanitizer() {
  const ids = new Map(),
    seq = {};
  function tag(type, value) {
    if (!ids.has(value))
      ids.set(
        value,
        "[REDACTED_" + type + "_" + (seq[type] = (seq[type] || 0) + 1) + "]",
      );
    return ids.get(value);
  }
  return function clean(s) {
    return s
      .replace(
        /-----BEGIN ([A-Z0-9 ]*PRIVATE KEY)-----[\s\S]*?(?:-----END \1-----|$)/g,
        (m) => tag("PRIVATE_KEY", m),
      )
      .replace(
        /^([ \t]*(?:set-cookie|cookie|authorization|proxy-authorization|x-api-key)\s*:[ \t]*)([^\r\n]+)/gim,
        (_, a, b) => a + tag("HEADER", b),
      )
      .replace(
        /(\b[a-z][a-z0-9+.-]*:\/\/)([^/\s@]+)@/gi,
        (_, a, b) => a + tag("AUTH", b) + "@",
      )
      .replace(
        /(\b(?:bearer|basic)\s+)([a-z0-9+._~\/=-]+)/gi,
        (_, a, b) => a + tag("AUTH", b),
      )
      .replace(
        /((?:^|[^\w])["']?[\w.-]{0,80}(?:api[-_]?key|secret|token|password|passwd|pwd|authorization|access[-_]?key|cookie|client[-_]?key|private[-_]?key)[\w.-]{0,40}["']?\s*[:=]\s*)("(?:\\[^\n]|[^"\\\n])*"|'(?:\\[^\n]|[^'\\\n])*'|\x60(?:\\[^\n]|[^\x60\\\n])*\x60|[^\s,;&}\]]+)/gim,
        (_, a, b) =>
          a +
          (/^\[REDACTED_(?:HEADER|AUTH)_\d+$/.test(b) ? b : tag("SECRET", b)),
      )
      .replace(
        /\b(?:sk-[a-z0-9_-]{8,}|gh[pousr]_[\w-]{8,}|github_pat_[\w-]+|AIza[\w-]{20,}|AKIA[A-Z0-9]{16}|xox[baprs]-[\w-]+|eyJ[\w-]+\.[\w-]+\.[\w-]+)/gi,
        (m) => tag("KEY", m),
      )
      .replace(/(?<![\w.%+-])[\w.%+-]+@[\w.-]+\.[a-z]{2,}/gi, (m) =>
        tag("EMAIL", m),
      )
      .replace(
        /(?<!\d)(?:\+?86[- ]?)?1[3-9]\d[- ]?\d{4}[- ]?\d{4}(?!\d)/g,
        (m) => tag("PHONE", m),
      )
      .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, (m) => tag("IP", m))
      .replace(
        /(?<![\w.-])[\w.-]+\.(?:internal|local|lan|corp|intranet)\b/gi,
        (m) => tag("HOST", m),
      );
  };
}
export function outline(path, text) {
  const py = /\.pyi?$/i.test(path);
  if (!py && !/\.(?:[cm]?[jt]s|[tj]sx)$/i.test(path)) return null;
  const dialect = (
    (/\.m?tsx?$/i.test(path) ? "ts " : "") + (/x$/i.test(path) ? "jsx" : "")
  ).trim();
  const parser = py ? python : dialect ? js.configure({ dialect }) : js;
  const lines = [];
  parser.parse(text).iterate({
    enter(n) {
      const node = n.node;
      if (
        /^(FunctionDefinition|ClassDefinition|FunctionDeclaration|ClassDeclaration|MethodDeclaration|InterfaceDeclaration|TypeAliasDeclaration|EnumDeclaration)$/.test(
          n.name,
        )
      ) {
        const body =
          node.getChild("Body") ||
          node.getChild("Block") ||
          node.getChild("ClassBody");
        let head = text.slice(n.from, body?.from ?? n.to).trim();
        if (node.parent?.name === "ExportDeclaration") head = "export " + head;
        if (head) lines.push(head + (body ? " …" : ""));
        return /Class/.test(n.name);
      }
      if (n.name === "VariableDeclaration") {
        const arrow = node.getChild("ArrowFunction");
        if (arrow)
          lines.push(
            text.slice(n.from, arrow.getChild("Arrow")?.to ?? arrow.from) +
              " …",
          );
        return false;
      }
    },
  });
  return lines.join("\n") || null;
}
const xml = (s) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, "�");
function packPart(path, s, format) {
  if (format === "xml")
    return '<file path="' + xml(path) + '">' + xml(s) + "</file>\n";
  let width = 3;
  for (const m of s.matchAll(/~{3,}/g))
    width = Math.max(width, m[0].length + 1);
  const fence = "~".repeat(width);
  return "## " + path + "\n\n" + fence + "\n" + s + "\n" + fence + "\n\n";
}
export function prepare(files) {
  const clean = sanitizer();
  return files.map(({ path, text }, id) => {
    const name = clean(path),
      safe = clean(text),
      hits = (name + "\n" + safe).match(/\[REDACTED_\w+_\d+\]/g) || [];
    return {
      id,
      name,
      safe,
      hits: hits.length,
      original: tokens(text),
      types: hits.map((x) => x.slice(10, x.lastIndexOf("_"))),
    };
  });
}
export function run(
  data,
  {
    budget = 16000,
    mode = "compact",
    format = "md",
    focus = "",
    disabled = [],
  } = {},
) {
  if (
    !Number.isSafeInteger(budget) ||
    budget < 1 ||
    !["compact", "full", "outline"].includes(mode) ||
    !["md", "xml"].includes(format)
  )
    throw Error("Invalid options");
  const exclude = new Set(disabled),
    terms = focus
      .toLowerCase()
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 12);
  const stats = { input: 0, hits: 0, included: 0, types: {} };
  const rows = data.map((f) => {
    const { id, name, safe, hits, original, types } = f;
    let status = "ready";
    if (exclude.has(id)) status = "off";
    else {
      stats.input += original;
      stats.hits += hits;
      for (const t of types) stats.types[t] = (stats.types[t] || 0) + 1;
    }
    const pathLower = terms.length ? name.toLowerCase() : "";
    let bodyLower;
    const score = terms.reduce(
      (v, t) =>
        v +
        (pathLower.includes(t)
          ? 10
          : (bodyLower ??= safe.toLowerCase()).includes(t)
            ? 1
            : 0),
      0,
    );
    return { id, name, hits, original, status, score };
  });
  const top = format === "xml" ? "<context>\n" : "# Context\n\n",
    bottom = format === "xml" ? "</context>\n" : "";
  let used = tokens(top + bottom);
  const parts = [];
  for (const row of [...rows].sort(
    (a, b) => b.score - a.score || a.name.localeCompare(b.name, "en"),
  )) {
    if (row.status === "off") continue;
    const f = data[row.id];
    if (mode === "outline" && f.outline === undefined)
      f.outline = outline(f.name, f.safe);
    const cacheKey = mode + format;
    if (f[cacheKey] !== undefined && used + f[cacheKey] > budget) {
      row.status = "over";
      continue;
    }
    const text =
      mode === "full"
        ? f.safe
        : mode === "outline" && f.outline
          ? f.outline
          : f.safe
              .replace(/[ \t]+$/gm, "")
              .replace(/(\r?\n){3,}/g, "\n\n")
              .trim();
    const part = packPart(f.name, text, format);
    if (f[cacheKey] === undefined) f[cacheKey] = tokens(part);
    const size = f[cacheKey];
    if (used + size > budget) {
      row.status = "over";
      continue;
    }
    row.status = mode === "outline" && f.outline ? "outline" : "in";
    parts.push({ part, row });
    used += size;
  }
  let output, count;
  do {
    output = parts.length
      ? top + parts.map((x) => x.part).join("") + bottom
      : "";
    count = tokens(output);
    if (count <= budget) break;
    parts.pop().row.status = "over";
  } while (true);
  return { rows, output, count, ...stats, included: parts.length };
}
