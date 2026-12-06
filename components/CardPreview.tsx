"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { CardVisual, type CardVisualProps } from "@/components/CardVisual";

const CARD_WIDTH = 1200;
const CARD_HEIGHT = 1500;

/**
 * Scales the fixed 1200 x 1500 card into the available column. The card node
 * itself is never resized, which keeps typography and the exported PNG crisp.
 */
export function CardPreview(props: CardVisualProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const update = () => {
      const width = host.getBoundingClientRect().width;
      if (width > 0) setScale(width / CARD_WIDTH);
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(host);
    window.addEventListener("resize", update);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    <div
      ref={hostRef}
      className="relative w-full overflow-hidden rounded-[46px] bg-[#fbf6ec]"
      style={{ aspectRatio: `${CARD_WIDTH} / ${CARD_HEIGHT}` }}
    >
      <div
        className="absolute left-0 top-0 origin-top-left"
        style={{
          width: CARD_WIDTH,
          height: CARD_HEIGHT,
          transform: `scale(${scale})`,
        }}
      >
        <CardVisual {...props} />
      </div>
    </div>
  );
}
