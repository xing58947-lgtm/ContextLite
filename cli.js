#!/usr/bin/env node
import { parseArgs } from "node:util";
import { readdir, lstat, readFile, writeFile } from "node:fs/promises";
import { resolve, relative, sep, basename } from "node:path";
import { reader, prepare, run, skipDir } from "./core.js";
const usage =
  'node cli.js [directory|file] [--budget 16000] [--mode compact|full|outline] [--format md|xml] [--focus "auth login"] [--out NEW_FILE] [--report]';
async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: "boolean" },
      report: { type: "boolean" },
      ...Object.fromEntries(
        ["budget", "mode", "focus", "format", "out"].map((k) => [
          k,
          { type: "string" },
        ]),
      ),
    },
  });
  if (values.help) {
    console.log(usage);
    return;
  }
  if (positionals.length > 1) throw Error();
  const root = resolve(positionals[0] || "."),
    r = reader();
  const target = values.out ? resolve(values.out) : null;
  async function walk(path) {
    const info = await lstat(path);
    if (info.isSymbolicLink() || path === target) {
      r.skip();
      return;
    }
    if (info.isDirectory()) {
      if (path !== root && skipDir.test(basename(path))) {
        r.skip();
        return;
      }
      for (const child of (await readdir(path)).sort(
        (a, b) =>
          Number(b === ".gitignore") - Number(a === ".gitignore") ||
          a.localeCompare(b, "en"),
      )) {
        await walk(resolve(path, child));
      }
    } else if (info.isFile()) {
      await r.add(
        relative(root, path).split(sep).join("/") || basename(path),
        info.size,
        () => readFile(path),
      );
    }
  }
  await walk(root);
  const { files, skipped } = r.finish();
  const result = run(prepare(files), {
    ...values,
    budget: Number(values.budget ?? 16000),
  });
  const { output, rows, ...stats } = result;
  console.error(
    JSON.stringify(
      {
        ...stats,
        skipped,
        over: rows.filter((r) => r.status === "over").length,
        ...(values.report ? { rows } : {}),
      },
      null,
      2,
    ),
  );
  if (!output) {
    process.exitCode = 2;
    return;
  }
  if (target) await writeFile(target, output, { flag: "wx", mode: 0o600 });
  else process.stdout.write(output);
}
main().catch((err) => {
  console.error(
    err.code === "EEXIST"
      ? "Output already exists."
      : "Cannot process input. Check arguments, paths, ignore files and permissions.",
  );
  console.error(usage);
  process.exitCode = 1;
});
