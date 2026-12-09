export function driverInitials(name: string, email = ""): string {
  const parts = name.trim().split(/\s+/u).filter(Boolean);
  if (parts.length > 1) {
    return (Array.from(parts[0])[0] + Array.from(parts[parts.length - 1])[0]).toLocaleUpperCase();
  }
  const letters = Array.from(parts[0] || email.trim() || "Driver");
  return letters.slice(0, 2).join("").toLocaleUpperCase();
}
