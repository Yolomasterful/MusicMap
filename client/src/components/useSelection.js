import { useCallback, useState } from "react";

// Set of selected ids with toggle / select-all / clear.
export function useSelection() {
  const [selected, setSelected] = useState(() => new Set());

  const toggle = useCallback((id) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const setAll = useCallback((ids) => setSelected(new Set(ids)), []);
  const clear = useCallback(() => setSelected(new Set()), []);
  const has = useCallback((id) => selected.has(id), [selected]);

  return { selected, has, toggle, setAll, clear, size: selected.size };
}
