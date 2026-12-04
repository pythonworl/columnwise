import type { CleanupRule } from "./cleanup";

export type Intent = { status: "ready"; rule: CleanupRule; message: string } | { status: "clarify" | "unsupported"; message: string };
export function validateIntent(value: unknown, headers: string[]): Intent {
  if (!value || typeof value !== "object") throw new Error("Invalid assistant response.");
  const v = value as Record<string, unknown>;
  if (typeof v.message !== "string" || !v.message.trim() || v.message.length > 2000) throw new Error("Invalid assistant explanation.");
  if (v.status === "clarify" || v.status === "unsupported") return { status: v.status, message: v.message };
  if (v.status !== "ready" || !Number.isInteger(v.column) || (v.column as number) < 0 || (v.column as number) >= headers.length) throw new Error("The assistant proposed an invalid column. Please revise your request.");
  const column = v.column as number;
  if (v.operation === "deduplicate" && (v.keep === "first" || v.keep === "last")) return { status: "ready", rule: { kind: "deduplicate", column, keep: v.keep }, message: v.message };
  if (v.operation === "fill" && typeof v.value === "string" && v.value.trim() && v.value.length <= 500) return { status: "ready", rule: { kind: "fill", column, value: v.value }, message: v.message };
  throw new Error("The assistant proposed an unsupported or incomplete operation.");
}

export const intentSchema = {
  type: "object", additionalProperties: false,
  required: ["status", "operation", "column", "keep", "value", "message"],
  properties: {
    status: { type: "string", enum: ["ready", "clarify", "unsupported"] },
    operation: { type: ["string", "null"], enum: ["deduplicate", "fill", null] },
    column: { type: ["integer", "null"] },
    keep: { type: ["string", "null"], enum: ["first", "last", null] },
    value: { type: ["string", "null"] },
    message: { type: "string" },
  },
};
