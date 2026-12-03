// Toolbar shown above a list while items can be selected.
export default function SelectionBar({ count, total, onSelectAll, onClear, actions }) {
  return (
    <div className="selection-bar">
      <span>
        <strong>{count}</strong> selected{total != null && ` of ${total}`}
      </span>
      <div className="row-actions">
        {onSelectAll && (
          <button type="button" className="btn btn-ghost" onClick={onSelectAll} disabled={!total}>
            Select all
          </button>
        )}
        {onClear && (
          <button type="button" className="btn btn-ghost" onClick={onClear} disabled={!count}>
            Clear
          </button>
        )}
        {actions}
      </div>
    </div>
  );
}
