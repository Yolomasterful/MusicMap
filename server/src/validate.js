import { httpError } from "./errors.js";

export function parseYear(value) {
  if (value === undefined || value === null || String(value).trim() === "") return null;
  const s = String(value).trim();
  if (!/^\d{4}$/.test(s)) throw httpError(400, "year must be four digits, e.g. 1979");
  return Number(s);
}

export function parseOffset(value) {
  if (value === undefined || value === null || value === "") return 0;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0 || n > 10000) throw httpError(400, "offset must be a whole number");
  return n;
}

export function cleanQuery(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}
