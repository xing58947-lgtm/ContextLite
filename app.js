import { skipDir } from "./core.js";
const $ = (id) => document.getElementById(id);
const dict = {
  moreLines: "继续查看|Show more",
  local: "仅在本地处理|Processed locally",
  title: "整理 AI 上下文|Prepare AI context",
  sub: "筛选文件、隐藏敏感信息，在预算内打包代码。|Select files, mask sensitive values and pack code within a token budget.",
  example: "载入示例|Load demo",
  paste: "粘贴文本|Paste text",
  open: "打开文件夹|Open folder",
  input: "原文 Tokens|Source tokens",
  result: "导出 Tokens|Output tokens",
  privacy: "脱敏命中|Redactions",
  usage: "预算使用率|Budget used",
  files: "项目文件|Files",
  add: "添加文件|Add files",
  preview: "输出预览|Preview",
  drop: "拖入文件夹或文件，也可以粘贴文本|Drop files or a folder, or paste text",
  limits:
    "UTF-8 · 单文件 ≤ 1 MiB · 合计 ≤ 12 MiB · 最多 1,500 个文件|UTF-8 · 1 MiB per file · 12 MiB total · 1,500 files max",
  export: "导出|Export",
  copy: "复制|Copy",
  settings: "打包设置|Settings",
  budget: "Token 预算|Token budget",
  mode: "处理方式|Mode",
  full: "保留全文|Full text",
  compact: "精简空白|Trim whitespace",
  outline: "提取代码结构|Signatures",
  focus: "优先关键词|Priority terms",
  rank: "空格分隔。优先保留路径或正文命中的文件。|Separate with spaces. Path matches rank above content matches.",
  notice: "本地脱敏已开启|Local masking on",
  check:
    "规则可能漏检或误报。请核对导出全文，确认后再发送给 AI。|Rules can miss or mislabel secrets. Review the full export before sharing.",
  method:
    "o200k_base · 仅计算文本，导出计数包含格式开销|o200k_base · Text only, including output formatting",
  about: "说明与许可|About & licenses",
  cancel: "取消|Cancel",
  process: "加入项目|Add to project",
  demo: "示例|Demo",
  clear: "清空|Clear",
  done: "已复制完整内容|Full text copied",
  fail: "无法处理，请检查文件并减少输入量|Unable to process. Check the files or reduce the input.",
  working: "处理中…|Processing…",
  bad: "预算须为 1 至 2,000,000 的整数|Enter a whole number from 1 to 2,000,000",
  large: "分段预览，导出为全文|Paged preview · full export",
  none: "没有可导出的内容，请调整预算或选中文件|Nothing fits. Select files or increase the budget.",
  over: "超预算|Over",
  off: "未选|Off",
  outlineHint:
    "提取 JS、TS、Python 声明。未识别时回退到精简空白。|Extract JS, TS and Python declarations. Fall back to trimmed text.",
  compactHint:
    "移除行尾空格，合并多余空行。|Trim trailing spaces and collapse blank lines.",
  fullHint: "仅脱敏，保留文件正文。|Mask values and retain file content.",
  pick: "个已选文件|files selected",
  packed: "个文件已打包|files packed",
  skip: "个条目已过滤或跳过|entries filtered or skipped",
  less: "减少|Less",
  more: "增加|More",
  clean: "未命中规则|No matches",
  limit: "文本为空或超过 1 MiB|Empty or over 1 MiB",
  copyFail: "剪贴板不可用，请使用导出|Clipboard unavailable. Use Export.",
  project: "工作区|Workspace",
  replace: "替换当前工作区？|Replace the current workspace?",
  show: "示例数据，点击打开文件夹开始|Demo data. Open a folder to start.",
  dropError:
    "无法读取拖入项，请使用打开文件夹|Cannot read drop. Use Open folder.",
  file: "粘贴|Paste",
  overCount: "个超预算|over budget",
};
let en = !navigator.language.startsWith("zh"),
  worker,
  seq = 0,
  disabled = new Set(),
  current = [],
  result,
  demo = false,
  skips = 0,
  skipped = 0,
  serial = 0,
  timer,
  toastTimer,
  root = "",
  loading = false;
