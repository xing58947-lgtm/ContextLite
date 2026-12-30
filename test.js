import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  writeFileSync,
  rmSync,
  readFileSync,
  symlinkSync,
} from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  reader,
  prepare,
  run,
  outline,
  sanitizer,
  blocked,
  tokens,
  MAX,
} from "./core.js";
const pack = (text, opts, path = "a.txt") =>
  run(prepare([{ path, text }]), opts);
test("o200k ordinary and special-like text", () => {
  assert.equal(tokens("hello world"), 2);
  assert.equal(tokens("你好"), 1);
  assert.ok(tokens("<|endoftext|>") > 1);
});
test("built-in filters", () => {
  for (const path of [
    ".env.production",
    "x/.env",
    "x/id_rsa",
    "foo.pem",
    "secrets.yaml",
    "../x.txt",
    "a/dist/a.js",
    "node_modules/foo.js",
    "a.exe",
    "b.jpg",
    "package-lock.json",
    "a.js\nx.md",
  ])
    assert.ok(blocked(path), path);
  for (const path of [".gitignore", "README.md", "src/模块.py", "notes.log"])
    assert.ok(!blocked(path));
});
test("gitignore nested and negated", async () => {
  const r = reader();
  for (const [name, text] of Object.entries({
    ".gitignore": "*.log\n!keep.log",
    "src/.gitignore": "private.txt",
    "keep.log": "keep",
    "ignored.log": "omit",
    "src/private.txt": "omit",
    "src/z.js": "keep",
  }))
    await r.add(name, text.length, () => Buffer.from(text));
  assert.deepEqual(
    r.finish().files.map((f) => f.path),
    ["keep.log", "src/z.js"],
  );
});
test("size, null and utf8 guards", async () => {
  const r = reader();
  await r.add("large.txt", MAX + 1, () => assert.fail());
  await r.add("null.txt", 2, () => Buffer.from([0, 1]));
  await r.add("invalid.txt", 1, () => Buffer.from([255]));
  assert.equal(r.finish().skipped, 3);
  await assert.rejects(r.add(".gitignore", 1, () => Buffer.from([255])));
});
test("keys, PII, URIs, headers and private keys", () => {
  const source = [
    'password="dont show me"',
    '{"api_key":"dontshow"}',
    "postgres://dontshow:foobar@db.local:5432",
    "Authorization: Bearer dontshow",
    "Cookie: a=foo; session=dontshow",
    "sk-dontshow12345",
    "test@example.com",
    "192.168.10.3",
    "13800000000",
    "-----BEGIN RSA PRIVATE KEY-----\ndontshow\n-----END RSA PRIVATE KEY-----",
  ].join("\n");
  const out = pack(source);
  assert.doesNotMatch(
    out.output,
    /dont|foobar|example.com|192\.|138000|db\.local|session=/,
  );
  assert.ok(out.hits >= 10);
});
test("same value gets same marker in one context", () => {
  const f = sanitizer();
  assert.equal(f("a@b.io"), f("a@b.io"));
  assert.notEqual(f("x@b.io"), f("a@b.io"));
  assert.equal(f("a@b.io"), sanitizer()("a@b.io"));
});
test("paths also masked", () =>
  assert.doesNotMatch(
    pack("ok", {}, "name@example.com/log.txt").output,
    /name@example/,
  ));
test("code extraction JS/TS/TSX/Python", () => {
  for (const path of ["x.js", "x.ts", "x.tsx", "x.jsx"])
    assert.equal(
      outline(path, "export function auth(id) { return 12 }"),
      "export function auth(id) …",
    );
  const py = outline(
    "x.py",
    "class Demo:\n    def use(self):\n        return 23",
  );
  assert.match(py, /def use/);
  assert.doesNotMatch(py, /23/);
  assert.equal(outline("x.md", "hello"), null);
});
test("outline fallback and disabled rows", () => {
  const data = prepare([
    { path: "a.js", text: "function f(){ return 42 }" },
    { path: "b.md", text: "important text" },
  ]);
  const r = run(data, { mode: "outline" });
  assert.match(r.output, /important text/);
  assert.doesNotMatch(r.output, /42/);
  assert.equal(run(data, { disabled: [0, 1] }).output, "");
});
test("final output never crosses token budget", () => {
  const data = prepare(
    Array.from({ length: 12 }, (_, i) => ({
      path: i + ".txt",
      text: "some data 你好 ".repeat(i + 1),
    })),
  );
  for (const format of ["md", "xml"])
    for (const budget of [1, 30, 50, 80, 120, 250, 350, 600, 1000]) {
      const r = run(data, { budget, format });
      assert.equal(r.count, tokens(r.output));
      assert.ok(r.count <= budget);
    }
});
test("prioritize paths, skip entire files", () => {
  const data = prepare([
    { path: "a.txt", text: "hello ".repeat(30) },
    { path: "z.txt", text: "wanted ".repeat(30) },
  ]);
  const r = run(data, { focus: "z.txt", budget: 60 });
  assert.equal(r.rows[0].status, "over");
  assert.match(r.output, /wanted/);
  assert.doesNotMatch(r.output, /hello/);
});
test("escape XML and fence markdown", () => {
  assert.match(
    pack("<&>", { format: "xml" }, 'x".txt').output,
    /x&quot;.txt">&lt;&amp;&gt;/,
  );
  assert.match(pack("~~~~\nhi").output, /~~~~~\n~~~~\nhi/);
});
test("CLI respects ignores, avoids symlinks, never overwrites", () => {
  const root = mkdtempSync(join(tmpdir(), "ctx-"));
  try {
    writeFileSync(join(root, "ok.txt"), "pass");
    writeFileSync(join(root, "bad.txt"), "do-not-share");
    writeFileSync(join(root, ".gitignore"), "bad.txt");
    if (process.platform !== "win32")
      symlinkSync(join(root, "bad.txt"), join(root, "link.txt"));
    const file = join(root, "out.md");
    const go = () =>
      spawnSync(process.execPath, ["cli.js", root, "--out", file]);
    assert.equal(go().status, 0);
    assert.doesNotMatch(readFileSync(file, "utf8"), /do-not-share/);
    assert.equal(go().status, 1);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
test("ignore rules skip file reads and leave the import budget available", async () => {
  const r = reader();
  await r.add(".gitignore", 5, () => Buffer.from("*.log"));
  let reads = 0;
  await r.add("huge.log", MAX, () => {
    reads++;
    return Buffer.from("sample");
  });
  assert.equal(reads, 0);
  assert.equal(r.finish().files.length, 0);
});
test("escaped quotes cannot expose a password suffix", () => {
  const out = pack(JSON.stringify({ password: 'a"hidden-tail', next: 1 }));
  assert.doesNotMatch(out.output, /hidden-tail/);
  assert.match(out.output, /next/);
});
test("repeat packing reuses token counts without changing the result", () => {
  const data = prepare([
    { path: "small.md", text: "sample" },
    { path: "large.md", text: "word ".repeat(4000) },
  ]);
  const opts = { budget: 50, focus: "word small" };
  const first = run(data, opts);
  assert.deepEqual(run(data, opts), first);
  assert.equal(first.included, 1);
});
