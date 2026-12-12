"use client";

import { forwardRef, useLayoutEffect, useRef, useState } from "react";
import { Gem, Medal } from "lucide-react";
import { getCropImageStyle } from "@/lib/crop";
import { milestoneMeta } from "@/lib/milestones";
import { getCardNameFontSize, getInitials } from "@/lib/names";
import type { Participant, UploadedPhoto } from "@/lib/types";

export interface CardVisualProps {
  participant: Pick<Participant, "milestone" | "skillBadges">;
  displayName: string;
  photo: UploadedPhoto | null;
  bakedPhotoUrl?: string | null;
  issuedLabel: string;
}

/**
 * The exact artwork captured for export. All sizing is absolute against a
 * 1200 x 1500 stage so the on-screen preview and the PNG are identical.
 */
export const CardVisual = forwardRef<HTMLDivElement, CardVisualProps>(function CardVisual(
  { participant, displayName, photo, bakedPhotoUrl, issuedLabel },
  ref,
) {
  const meta = milestoneMeta(participant.milestone);
  const isGold = participant.milestone === 1;
  const MilestoneIcon = isGold ? Medal : Gem;
  const safeName = displayName.trim() || "GDG Member";

  const nameRef = useRef<HTMLHeadingElement>(null);
  const [nameFontSize, setNameFontSize] = useState(() => getCardNameFontSize(safeName));

  /**
   * Shrink the name until it truly fits two lines. Length-based sizing covers
   * normal names, but unbroken names (e.g. 40 wide characters) need a real
   * measurement to avoid the line clamp swallowing the final word.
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

      while (size > 40 && countNameLines() > 2) {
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

      <div className="mc-inner">
        <div className="mc-brand">
          <img className="mc-logo" src="/logo.svg" alt="" draggable={false} />
          <div className="mc-brand-copy">
            <span className="mc-brand-name">GDG on Campus Galgotias University</span>
            <span className="mc-brand-sub">Learn with Communities</span>
          </div>
        </div>

        <div className="mc-photo-frame">
          <div className="mc-photo-inner">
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
        </div>

        <p className="mc-eyebrow">Congratulations</p>
        <h2 ref={nameRef} className="mc-name" style={{ fontSize: `${nameFontSize}px` }}>
          {safeName}
        </h2>
        <p className="mc-completed">has successfully completed the</p>

        <div className="mc-milestone">
          <MilestoneIcon strokeWidth={1.7} aria-hidden="true" />
          <span>{meta.name} Milestone</span>
        </div>

        <div className="mc-rule" aria-hidden="true" />

        <div className="mc-stat">
          <strong>{participant.skillBadges}</strong>
          <span>Skill badges completed</span>
        </div>

        <p className="mc-tagline">{meta.tagline}</p>

        <div className="mc-footer">
          <span>Issued {issuedLabel}</span>
          <span className="mc-footer-dot" aria-hidden="true" />
          <span>GDG on Campus Galgotias University</span>
        </div>
      </div>
    </div>
  );
});
