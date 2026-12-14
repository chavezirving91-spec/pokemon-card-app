export type Tab = "want" | "own" | "pass";

export type Route =
  | { name: "sets" }
  | { name: "swipe"; setId: string; cardId: string | null }
  | { name: "lists"; tab: Tab };

export function readRoute(hash = window.location.hash): Route {
  const body = hash.replace(/^#/, "");
  const [path, query = ""] = body.split("?");
  const parts = path.split("/").filter(Boolean);
  const params = new URLSearchParams(query);
  if (parts[0] === "set" && parts[1]) {
    return { name: "swipe", setId: decodeURIComponent(parts[1]), cardId: params.get("card") };
  }
  if (parts[0] === "lists") {
    const tab = parts[1];
    if (tab === "own" || tab === "pass" || tab === "want") return { name: "lists", tab };
    return { name: "lists", tab: "want" };
  }
  return { name: "sets" };
}

export function setsHref(): string {
  return "#/";
}

export function swipeHref(setId: string, cardId?: string): string {
  const base = `#/set/${encodeURIComponent(setId)}`;
  return cardId ? `${base}?card=${encodeURIComponent(cardId)}` : base;
}

export function listsHref(tab: Tab = "want"): string {
  return tab === "want" ? "#/lists" : `#/lists/${tab}`;
}
