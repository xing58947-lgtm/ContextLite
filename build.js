import { build } from "esbuild";
import {
  readFileSync as read,
  writeFileSync as write,
  mkdirSync,
} from "node:fs";
const text = (f) => read(f, "utf8");
const licenses = [
  "gpt-tokenizer",
  "ignore",
  ...["common", "lr", "highlight", "javascript", "python"].map(
    (k) => "@lezer/" + k,
  ),
]
  .map(
    (k) =>
      k +
      "\n" +
      text("node_modules/" + k + "/LICENSE" + (k === "ignore" ? "-MIT" : "")),
  )
  .join("\n\n");
async function bundle(name, define = {}) {
  return (
    await build({
      entryPoints: [name],
      write: false,
      bundle: true,
      minify: true,
      format: "iife",
      target: "es2022",
      define: { "process.env.NODE_ENV": '"production"', ...define },
    })
  ).outputFiles[0].text;
}
const worker = await bundle("worker.js");
const script = await bundle("app.js", {
  WORKER_SOURCE: JSON.stringify(worker),
  LICENSES: JSON.stringify(text("LICENSE") + "\n" + licenses),
});
mkdirSync("dist", { recursive: true });
write(
  "dist/ContextLite.html",
  text("index.html")
    .replace("/*STYLE*/", () => text("style.css"))
    .replace("/*APP*/", () => script.replace(/<\/script/gi, "<\\/script")),
);
write("dist/THIRD_PARTY.txt", licenses);
await build({
  entryPoints: ["cli.js"],
  outfile: "dist/contextlite.cjs",
  bundle: true,
  minify: true,
  platform: "node",
  format: "cjs",
  target: "node20",
});
