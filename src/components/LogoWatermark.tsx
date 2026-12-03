import { useEffect, useState } from "react";
import { logoMarkImage } from "../data/media";

/**
 * One large, faint logo mark (no caption) fixed in the centre of the screen (client request).
 * It fades in once the visitor scrolls past the hero ("from the second page")
 * and then stays perfectly still while every section scrolls beneath it.
 *
 * It sits above the sections (their backgrounds are opaque, so anything
 * behind them would be hidden) but uses `mix-blend-mode: screen`: on the dark
 * backgrounds it shows as a soft lighter shape, while white text is left
 * untouched -- so it reads as a watermark behind the text.
 */
export default function LogoWatermark() {
  const [pastHero, setPastHero] = useState(false);

  useEffect(() => {
    const hero = document.getElementById("top");
    if (!hero) return;
    // "Past the hero" once less than a fifth of it is left on screen. Checked on
    // every scroll, which is immediate and reliable (an IntersectionObserver
    // can report late, e.g. in a background tab).
    const update = () => setPastHero(hero.getBoundingClientRect().bottom < window.innerHeight * 0.2);
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  if (!logoMarkImage) return null;
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-[5] flex items-center justify-center mix-blend-screen transition-opacity duration-700"
      style={{ opacity: pastHero ? 1 : 0 }}
    >
      <img
        src={logoMarkImage}
        alt=""
        draggable={false}
        className="h-[78vh] max-h-[860px] w-auto select-none opacity-[0.07]"
      />
    </div>
  );
}