const t = (k) => dict[k].split("|")[+en],
  num = (n) => n.toLocaleString("en-US");
const icons = {
  shield: "M12 3 21 7v5q-1 6-9 10-8-4-9-10V7z M8 12l3 3 5-6",
  moon: "M21 13A9 9 0 1 1 11 3a8 8 0 0 0 10 10",
  spark: "M10 4q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9M19 2v6m-3-3h6",
  paste: "M8 5H5v16h14V5h-3M9 3h6v5H9zM9 12h6m-6 4h4",
  folder: "M3 6q0-2 2-2h5l3 3h6q2 0 2 2v9q0 2-2 2H5q-2 0-2-2zM3 10h18",
  layers: "m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5",
  plus: "M12 5v14M5 12h14",
  trash: "M3 6h18m-12 0V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7",
  code: "m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16",
  upload: "M4 15v6h16v-6M12 16V3m-5 5 5-5 5 5",
  download: "M4 15v6h16v-6M12 3v13m-5-5 5 5 5-5",
  copy: "M9 9h12v12H9zM15 6V3H3v12h3",
  sliders: "M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7zm6 10h4v4h-4z",
  file: "M5 3h9l5 5v13H5zM14 3v6h5M9 13h6m-6 4h4",
};
function icon(k) {
  const doc = new DOMParser().parseFromString(
    '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' +
      icons[k] +
      '"/></svg>',
    "image/svg+xml",
  );
  return document.importNode(doc.documentElement, true);
}
function el(tag, s, cls) {
  const n = document.createElement(tag);
  n.textContent = s || "";
  n.className = cls || "";
  return n;
}
function toast(s) {
  $("toast").textContent = s;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("toast").textContent = ""), 3600);
}
function language() {
  document.documentElement.lang = en ? "en" : "zh-CN";
  document
    .querySelectorAll("[data-t]")
    .forEach((n) => (n.textContent = t(n.dataset.t)));
  document.querySelectorAll("[data-icon]").forEach((n) => {
    n.querySelector("svg")?.remove();
    n.prepend(icon(n.dataset.icon));
  });
  $("lang").textContent = en ? "中文" : "EN";
  $("clear").title = t("clear");
  $("focus").placeholder = "auth  login  api";
  $("raw").placeholder = t("limits");
  $("hint").textContent = t($("mode").value + "Hint");
  draw();
}
$("lang").onclick = () => {
  en = !en;
  language();
};
$("theme").onclick = () => document.documentElement.classList.toggle("dark");
$("about").onclick = () => {
  $("notices").textContent =
    t("limits") + "\n" + t("check") + "\n\n" + LICENSES;
  $("info").showModal();
};
function drawTree(rows) {
  const list = $("list"),
    scroll = list.scrollTop;
  list.replaceChildren();
  const tree = new Map();
  for (const r of rows) {
    let branch = tree,
      a = r.name.split("/"),
      file = a.pop();
    for (const part of a) {
      if (!branch.has(part)) branch.set(part, new Map());
      branch = branch.get(part);
    }
    branch.set(r, { ...r, file });
  }
  function* descendants(branch) {
    for (const [key, child] of branch) {
      if (typeof key === "string") yield* descendants(child);
      else yield child.id;
    }
  }
  function visit(branch, depth) {
    for (const [key, r] of [...branch].sort(
      ([a], [b]) =>
        Number(typeof b === "string") - Number(typeof a === "string"),
    )) {
      if (typeof key === "string") {
        const n = el("label", null, "row folder");
        const group = el("input"),
          ids = [...descendants(r)];
        group.type = "checkbox";
        const selected = ids.filter((id) => !disabled.has(id)).length;
        group.checked = selected === ids.length;
        group.indeterminate = selected > 0 && selected < ids.length;
        group.onchange = () => {
          for (const id of ids)
            if (group.checked) disabled.delete(id);
            else disabled.add(id);
          schedule();
        };
        n.append(group);
        n.style.paddingLeft = 14 + Math.min(depth, 5) * 12 + "px";
        n.append(icon("folder"), el("span", key, "path"));
        list.append(n);
        visit(r, depth + 1);
        continue;
      }
      const l = el("label", null, "row " + r.status),
        box = el("input");
      l.style.paddingLeft = 14 + Math.min(depth, 5) * 12 + "px";
      l.title = r.name + " · " + num(r.original) + " tokens";
      box.type = "checkbox";
      box.checked = !disabled.has(r.id);
      box.onchange = () => {
        if (box.checked) disabled.delete(r.id);
        else disabled.add(r.id);
        schedule();
      };
      l.append(
        box,
        icon("file"),
        el("span", r.file, "path"),
        el("span", null, "grow"),
      );
      if (r.hits) l.append(el("i", String(r.hits)));
      l.append(
        el(
          "small",
          r.status === "over"
            ? t("over")
            : r.status === "outline"
              ? "ƒ"
              : num(r.original),
        ),
      );
      list.append(l);
    }
  }
  visit(tree, 0);
  list.scrollTop = scroll;
  $("all").disabled = !rows.length;
  $("all").checked = !!rows.length && !disabled.size;
  $("all").indeterminate = disabled.size > 0 && disabled.size < rows.length;
}
function draw() {
  const r = result || {
    rows: [],
    input: 0,
    count: 0,
    hits: 0,
    types: {},
    output: "",
    included: 0,
  };
  const ratio = r.count / (+$("budget").value || 1),
    diff = r.input ? 100 * (1 - r.count / r.input) : 0;
  $("before").textContent = num(r.input);
  $("after").textContent = num(r.count);
  $("hits").textContent = num(r.hits);
  $("selection").textContent = r.rows.length - disabled.size + " " + t("pick");
  $("saved").textContent =
    diff === 0
      ? "0%"
      : t(diff > 0 ? "less" : "more") +
        " " +
        (Math.abs(diff) < 0.1 ? "<0.1" : Number(Math.abs(diff).toFixed(1))) +
        "%";
  $("hitdetail").textContent = $("hitdetail").title =
    Object.entries(r.types)
      .map(([k, v]) => k + " ×" + v)
      .join(" · ") || t("clean");
  $("percent").textContent = (100 * ratio).toFixed(1) + "%";
  $("cap").textContent = num(r.count) + " / " + num(+$("budget").value);
  $("bar").style.width = ratio * 100 + "%";
  $("root").textContent = root || t("project");
  $("sample").textContent = demo ? t("demo") : "";
  $("excluded").textContent = skipped + " " + t("skip");
  drawTree(r.rows);
  const code = $("code");
  code.replaceChildren();
  const lines = r.output.split("\n"),
    cut = lines.length > 1500;
  let cursor = 0;
  function expand() {
    const end = Math.min(cursor + 1500, lines.length);
    for (; cursor < end; cursor++) {
      const line = lines[cursor];
      const n = el(
        "div",
        null,
        line.startsWith("#") || line.startsWith("<file") ? "teal" : "",
      );
      line
        .split(/(\[REDACTED_\w+_\d+\])/g)
        .forEach((x, i) => n.append(i % 2 ? el("mark", x) : x));
      code.append(n);
    }
    if (cursor < lines.length) {
      const more = el("button", t("moreLines"));
      more.style.margin = "12px auto";
      more.onclick = () => {
        more.remove();
        expand();
      };
      code.append(more);
    }
  }
  if (r.output) expand();
  $("empty").hidden = !!r.output;
  $("empty").querySelector("b").textContent = loading
    ? t("working")
    : r.rows.length
      ? t("none")
      : t("drop");
  const over = r.rows.filter((x) => x.status === "over").length;
  $("status").textContent = loading
    ? t("working")
    : cut
      ? t("large")
      : r.included +
        " " +
        t("packed") +
        (over ? " · " + over + " " + t("overCount") : "");
  $("copy").disabled = $("export").disabled = loading || !r.output;
}
const workerURL = URL.createObjectURL(
  new Blob([WORKER_SOURCE], { type: "text/javascript" }),
);
function schedule(reset = false) {
  clearTimeout(timer);
  $("hint").textContent = t($("mode").value + "Hint");
  for (const c of $("chips").children)
    c.classList.toggle("active", c.value === $("budget").value);
  if (reset) {
    worker?.terminate();
    worker = new Worker(workerURL);
    worker.onmessage = ({ data }) => {
      if (data.id !== seq) return;
      loading = false;
      if (data.error) {
        fail();
        return;
      }
      if (needsRead)
        disabled = new Set(
          data.rows.filter((r) => r.status === "off").map((r) => r.id),
        );
      needsRead = false;
      skipped = data.skipped ?? skipped;
      result = data;
      draw();
    };
    worker.onerror = fail;
    result = null;
    disabled.clear();
    skipped = 0;
  }
  const id = ++seq;
  loading = true;
  $("export").disabled = $("copy").disabled = true;
  $("status").textContent = t("working");
  if (reset) {
    draw();
    $("list").scrollTop = 0;
  }
  if (!$("budget").value || !$("budget").validity.valid) {
    $("status").textContent = t("bad");
    if (reset) $("budget").value = 16000;
    else return;
  }
  timer = setTimeout(
    () =>
      worker.postMessage({
        id,
        files: needsRead ? current : null,
        skips,
        retained: [...retained],
        options: {
          budget: +$("budget").value,
          mode: $("mode").value,
          focus: $("focus").value,
          format: $("format").value,
          disabled: [...disabled],
        },
      }),
    reset ? 0 : 180,
  );
  function fail() {
    loading = false;
    result = null;
    draw();
    toast(t("fail"));
  }
}
let needsRead = true,
  retained = new Set();
