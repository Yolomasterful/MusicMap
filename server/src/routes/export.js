import { Router } from "express";
import { exportUrlsCsv } from "../exporter.js";
import { httpError } from "../errors.js";

const router = Router();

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

export default router;
