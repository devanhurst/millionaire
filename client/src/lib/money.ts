import { state } from "@/state/store";

// The currencies the control page offers. Any ISO 4217 code formats, but these
// are the ones whose symbols the graphics' fonts (Conduit and Copperplate) have:
// the rupee, won, peso and shekel signs, and the ł of złoty, would fall back to
// a system font on air.
export const CURRENCIES: { code: string; name: string }[] = [
  { code: "USD", name: "US dollar" },
  { code: "CAD", name: "Canadian dollar" },
  { code: "AUD", name: "Australian dollar" },
  { code: "NZD", name: "New Zealand dollar" },
  { code: "GBP", name: "Pound sterling" },
  { code: "EUR", name: "Euro" },
  { code: "JPY", name: "Japanese yen" },
  { code: "CNY", name: "Chinese yuan" },
  { code: "MXN", name: "Mexican peso" },
  { code: "BRL", name: "Brazilian real" },
  { code: "ZAR", name: "South African rand" },
  { code: "CHF", name: "Swiss franc" },
  { code: "SEK", name: "Swedish krona" },
  { code: "NOK", name: "Norwegian krone" },
  { code: "DKK", name: "Danish krone" },
];

const formatters = new Map<string, Intl.NumberFormat>();

function formatter(currency: string): Intl.NumberFormat {
  let found = formatters.get(currency);
  if (!found) {
    try {
      // The narrow symbol, so a Canadian game reads "$1,000", not "CA$1,000".
      found = new Intl.NumberFormat("en", {
        style: "currency",
        currency,
        currencyDisplay: "narrowSymbol",
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
      });
    } catch {
      // Not a currency code Intl knows: fall back to dollars.
      found = formatter("USD");
    }
    formatters.set(currency, found);
  }
  return found;
}

// A value as the show writes it: "$64,000", "£500".
export function formatMoney(value: number, currency: string = state.settings.currency): string {
  return formatter(currency).format(value);
}

// A rung of the money tree. The top rung, when it is exactly a million, is
// written "$1 MILLION", as on the show; every other amount is a plain number.
export function formatRung(value: number, isTop: boolean, currency: string = state.settings.currency): string {
  if (isTop && value === 1_000_000) return `${formatter(currency).format(1)} MILLION`;
  return formatMoney(value, currency);
}
