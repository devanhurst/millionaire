import { state } from "@/state/store";

// A value as the show writes it, after the game's currency symbol: "$64,000",
// "£500", and whole millions as "€1 MILLION". The symbol is whatever the host
// typed, written as is.
export function formatMoney(value: number, symbol: string = state.settings.currencySymbol): string {
  if (value >= 1_000_000 && value % 1_000_000 === 0) {
    return `${symbol}${(value / 1_000_000).toLocaleString("en")} MILLION`;
  }
  return `${symbol}${value.toLocaleString("en", { maximumFractionDigits: 0 })}`;
}
