import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { coverUrl } from "../api.js";
import { useFavorites } from "../favorites.jsx";

export function Cover({ rgId, alt = "", size = 250, className = "" }) {
  const [failed, setFailed] = useState(false);
  const src = rgId && !failed ? coverUrl(rgId, size) : null;
  if (!src) {
    return <div className={`cover cover-placeholder ${className}`} role="img" aria-label={alt}>♪</div>;
  }
  return (
    <img className={`cover ${className}`} src={src} alt={alt} loading="lazy"
         onError={() => setFailed(true)} />
  );
}

export function SelectBox({ checked, onToggle, inline = false }) {
  return (
    <button
      type="button"
      className={`select-box${checked ? " on" : ""}${inline ? " inline" : ""}`}
      aria-pressed={checked}
      aria-label={checked ? "Deselect" : "Select"}
      onClick={(e) => { e.stopPropagation(); onToggle(); }}
    >
      {checked ? "✓" : ""}
    </button>
  );
}

export function FavoriteButton({ type, id, pill = false }) {
  const { isFavorite, toggle } = useFavorites();
  const on = isFavorite(type, id);
  const label = on ? "Remove from favorites" : "Add to favorites";

  function onClick(e) {
    e.preventDefault();
    e.stopPropagation();
    toggle(type, id).catch((err) => alert(err.message));
  }

  if (pill) {
    return (
      <button type="button" className={`favorite-btn${on ? " active" : ""}`}
              aria-pressed={on} onClick={onClick}>
        {on ? "♥ Saved" : "♡ Save"}
      </button>
    );
  }
  return (
    <button type="button" className={`fav-icon${on ? " on" : ""}`}
            aria-pressed={on} aria-label={label} title={label} onClick={onClick}>
      {on ? "★" : "☆"}
    </button>
  );
}

export function Card({
  variant = "album", rgId, title, subtitle, to, onClick,
  selected = false, select, favorite,
}) {
  const navigate = useNavigate();
  const handler = onClick ?? (to ? () => navigate(to) : null);
  const cls = `${variant}-card${selected ? " selected" : ""}`;
  const body = (
    <>
      <Cover rgId={rgId} alt={title} />
      <div className="card-body">
        <h3>{title}</h3>
        {subtitle && <p>{subtitle}</p>}
      </div>
    </>
  );
  return (
    <div className="card-wrap">
      {handler
        ? <button type="button" className={cls} onClick={handler}>{body}</button>
        : <div className={cls}>{body}</div>}
      {select && <SelectBox checked={select.checked} onToggle={select.onToggle} />}
      {favorite && <FavoriteButton type={favorite.type} id={favorite.id} />}
    </div>
  );
}
