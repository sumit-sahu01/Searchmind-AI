export function group(date) {
  const d = new Date(date),
    now = new Date();
  if (d.toDateString() === now.toDateString()) return "Today";
  now.setDate(now.getDate() - 1);
  return d.toDateString() === now.toDateString()
    ? "Yesterday"
    : d.toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
}
