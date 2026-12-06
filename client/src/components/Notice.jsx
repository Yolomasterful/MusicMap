
export default function Notice({ message }) {
  if (!message) return null;
  return (
    <div className={message.ok ? "previously-matched-note" : "auth-error"}>{message.text}</div>
  );
}
