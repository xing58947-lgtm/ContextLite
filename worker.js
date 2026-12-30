import { reader, prepare, run } from "./core.js";
let data = [],
  sourceIndices = [];
onmessage = async ({
  data: { id, files, options, retained = [], skips = 0 },
}) => {
  try {
    let skipped;
    if (files) {
      const r = reader();
      const indices = new Map(files.map((f, i) => [f.path, i]));
      files.sort(
        (a, b) =>
          Number(b.path.endsWith(".gitignore")) -
            Number(a.path.endsWith(".gitignore")) ||
          a.path.localeCompare(b.path, "en"),
      );
      for (const { file, path } of files)
        await r.add(path, file.size, () => file.arrayBuffer());
      const a = r.finish();
      skipped = a.skipped + skips;
      data = prepare(a.files);
      sourceIndices = a.files.map((f) => indices.get(f.path));
      const excluded = new Set(retained);
      options.disabled = data
        .filter((f) => excluded.has(sourceIndices[f.id]))
        .map((f) => f.id);
    }
    const result = run(data, options);
    for (const row of result.rows) row.sourceIndex = sourceIndices[row.id];
    postMessage({ id, skipped, ...result });
  } catch {
    postMessage({ id, error: true });
  }
};
