import countries from "i18n-iso-countries";
import locale from "i18n-iso-countries/langs/en.json";
countries.registerLocale(locale);

export const getCountryName = (code: string) => {
  return countries.getName(code.toUpperCase(), "en");
};
