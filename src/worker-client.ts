const worker = new Worker(new URL("./processing.worker.ts", import.meta.url), {
  type: "module",
});
let nextId = 0;
const requests = new Map<
  number,
  { resolve: (value: any) => void; reject: (error: Error) => void }
>();
worker.onmessage = ({ data }) => {
  const pending = requests.get(data.id);
  if (!pending) return;
  requests.delete(data.id);
  if (data.error) pending.reject(new Error(data.error));
  else pending.resolve(data.result);
};
worker.onerror = () => {
  requests.forEach((request) =>
    request.reject(
      new Error(
        "Background processing failed. Reload the page and try a smaller file.",
      ),
    ),
  );
  requests.clear();
};
export function processData<T>(operation: Record<string, unknown>): Promise<T> {
  return new Promise((resolve, reject) => {
    const id = nextId++;
    requests.set(id, { resolve, reject });
    worker.postMessage({ ...operation, id });
  });
}
