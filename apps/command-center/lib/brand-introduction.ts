export const BRAND_INTRO_DELAY_MS = 320;

// One authored sequence for sign-in and restored-session introductions.
export function animateBrandIntroduction(brand: HTMLElement, target: DOMRect, width: number): Animation[] {
  const symbol = brand.querySelector<HTMLElement>("[data-brand-symbol]");
  const name = brand.querySelector<HTMLElement>("[data-brand-name]");
  const descriptor = brand.querySelector<HTMLElement>("[data-brand-descriptor]");
  const line = brand.querySelector<HTMLElement>("[data-brand-line]");
  const lineFill = brand.querySelector<HTMLElement>("[data-brand-line-fill]");
  const lineSweep = brand.querySelector<HTMLElement>("[data-brand-line-sweep]");
  if (!symbol || !name || !descriptor || !line || !lineFill || !lineSweep) return [];
  const bounds = brand.getBoundingClientRect();
  const scale = width / bounds.width;
  const centeredX = innerWidth / 2 - (bounds.x + bounds.width / 2);
  const centeredY = innerHeight / 2 - (bounds.y + bounds.height / 2);
  const finalX = target.x + target.width / 2 - (bounds.x + bounds.width / 2);
  const finalY = target.y + target.height / 2 - (bounds.y + bounds.height / 2);
  const centered = `translate(${centeredX}px, ${centeredY}px) scale(${scale})`;
  const iconOffset = (bounds.width - symbol.getBoundingClientRect().width) / 2;
  return [
    brand.animate([
      { transform: centered, offset: 0 },
      { transform: centered, offset: .68, easing: "cubic-bezier(.65,0,.2,1)" },
      { transform: `translate(${finalX}px, ${finalY}px) scale(${target.width / bounds.width})` },
    ], { duration: 2800, delay: BRAND_INTRO_DELAY_MS, fill: "both" }),
    symbol.animate([
      { opacity: 0, transform: `translateX(${iconOffset}px) scale(.78)`, offset: 0, easing: "cubic-bezier(.16,1,.3,1)" },
      { opacity: 1, transform: `translateX(${iconOffset}px)`, offset: .15 },
      { opacity: 1, transform: `translateX(${iconOffset}px)`, offset: .25, easing: "cubic-bezier(.65,0,.2,1)" },
      { opacity: 1, transform: "none", offset: .52 },
      { opacity: 1, transform: "none" },
    ], { duration: 1800, delay: BRAND_INTRO_DELAY_MS, fill: "both" }),
    name.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 400, delay: BRAND_INTRO_DELAY_MS + 800, fill: "both", easing: "cubic-bezier(.16,1,.3,1)",
    }),
    descriptor.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 350, delay: BRAND_INTRO_DELAY_MS + 1350, fill: "both", easing: "cubic-bezier(.16,1,.3,1)",
    }),
    line.animate([
      { opacity: 0, transform: "scaleY(2)", offset: 0 },
      { opacity: 1, transform: "scaleY(2)", offset: .3 },
      { opacity: 1, transform: "scaleY(2)", offset: .8 },
      { opacity: .8, transform: "scaleY(1)" },
    ], { duration: 1000, delay: BRAND_INTRO_DELAY_MS + 800, fill: "both" }),
    lineFill.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], {
      duration: 650, delay: BRAND_INTRO_DELAY_MS + 800, fill: "both", easing: "cubic-bezier(.3,.1,.2,1)",
    }),
    lineSweep.animate([
      { opacity: 0, transform: "translateX(-100%)", offset: 0 },
      { opacity: 1, offset: .1 },
      { opacity: 1, offset: .85 },
      { opacity: 0, transform: "translateX(420%)" },
    ], { duration: 650, delay: BRAND_INTRO_DELAY_MS + 1150, fill: "both", easing: "cubic-bezier(.3,.1,.2,1)" }),
  ];
}

export function animateBrandAtmosphere(background: HTMLElement): Animation {
  return background.animate([
    { opacity: .08, offset: 0 }, { opacity: .24, offset: .18 },
    { opacity: .7, offset: .5 }, { opacity: 1 },
  ], { duration: 1900, fill: "both", pseudoElement: "::before", easing: "cubic-bezier(.3,.1,.2,1)" });
}

export async function decodeBrand(brand: HTMLElement): Promise<void> {
  await Promise.all(Array.from(brand.querySelectorAll("img"), image => image.decode().catch(() => undefined)));
}
