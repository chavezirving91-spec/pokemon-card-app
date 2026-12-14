import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { emptyPersisted, loadPersisted, savePersisted } from "./storage";
import type { DecisionRecord, Persisted, Settings, Status } from "./types";

type UndoResult = { cardId: string; setId: string } | null;

type BinderApi = {
  decisions: Persisted["decisions"];
  history: Persisted["history"];
  settings: Settings;
  saveError: string | null;
  canUndo: boolean;
  setStatus: (cardId: string, setId: string, status: Status | null) => void;
  undo: () => UndoResult;
  updateSettings: (patch: Partial<Settings>) => void;
  replaceDecisions: (decisions: Record<string, DecisionRecord>) => void;
  mergeDecisions: (decisions: Record<string, DecisionRecord>) => void;
};

const BinderContext = createContext<BinderApi | null>(null);

export function BinderProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Persisted>(() => loadPersisted());
  const [saveError, setSaveError] = useState<string | null>(null);
  const dataRef = useRef(data);
  dataRef.current = data;

  useEffect(() => {
    setSaveError(savePersisted(data));
  }, [data]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === "binder.v1" && event.newValue) {
        try {
          setData(loadPersisted());
        } catch {
          /* keep the in-memory lists */
        }
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const setStatus = useCallback((cardId: string, setId: string, status: Status | null) => {
    setData((prev) => {
      const current = prev.decisions[cardId] ?? null;
      if (status == null && !current) return prev;
      if (status && current?.status === status) return prev;
      const decisions = { ...prev.decisions };
      if (status == null) delete decisions[cardId];
      else decisions[cardId] = { status, setId, at: Date.now() };
      const history = [...prev.history, { cardId, prev: current }].slice(-40);
      return { ...prev, decisions, history };
    });
  }, []);

  const undo = useCallback((): UndoResult => {
    const prev = dataRef.current;
    const last = prev.history[prev.history.length - 1];
    if (!last) return null;
    const setId = last.prev?.setId ?? prev.decisions[last.cardId]?.setId ?? "";
    setData((current) => {
      const entry = current.history[current.history.length - 1];
      if (!entry || entry.cardId !== last.cardId) return current;
      const decisions = { ...current.decisions };
      if (entry.prev) decisions[entry.cardId] = entry.prev;
      else delete decisions[entry.cardId];
      return { ...current, decisions, history: current.history.slice(0, -1) };
    });
    return { cardId: last.cardId, setId };
  }, []);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setData((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  }, []);

  const replaceDecisions = useCallback((decisions: Record<string, DecisionRecord>) => {
    setData((prev) => ({ ...prev, decisions, history: [] }));
  }, []);

  const mergeDecisions = useCallback((incoming: Record<string, DecisionRecord>) => {
    setData((prev) => ({ ...prev, decisions: { ...prev.decisions, ...incoming }, history: [] }));
  }, []);

  const api = useMemo<BinderApi>(
    () => ({
      decisions: data.decisions,
      history: data.history,
      settings: data.settings,
      saveError,
      canUndo: data.history.length > 0,
      setStatus,
      undo,
      updateSettings,
      replaceDecisions,
      mergeDecisions,
    }),
    [data, saveError, setStatus, undo, updateSettings, replaceDecisions, mergeDecisions],
  );

  return <BinderContext.Provider value={api}>{children}</BinderContext.Provider>;
}

export function useBinder(): BinderApi {
  const value = useContext(BinderContext);
  if (!value) throw new Error("useBinder must be used inside BinderProvider");
  return value;
}

export { emptyPersisted };
