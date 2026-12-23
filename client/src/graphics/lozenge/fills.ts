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
  // The lifelines lozenge: pink light between the lifelines, blue around them
  // and mauve at the ends, streaked with faint rays from the centre.
  lifelines: [
    "repeating-conic-gradient(from 8deg at 50% 50%, #ffffff00 0deg, #ffffff1f 3deg, #ffffff00 7deg, #0a163626 12deg, #ffffff00 17deg)",
    "radial-gradient(ellipse 9% 90% at 39% 50%, #c878b4, #c878b400)",
    "radial-gradient(ellipse 9% 90% at 61% 50%, #c878b4, #c878b400)",
    "linear-gradient(to right, #5e3f74, #565a86 14%, #5c86b8 27%, #7f7fb6 39%, #6a94c6 50%, #7f7fb6 61%, #5c86b8 73%, #565a86 86%, #5e3f74)",
  ].join(", "),
} as const;
