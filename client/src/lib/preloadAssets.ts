// Images and fonts that otherwise load the first time a graphic shows them,
// which reads on air as a flicker (the Millionaire strap's band is the worst
// case: it is not used until the top prize is won). They total about 2.5 MB, so
// they are fetched and decoded once, up front.
const images = Object.values(
  import.meta.glob("../assets/images/**/*.{png,jpg,webp,svg}", { eager: true, query: "?url", import: "default" }),
) as string[];

const FONTS = ['1em "Conduit"', '1em "Copperplate"'];

export function preloadAssets() {
  for (const src of images) {
    const image = new Image();
    image.src = src;
    void image.decode().catch(() => {});
  }
  for (const font of FONTS) void document.fonts?.load(font).catch(() => {});
}
