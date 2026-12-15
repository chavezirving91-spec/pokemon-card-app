import { useEffect, useState } from "react";
import { ListsScreen } from "./components/ListsScreen";
import { SetPicker } from "./components/SetPicker";
import { SwipeScreen } from "./components/SwipeScreen";
import { getSet } from "./catalog";
import { useEraCatalog } from "./eraSets";
import { readRoute, type Route } from "./routes";
import { useBinder } from "./state";

export function App() {
  const [route, setRoute] = useState<Route>(() => readRoute());
  const { saveError } = useBinder();
  const eras = useEraCatalog();

  useEffect(() => {
    const onHash = () => setRoute(readRoute());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    if (route.name === "sets") document.title = "Binder";
    else if (route.name === "lists") document.title = "Lists · Binder";
    else document.title = `${getSet(route.setId)?.name ?? "Set"} · Binder`;
  }, [route, eras]);

  return (
    <div className="app">
      {saveError && route.name !== "sets" && <p className="banner pin">{saveError}</p>}
      {route.name === "sets" && <SetPicker />}
      {route.name === "swipe" && <SwipeScreen key={route.setId} setId={route.setId} focusCardId={route.cardId} />}
      {route.name === "lists" && <ListsScreen tab={route.tab} />}
    </div>
  );
}
