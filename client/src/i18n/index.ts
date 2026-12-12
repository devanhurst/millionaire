import { createI18n } from "vue-i18n";

type Messages = { [key: string]: string | Messages };

function merge(target: Messages, source: Messages): Messages {
  for (const [key, value] of Object.entries(source)) {
    const existing = target[key];
    target[key] =
      typeof value === "object" && typeof existing === "object" ? merge(existing, value) : value;
  }
  return target;
}

// Each locale is a folder of JSON files that deep-merge into one dictionary.
const files = import.meta.glob<Messages>("./locales/*/*.json", { eager: true, import: "default" });

const messages: Record<string, Messages> = {};
for (const [path, file] of Object.entries(files)) {
  const locale = path.split("/")[2]!;
  messages[locale] = merge(messages[locale] ?? {}, file);
}

export const i18n = createI18n({
  legacy: false,
  locale: "en",
  fallbackLocale: "en",
  messages,
  datetimeFormats: {},
  numberFormats: {},
});

// For code outside a component: state, libs and composables.
export function translate(key: string, named?: Record<string, unknown>, plural?: number): string {
  const t = i18n.global.t as (...args: unknown[]) => string;
  return plural === undefined ? t(key, named ?? {}) : t(key, named ?? {}, plural);
}
