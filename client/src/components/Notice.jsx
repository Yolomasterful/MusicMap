// Green note for success, red box for errors. Renders nothing when there is no message.
export default function Notice({ message }) {
  if (!message) return null;
  return (
    <div className={message.ok ? "previously-matched-note" : "auth-error"}>{message.text}</div>
  );
}
