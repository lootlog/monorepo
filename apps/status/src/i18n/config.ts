import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import status from "./translations/status.json";

void i18n.use(initReactI18next).init({
  resources: {
    pl: {
      translation: {
        status,
      },
    },
  },
  lng: "pl",
  fallbackLng: "pl",
  interpolation: {
    escapeValue: false,
  },
  react: {
    useSuspense: false,
  },
  returnNull: false,
});
