import { createContext, useContext, useState } from "react";

const Preferences = createContext(null);
export function WorkspacePreferences({ children }) {
  const [autoRefresh, setValue] = useState(() => localStorage.getItem("loadpool-auto-refresh") !== "off");
  function setAutoRefresh(value) {
    setValue(value);
    localStorage.setItem("loadpool-auto-refresh", value ? "on" : "off");
  }
  return <Preferences.Provider value={{ autoRefresh, setAutoRefresh }}>{children}</Preferences.Provider>;
}
export function useWorkspacePreferences() { return useContext(Preferences); }
