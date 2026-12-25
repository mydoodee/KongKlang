import { en } from "./en";
import { th } from "./th";

export type Locale = "th" | "en";

export function getDictionary(locale: Locale = "th") {
  return locale === "en" ? en : th;
}
