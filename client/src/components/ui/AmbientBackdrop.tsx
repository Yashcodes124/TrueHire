import React from "react";

export interface AmbientBackdropProps {
  variant?: "hero" | "subtle";
  className?: string;
}

/**
 * Lightweight, GPU-friendly architectural background layer calibrated for BOTH
 * Obsidian Dark and Swiss Cobalt themes. Uses pure CSS transforms & radial masks
 * with zero heavy canvas/WebGL loops and respects `prefers-reduced-motion`.
 */
export const AmbientBackdrop: React.FC<AmbientBackdropProps> = ({
  variant = "hero",
  className = "",
}) => {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
    >
      {/* Crisp hairline architectural grid */}
      <div
        className={`absolute inset-0 bg-architectural-grid ${
          variant === "hero" ? "opacity-40" : "opacity-20"
        } [mask-image:radial-gradient(ellipse_78%_68%_at_50%_18%,#000_18%,transparent_100%)]`}
      />
    </div>
  );
};
