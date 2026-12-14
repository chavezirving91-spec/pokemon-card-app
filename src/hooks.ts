import { useCallback, useEffect, useRef, useState } from "react";
import { apiErrorMessage, loadSet, readCache } from "./api";
import type { Card } from "./types";

export function useSetCards(setId: string) {
  const cached = readCache(setId);
  const [cards, setCards] = useState<Card[] | null>(cached?.cards ?? null);
  const [savedAt, setSavedAt] = useState<number | null>(cached?.fetchedAt ?? null);
  const [loading, setLoading] = useState(cached == null);
  const [error, setError] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);
  const forceRef = useRef(false);

  useEffect(() => {
    const hit = readCache(setId);
    setCards(hit?.cards ?? null);
    setSavedAt(hit?.fetchedAt ?? null);
    setLoading(hit == null);
    setError(null);
    setStale(false);
    const force = forceRef.current;
    forceRef.current = false;
    const controller = new AbortController();
    loadSet(setId, { force, signal: controller.signal })
      .then((result) => {
        setCards(result.cards);
        setSavedAt(result.savedAt);
        setStale(result.stale);
        setError(result.error);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(apiErrorMessage(err));
        setLoading(false);
      });
    return () => controller.abort();
  }, [setId, reloadToken]);

  const reload = useCallback(() => {
    forceRef.current = true;
    setLoading(true);
    setReloadToken((token) => token + 1);
  }, []);

  return { cards, savedAt, loading, error, stale, reload };
}

export function useSets(setIds: string[]) {
  const key = [...setIds].sort().join("|");
  const [byId, setById] = useState<Record<string, Card[]>>({});
  const [loadingIds, setLoadingIds] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [token, setToken] = useState(0);
  const forceRef = useRef(false);

  useEffect(() => {
    const ids = key ? key.split("|") : [];
    const seeded: Record<string, Card[]> = {};
    const missing: string[] = [];
    for (const id of ids) {
      const hit = readCache(id);
      if (hit) seeded[id] = hit.cards;
      else missing.push(id);
    }
    setById(seeded);
    setLoadingIds(missing);
    setErrors({});
    const force = forceRef.current;
    forceRef.current = false;
    let cancel = false;
    Promise.all(
      ids.map(async (id) => {
        try {
          const result = await loadSet(id, { force });
          return { id, cards: result.cards as Card[] | null, error: result.stale ? result.error : null };
        } catch (err) {
          return { id, cards: null, error: apiErrorMessage(err) };
        }
      }),
    ).then((results) => {
      if (cancel) return;
      const next: Record<string, Card[]> = {};
      const nextErrors: Record<string, string> = {};
      for (const result of results) {
        if (result.cards) next[result.id] = result.cards;
        if (result.error && !result.cards) nextErrors[result.id] = result.error;
      }
      setById(next);
      setErrors(nextErrors);
      setLoadingIds([]);
    });
    return () => {
      cancel = true;
    };
  }, [key, token]);

  const reload = useCallback(() => {
    forceRef.current = true;
    setToken((value) => value + 1);
  }, []);

  return { byId, loadingIds, errors, reload };
}
