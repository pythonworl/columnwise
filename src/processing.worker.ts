import { readFile, exportWorkbook } from "./core/files";
import { baselineMatcher } from "./core/matcher";
import { mergeTables } from "./core/merge";

self.onmessage = async ({ data }) => {
  try {
    let result;
    if (data.type === "read")
      result = readFile(data.name, data.buffer, data.sheet);
    else if (data.type === "match")
      result = await baselineMatcher.match(data.a, data.b);
    else if (data.type === "merge")
      result = mergeTables(data.a, data.b, data.mapping, data.options);
    else if (data.type === "export") result = exportWorkbook(data.merged);
    else throw new Error("Unknown processing operation.");
    self.postMessage({ id: data.id, result });
  } catch (error) {
    self.postMessage({
      id: data.id,
      error: error instanceof Error ? error.message : "Processing failed.",
    });
  }
};
