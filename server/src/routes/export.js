import { Router } from "express";
import { exportUrlsCsv, exportSelectionText } from "../exporter.js";
import { httpError } from "../errors.js";

const router = Router();

// Whole-level CSV (existing Browse export button).
router.get("/export", (req, res, next) => {
  const { kind, service } = req.query;
  if (!service) return next(httpError(400, "service is required"));
  try {
    const csv = exportUrlsCsv(kind, service);
    res.set({
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${kind}s_${service}.csv"`,
    }).send(csv);
  } catch (err) {
    next(err);
  }
});

// Selected items as a .txt of URLs. Body: { items: [{entity_type, entity_id}], service }
router.post("/export/selection", (req, res, next) => {
  try {
    const { items, service } = req.body ?? {};
    if (!service) throw httpError(400, "service is required");
    if (!Array.isArray(items) || items.length === 0) throw httpError(400, "items is required");
    if (items.length > 2000) throw httpError(400, "too many items in one export");
    const { text, skipped } = exportSelectionText(items, service);
    res.set({
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Disposition": `attachment; filename="music-map-selected-${service}.txt"`,
      "X-Export-Skipped": String(skipped),
    }).send(text);
  } catch (err) {
    next(err);
  }
});

export default router;