function load(files = [], name = "", sample = false, skip = 0, keep = false) {
  if (!keep) retained.clear();
  else if (result)
    retained = new Set(
      result.rows.filter((r) => disabled.has(r.id)).map((r) => r.sourceIndex),
    );
  if (demo && !sample) {
    $("budget").value = 16000;
    $("focus").value = "";
  }
  current = files;
  demo = sample;
  root = name;
  skips = skip;
  needsRead = true;
  $("view").scrollTop = 0;
  schedule(true);
}
function replace() {
  return demo || !current.length || confirm(t("replace"));
}
$("clear").onclick = () => {
  if (replace()) {
    $("focus").value = "";
    load();
  }
};
$("all").onchange = () => {
  disabled = new Set($("all").checked ? [] : result?.rows.map((x) => x.id));
  schedule();
};
for (const k of [8, 16, 32, 64, 128]) {
  const b = el("button", k + "K");
  b.value = k * 1000;
  b.onclick = () => {
    $("budget").value = b.value;
    schedule();
  };
  $("chips").append(b);
}
for (const k of ["format", "budget", "mode", "focus"])
  $(k).oninput = () => schedule();
$("open").onclick = () => $("folder").click();
$("add").onclick = () => $("files").click();
function append(items) {
  const next = demo ? [] : [...current],
    paths = new Set(next.map((x) => x.path));
  for (const item of items) {
    let i = 1,
      name = item.path;
    while (paths.has(item.path)) item.path = ++i + "-" + name;
    paths.add(item.path);
    next.push(item);
  }
  load(next, "", false, demo ? 0 : skips, !demo);
}
$("folder").onchange = (e) => {
  const files = [...e.target.files];
  e.target.value = "";
  if (files.length && replace())
    load(
      files.map((file) => ({
        path: file.webkitRelativePath.split("/").slice(1).join("/"),
        file,
      })),
    );
};
$("files").onchange = (e) => {
  const files = [...e.target.files];
  e.target.value = "";
  if (files.length) append(files.map((file) => ({ file, path: file.name })));
};
$("paste").onclick = () => {
  $("dialog").returnValue = "";
  $("dialog").showModal();
};
$("dialog").onclose = () => {
  const file = new File([$("raw").value], "note.txt");
  if ($("dialog").returnValue === "ok") {
    if (file.size > 1048576 || !$("raw").value.trim()) {
      $("raw").value = "";
      toast(t("limit"));
      return;
    }
    append([{ file, path: "note-" + ++serial + ".txt" }]);
  }
  $("raw").value = "";
};
document.ondragover = (e) => {
  e.preventDefault();
  document.body.classList.add("drag");
};
document.ondragleave = (e) => {
  if (!e.relatedTarget) document.body.classList.remove("drag");
};
document.ondrop = async (e) => {
  e.preventDefault();
  document.body.classList.remove("drag");
  const entries = [...e.dataTransfer.items]
    .map((x) => x.webkitGetAsEntry?.())
    .filter(Boolean);
  if (!entries.length) {
    if (e.target === $("raw")) return;
    toast(t("dropError"));
    return;
  }
  const files = [];
  let skip = 0;
  async function walk(entry, prefix) {
    if (entry.isFile) {
      const file = await new Promise((ok, no) => entry.file(ok, no));
      files.push({ file, path: prefix + entry.name });
      return;
    }
    if (skipDir.test(entry.name)) {
      skip++;
      return;
    }
    const reader = entry.createReader();
    while (true) {
      const batch = await new Promise((ok, no) => reader.readEntries(ok, no));
      if (!batch.length) break;
      for (const child of batch)
        await walk(
          child,
          entries.length === 1 && entry === entries[0]
            ? ""
            : prefix + entry.name + "/",
        );
    }
  }
  if (!replace()) return;
  const before = seq;
  try {
    for (const entry of entries) await walk(entry, "");
    if (before === seq) load(files, "", false, skip);
  } catch {
    toast(t("dropError"));
  }
};
$("copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText(result.output);
    toast(t("done"));
  } catch {
    toast(t("copyFail"));
  }
};
$("export").onclick = () => {
  const a = el("a");
  a.href = URL.createObjectURL(
    new Blob([result.output], { type: "text/plain;charset=utf-8" }),
  );
  a.download = "context." + $("format").value;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
};
function example() {
  const sample = {
    "README.md":
      "# Orbit API\n\nSmall example service for tracking releases.\n\n\n\nRun with npm start.\n",
    "src/client.ts":
      'export const endpoint = "https://demo.internal/v1"\nconst apiKey = "example-only-0000"\n\n\n\nexport function getRelease(id: string) {\n  return fetch(endpoint + "/releases/" + id)\n}',
    "src/notify.py":
      'def notify(message: str):\n    recipient = "demo@example.org"\n    print(recipient, message)',
    "src/routes.ts": "export function health() {\n  return { ok: true }\n}",
    "logs/server.log": Array.from(
      { length: 24 },
      (_, i) =>
        "2026-05-01 10:30:" +
        String(i).padStart(2, "0") +
        " INFO  worker=" +
        i +
        " completed release verification /v1/releases/" +
        i,
    ).join("\n"),
    ".env": "EXAMPLE=omit",
    "node_modules/demo/a.js": "omit",
  };
  $("budget").value = 800;
  $("focus").value = "src README";
  $("mode").value = "compact";
  $("format").value = "md";
  load(
    Object.entries(sample).map(([path, text]) => ({
      path,
      file: new File([text], path),
    })),
    "orbit-api",
    true,
  );
}
$("demo").onclick = () => {
  if (replace()) example();
};
language();
load();
