# ContextLite

[简体中文](README.zh-CN.md) · [Downloads](https://github.com/xing58947-lgtm/ContextLite/releases/latest) · [Watch the 16-second demo](https://raw.githubusercontent.com/xing58947-lgtm/ContextLite/main/docs/demo.mp4) · [MIT](LICENSE)

Choose the code that fits your prompt. ContextLite masks common sensitive values, ranks files by keyword and shows which ones fit a token budget. Inspect the result before copying it into an AI chat.

![Offline demo with sample files, budget controls, signatures, redaction and XML export](docs/demo.gif)

**What changed in the demo?** The selected files start at 742 tokens. The pack uses 147 because a long log does not fit the 800-token budget once the prioritized code and formatting are included. Raising the budget brings the log back. This is an example of choosing what to share, not a universal savings rate.

## Try it

1. Open the built **ContextLite.html** in a current desktop Chrome or Edge, or launch **ContextLite.exe** from the Windows x64 package. No server, account, API key or install is needed. If you downloaded the source, build it first.
2. Click **Load demo**. A small synthetic repo includes a long log. The 800-token budget cannot fit the whole log after the prioritized files. Raise the budget to 8K to include it. Try **Signatures** or deselect a file.
3. Open a folder, drop files or paste text. Opening a folder or dropping replaces the workspace. Add files and Paste append to it. Switching from the demo to real files resets the demo budget and search terms.
4. Toggle a whole folder or individual files. Appending text keeps your exclusions. Check highlighted values, paths and omitted files. Copy or export Markdown/XML. Long previews are paged. Copy and export include the entire pack.

The Windows launcher writes the bundled interface to `%LOCALAPPDATA%\ContextLite` and opens it in an Edge or Chrome app window, falling back to the default HTML handler. The executable is unsigned. The standalone HTML opens the same interface directly.

## Screenshots

| Review masked values | Inspect signatures in XML |
| --- | --- |
| [![Masked values](docs/masking.png)](docs/masking.png) | [![Dark theme](docs/outline.png)](docs/outline.png) |

[Full workspace](docs/workspace.png) · [中文界面](docs/chinese.png)

## How to read the numbers

- **Source** sums tokens in selected text before masking, including selected files that exceed budget. Binary, ignored, deselected and rejected files are excluded.
- **Output** tokenizes the serialized text, including paths and delimiters, with the bundled GPT Tokenizer o200k_base encoding. No chat wrappers, instructions, generated text, agent activity or provider billing are counted. Other tokenizers can differ. A small file may grow.
- **Redactions** counts placeholder occurrences across selected source files and paths, including files skipped by budget. Identical matches in an import reuse a marker. Literal placeholder text may also count.
- Each case-insensitive search term scores 10 for a path hit, otherwise 1 for a body hit. Ties use path order. Greedy packing skips entire files that cannot fit and checks the final token count again. Signature mode keeps common declarations in Python and JS/TS, falling back to whitespace trimming when no declarations are found. This is a reading aid. It can omit important logic.

## CLI and development

Use Node.js 22+ and npm for development. The build bundles its dependencies. Go 1.24+ is only needed for the Windows launcher.

```sh
npm ci
npm test
npm run build
node dist/contextlite.cjs ./src --focus "login auth" --budget 8000 --mode outline --format md --out pack.md --report
```

Use a real input path in place of ./src. One directory or file is accepted. Modes are full, compact and outline. Formats are md and xml. Without --out, the pack goes to stdout. Stats go to stderr. --report includes masked paths. Output files are created exclusively. Exit codes are 0 for success, 1 for errors and 2 for an empty pack. The CLI skips symlinks. A release copy of contextlite.cjs needs Node but no npm install.

```sh
GOOS=windows GOARCH=amd64 go build -trimpath -ldflags="-s -w -H=windowsgui" -o dist/ContextLite.exe launcher_windows.go
```

On Windows PowerShell, set `$env:GOARCH="amd64"` then run the command starting at `go build`. For the optional browser smoke test, install Python Playwright with Chromium, build, then run `python smoke.py`. Set CHROME to an existing Chromium executable if needed.

## Privacy and limits

Read [the safety notes](SECURITY.md) before processing real files. Rules can miss secrets. The tool does not send data to an AI, save a restoration map or guarantee anonymization. Only process projects you trust. The CLI and interface share core.js. Third-party licenses are bundled in About and dist/THIRD_PARTY.txt. The Go license is in docs.
