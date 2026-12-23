// The lozenges' fills, as CSS backgrounds.
export const LOZENGE_FILLS = {
  idle: "black",
  // A locked-in final answer.
  final: "#f99b1c",
  correct: "#00b04b",
  // The money strap's colours: blue fading to slate on the left; indigo
  // through purple and red to amber on the right. The two sides blend across
  // the middle, so they are separate layers (see MoneyStrap), and a pinwheel
  // of broad dark rays spins out of the centre over both, with a pale blue
  // one pointing up and a little to the right.
  money: "linear-gradient(#2c5a88, #2a5476 45%, #3a5770 72%, #4e6078)",
  moneyRight: "linear-gradient(#2e2672, #48286c 22%, #682a5c 42%, #7e2e34 58%, #844616 76%, #725410)",
  moneyRays: [
    "radial-gradient(ellipse 14% 45% at 60% 100%, #34460a99, #34460a00)",
    "radial-gradient(ellipse 7% 70% at 50% 50%, #0a1636f2, #0a163600)",
    "conic-gradient(from 0deg at 50% 50%, #3a5e92 0deg, #4a70a0 6deg, #4a70a0 22deg, #2c4a80e6 36deg, #0f1c40d9 54deg, #0a163600 80deg, #0a163600 112deg, #1b204ad9 140deg, #0a1636 166deg, #0c1838f2 186deg, #2a3c7acc 210deg, #2a3c7a99 228deg, #24306a00 256deg, #0a163600 276deg, #0a1636bf 300deg, #08142ef2 324deg, #0f1e48 340deg, #24406f 350deg, #3a5e92 360deg)",
  ].join(", "),
} as const;
