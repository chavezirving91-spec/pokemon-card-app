const USD = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const EUR = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function money(amount: number, currency: "USD" | "EUR" = "USD"): string {
  return (currency === "EUR" ? EUR : USD).format(amount);
}

export function formatApiDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const match = /^(\d{4})\/(\d{2})\/(\d{2})/.exec(value);
  if (!match) return value;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function formatAgo(timestamp: number): string {
  const seconds = Math.max(0, Math.round((Date.now() - timestamp) / 1000));
  if (seconds < 45) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 36) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  return `${days} days ago`;
}

const TYPE_LETTER: Record<string, string> = {
  Grass: "G",
  Fire: "R",
  Water: "W",
  Lightning: "L",
  Psychic: "P",
  Fighting: "F",
  Darkness: "D",
  Metal: "M",
  Dragon: "N",
  Fairy: "Y",
  Colorless: "C",
};

export function typeLetter(type: string): string {
  return TYPE_LETTER[type] ?? type.slice(0, 1).toUpperCase();
}

export function typeSlug(type: string): string {
  return type.toLowerCase().replace(/[^a-z0-9]+/g, "-");
}
