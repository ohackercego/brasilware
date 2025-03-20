import React, { createContext, useContext, useState, useCallback } from "react";
import translations from "@/lib/i18n";
import useLocalStorage from "@/hooks/useLocalStorage";

type Language = "pt-BR" | "en-US" | "es-ES";

interface I18nContextType {
  language: Language;
  changeLanguage: (lang: Language) => void;
  t: (key: string, params?: Record<string, string>) => string;
}

const I18nContext = createContext<I18nContextType>({
  language: "pt-BR",
  changeLanguage: () => {},
  t: (key) => key,
});

interface I18nProviderProps {
  children: React.ReactNode;
  defaultLanguage?: Language;
}

export function I18nProvider({
  children,
  defaultLanguage = "pt-BR",
}: I18nProviderProps) {
  const [language, setLanguage] = useLocalStorage<Language>("ui-language", defaultLanguage);

  const getTranslation = useCallback(
    (key: string, params?: Record<string, string>): string => {
      // Get the translation object for the current language, or fallback to default
      const langTranslations = translations[language] || translations["pt-BR"];

      // Get the translated string or fallback to key
      let text = langTranslations[key] || key;

      // Replace parameters if they exist
      if (params) {
        Object.entries(params).forEach(([param, value]) => {
          text = text.replace(`{{${param}}}`, value);
        });
      }

      return text;
    },
    [language]
  );

  const changeLanguage = useCallback(
    (lang: Language) => {
      setLanguage(lang);
    },
    [setLanguage]
  );

  const value = {
    language,
    changeLanguage,
    t: getTranslation,
  };

  return (
    <I18nContext.Provider value={value}>
      {children}
    </I18nContext.Provider>
  );
}

export const useTranslation = () => {
  const context = useContext(I18nContext);

  if (context === undefined) {
    throw new Error("useTranslation must be used within an I18nProvider");
  }

  return context;
};
