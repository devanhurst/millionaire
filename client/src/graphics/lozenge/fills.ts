// The lozenges' fills, as CSS backgrounds.
export const LOZENGE_FILLS = {
  idle: "black",
  // A locked-in final answer.
  final: "#f99b1c",
  correct: "#00b04b",
  // The money strap's colours: teal to grey on the left, purple through
  // brown to orange on the right. The two sides blend across the middle,
  // so they are separate layers (see MoneyStrap); the dark rays where they
  // meet go over both.
  money: "linear-gradient(#174a6a, #1a4864 30%, #3d4a55 60%, #4a4649)",
  moneyRight: "linear-gradient(#56286f, #552a62 30%, #5a3820 55%, #9a4a12 78%, #a24e10)",
  moneyRays:
    "conic-gradient(from 0deg at 52% 50%, #0a1450 0deg, #1a1a60cc 18deg, #0a145000 42deg, #0a145000 140deg, #12260acc 168deg, #050b25 182deg, #0a1230cc 196deg, #0a123000 222deg, #0a123000 318deg, #0b1236cc 340deg, #3a78b0 352deg, #0a1450 360deg)",
} as const;
