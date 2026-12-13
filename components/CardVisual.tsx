"use client";

import { forwardRef, useLayoutEffect, useRef, useState } from "react";
import { getCropImageStyle } from "@/lib/crop";
import { milestoneMeta } from "@/lib/milestones";
import { getCardNameFontSize, getInitials } from "@/lib/names";
import type { Participant, UploadedPhoto } from "@/lib/types";

export interface CardVisualProps {
  participant: Pick<Participant, "milestone" | "skillBadges">;
  displayName: string;
  photo: UploadedPhoto | null;
  bakedPhotoUrl?: string | null;
}

/**
 * The exact artwork captured for export. All sizing is absolute against a
 * 1076 x 1913 stage so the on-screen preview and the PNG are identical.
 */
export const CardVisual = forwardRef<HTMLDivElement, CardVisualProps>(function CardVisual(
  { participant, displayName, photo, bakedPhotoUrl },
  ref,
) {
  const meta = milestoneMeta(participant.milestone);
  const isGold = participant.milestone === 1;
  const safeName = displayName.trim() || "GDG Member";

  const nameRef = useRef<HTMLHeadingElement>(null);
  const [nameFontSize, setNameFontSize] = useState(() => getCardNameFontSize(safeName));

  /**
   * Shrink the name until it truly fits two lines inside the dedicated name zone.
   * Length-based sizing covers normal names, while unbroken strings need real
   * measurement to avoid line-clamp clipping.
   */
  useLayoutEffect(() => {
    const node = nameRef.current;
    if (!node) return;

    let cancelled = false;

    const countNameLines = () => {
      const range = document.createRange();
      range.selectNodeContents(node);
      const lineTops = new Set(
        Array.from(range.getClientRects(), (rect) => Math.round(rect.top)),
      );
      return lineTops.size;
    };

    const fitName = () => {
      if (cancelled || !nameRef.current) return;

      let size = getCardNameFontSize(safeName);
      node.style.fontSize = `${size}px`;

      while (size > 32 && (countNameLines() > 2 || node.scrollHeight > 280)) {
        size -= 2;
        node.style.fontSize = `${size}px`;
      }

      setNameFontSize(size);
    };

    fitName();
    void document.fonts.ready.then(() => {
      if (!cancelled) fitName();
    });

    return () => {
      cancelled = true;
    };
  }, [safeName]);

  return (
    <div
      ref={ref}
      className={`milestone-card ${isGold ? "theme-gold" : "theme-diamond"}`}
      role="img"
      aria-label={`${meta.name} milestone card for ${safeName}. ${participant.skillBadges} skill badges completed.`}
    >
      <img className="mc-bg" src={meta.templateSrc} alt="" draggable={false} />

      <div className="mc-photo-frame">
        {photo ? (
          bakedPhotoUrl ? (
            <img className="mc-photo" src={bakedPhotoUrl} alt="" draggable={false} />
          ) : (
            <div className="mc-photo-viewport">
              <img
                src={photo.url}
                alt=""
                draggable={false}
                style={getCropImageStyle(photo.width, photo.height, photo.crop)}
              />
            </div>
          )
        ) : (
          <div className="mc-photo-placeholder">
            <span className="mc-photo-initials">{getInitials(safeName)}</span>
            <span className="mc-photo-hint">Your photo</span>
          </div>
        )}
      </div>

      <div className="mc-name-zone">
        <h2 ref={nameRef} className="mc-name" style={{ fontSize: `${nameFontSize}px` }}>
          {safeName}
        </h2>
      </div>
    </div>
  );
});
