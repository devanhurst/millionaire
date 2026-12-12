import { state } from "@/state/store";

// A value as the show writes it, after the game's currency symbol: "$64,000",
// "£500". The symbol is whatever the host typed, written as is.
export function formatMoney(value: number, symbol: string = state.settings.currencySymbol): string {
  // Whole amounts have no decimals; anything with cents shows both digits.
  const fraction = Number.isInteger(value) ? 0 : 2;
  return `${symbol}${value.toLocaleString("en", { minimumFractionDigits: fraction, maximumFractionDigits: fraction })}`;
}

// A rung of the money tree. The top rung, when it is exactly a million, is
// written "$1 MILLION", as on the show; every other amount is a plain number.
export function formatRung(value: number, isTop: boolean, symbol: string = state.settings.currencySymbol): string {
  if (isTop && value === 1_000_000) return `${symbol}1 MILLION`;
  return formatMoney(value, symbol);
}
