import { useContext, useEffect, useState, type ReactNode } from "react";
import { languages, LanguageContext, useTranslation, type Language } from "../utils/language";

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(() => {
    const saved = localStorage.getItem("gotru-language");
    return saved && Object.hasOwn(languages, saved) ? saved as Language : "en";
  });
  useEffect(() => { localStorage.setItem("gotru-language", language); document.documentElement.lang = language; }, [language]);
  return <LanguageContext.Provider value={{ language, setLanguage }}>{children}</LanguageContext.Provider>;
}
export function LanguageSelector() {
  const { language, setLanguage } = useContext(LanguageContext);
  const t = useTranslation();
  return <label style={{ position: "fixed", top: 8, right: 12, zIndex: 100, display: "flex", alignItems: "center", gap: 6, background: "#101923", color: "#e2e8f0", padding: "6px 9px", borderRadius: 8, fontSize: 12 }}>{t("Language")} <select aria-label={t("Language")} value={language} onChange={event => setLanguage(event.target.value as Language)} style={{ background: "#101923", color: "#e2e8f0", border: "1px solid #425364", borderRadius: 4 }}>{Object.entries(languages).map(([code, name]) => <option value={code} key={code}>{name}</option>)}</select></label>;
}
