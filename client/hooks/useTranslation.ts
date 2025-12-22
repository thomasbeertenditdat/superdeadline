import { useState, useEffect, useCallback } from "react";
import { LanguageCode, DEFAULT_SETTINGS } from "@/lib/types";
import { getTranslation } from "@/lib/translations";
import * as storage from "@/lib/storage";

export function useTranslation() {
  const [language, setLanguage] = useState<LanguageCode>("auto");

  useEffect(() => {
    loadLanguage();
  }, []);

  const loadLanguage = useCallback(async () => {
    const settings = await storage.getSettings();
    setLanguage(settings.language);
  }, []);

  const t = useCallback(
    (key: Parameters<typeof getTranslation>[1]) => {
      return getTranslation(language, key);
    },
    [language]
  );

  const refreshLanguage = useCallback(async () => {
    await loadLanguage();
  }, [loadLanguage]);

  return { t, language, refreshLanguage };
}
