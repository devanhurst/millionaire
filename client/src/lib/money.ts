export const formatMoney = (value: number) => {
  if (value === 1000000) return "$1 MILLION";
  return `$${value.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
};
