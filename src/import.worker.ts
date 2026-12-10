import { parseFile } from "./importer";
self.onmessage = async (e: MessageEvent<{ files: File[]; source: string }>) => {
  try {
    const results = [];
    for (let i = 0; i < e.data.files.length; i++) {
      const file = e.data.files[i];
      self.postMessage({ type: "progress", file: file.name, percent: 0 });
      const result = await parseFile(file, e.data.source, (p) =>
        self.postMessage({ type: "progress", file: file.name, percent: p }),
      );
      results.push(result);
    }
    self.postMessage({ type: "done", results });
  } catch (e) {
    self.postMessage({
      type: "error",
      message: e instanceof Error ? e.message : "Import failed.",
    });
  }
};
