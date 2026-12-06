import { useNavigate } from "react-router-dom";

export default function LinkButton({
  to,
  href,
  variant = "secondary",
  active = false,
  className = "",
  onClick,
  children,
  ...rest
}) {
  const navigate = useNavigate();
  const classes = ["btn", `btn-${variant}`, active && "active", className]
    .filter(Boolean)
    .join(" ");

  function handleClick(e) {
    onClick?.(e);
    if (to) navigate(to);
    else if (href) window.open(href, "_blank", "noopener,noreferrer");
  }

  return (
    <button type="button" className={classes} {...rest} onClick={handleClick}>
      {children}
    </button>
  );
}
