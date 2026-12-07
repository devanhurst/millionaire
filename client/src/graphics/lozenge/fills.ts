// The lozenges' fills, as CSS backgrounds.
export const LOZENGE_FILLS = {
  idle: "black",
  // A locked-in final answer.
  final: "#f99b1c",
  correct: "#00b04b",
  // The money strap's colours: blue fading to slate on the left; indigo
  // through purple and red to amber on the right. The two sides blend across
  // the middle, so they are separate layers (see MoneyStrap), and a pinwheel
  // of dark and pale rays spins out of the centre over both.
  money: "linear-gradient(#2c5a88, #2a5476 45%, #3a5770 72%, #4e6078)",
  moneyRight: "linear-gradient(#2e2672, #48286c 22%, #682a5c 42%, #7e2e34 58%, #844616 76%, #725410)",
  moneyRays: [
    "radial-gradient(ellipse 14% 45% at 60% 100%, #34460a99, #34460a00)",
    "radial-gradient(ellipse 7% 70% at 50% 50%, #0a1636f2, #0a163600)",
    "conic-gradient(from 0deg at 50% 50%, #0a1636 0deg, #0f1c40e6 24deg, #0a163600 50deg, #0a163600 130deg, #1b204ad9 156deg, #0a1636 178deg, #0c1838f2 192deg, #2a3c7acc 204deg, #24306a00 226deg, #0a163600 296deg, #0a1636bf 316deg, #08142ef2 334deg, #4a70a0 346deg, #3c618c99 352deg, #0a1636 360deg)",
  ].join(", "),
} as const;
