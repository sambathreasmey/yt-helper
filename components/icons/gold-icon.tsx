import { useId } from "react";
import type { HelperIconProps } from "@/components/icons/icon-base";

export interface GoldIconProps extends HelperIconProps {
  /** Force monochrome `currentColor` styling instead of rich metallic gradients. */
  mono?: boolean;
}

function getSvgAria(props: HelperIconProps) {
  const hasName = Boolean(props["aria-label"] || props["aria-labelledby"] || props.role === "img");
  return props["aria-hidden"] ?? (hasName ? undefined : true);
}

/**
 * Signature 24K Gold Bullion Pyramid Emblem.
 * Rich multi-faceted metallic gold gradient with chamfered bevels, stamped bar luster, and star glint.
 */
export function GoldIcon({ size = 24, strokeWidth = 1.6, className, mono = false, ...props }: GoldIconProps) {
  const id = useId();
  const topGrad = `${id}-gold-top`;
  const barGrad = `${id}-gold-bar`;
  const sideGrad = `${id}-gold-side`;

  return (
    <svg
      aria-hidden={getSvgAria(props)}
      className={className ? `helper-icon helper-icon-gold ${className}` : "helper-icon helper-icon-gold"}
      fill="none"
      height={size}
      viewBox="0 0 24 24"
      width={size}
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      {!mono && (
        <defs>
          <linearGradient id={topGrad} x1="7" y1="3" x2="17" y2="11" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FEF9C3" />
            <stop offset="48%" stopColor="#FACC15" />
            <stop offset="100%" stopColor="#D97706" />
          </linearGradient>
          <linearGradient id={barGrad} x1="2" y1="12" x2="22" y2="21" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FDE047" />
            <stop offset="52%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#B45309" />
          </linearGradient>
          <linearGradient id={sideGrad} x1="12" y1="3" x2="12" y2="21" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="100%" stopColor="#92400E" />
          </linearGradient>
        </defs>
      )}
      {/* Top 24K bullion bar */}
      <path
        d="M8.4 4.2h7.2l1.6 5.6H6.8l1.6-5.6Z"
        fill={mono ? "currentColor" : `url(#${topGrad})`}
        fillOpacity={mono ? 0.24 : 1}
        stroke={mono ? "currentColor" : `url(#${sideGrad})`}
        strokeLinejoin="round"
        strokeWidth={strokeWidth}
      />
      <path
        d="M9.6 6.4h4.8"
        stroke={mono ? "currentColor" : "#FFFBEB"}
        strokeLinecap="round"
        strokeOpacity={mono ? 0.85 : 0.9}
        strokeWidth={1.35}
      />
      {/* Bottom-left bullion bar */}
      <path
        d="M3.2 13.1h6.8l1.4 6.5H1.8l1.4-6.5Z"
        fill={mono ? "currentColor" : `url(#${barGrad})`}
        fillOpacity={mono ? 0.16 : 1}
        stroke={mono ? "currentColor" : `url(#${sideGrad})`}
        strokeLinejoin="round"
        strokeWidth={strokeWidth}
      />
      <path
        d="M4.6 15.6h4"
        stroke={mono ? "currentColor" : "#FEF9C3"}
        strokeLinecap="round"
        strokeOpacity={0.8}
        strokeWidth={1.25}
      />
      {/* Bottom-right bullion bar */}
      <path
        d="M14 13.1h6.8l1.4 6.5h-9.6l1.4-6.5Z"
        fill={mono ? "currentColor" : `url(#${barGrad})`}
        fillOpacity={mono ? 0.16 : 1}
        stroke={mono ? "currentColor" : `url(#${sideGrad})`}
        strokeLinejoin="round"
        strokeWidth={strokeWidth}
      />
      <path
        d="M15.4 15.6h4"
        stroke={mono ? "currentColor" : "#FEF9C3"}
        strokeLinecap="round"
        strokeOpacity={0.8}
        strokeWidth={1.25}
      />
      {/* 4-point specular bullion star glint */}
      <path
        d="M19.5 2.4 20.1 4.2 21.9 4.8 20.1 5.4 19.5 7.2 18.9 5.4 17.1 4.8 18.9 4.2Z"
        fill={mono ? "currentColor" : "#FEF08A"}
      />
    </svg>
  );
}

/**
 * Signature Sterling Silver Ingot Emblem.
 * Beveled metallic silver bar with diagonal mirror reflection slash.
 */
export function SilverIcon({ size = 24, strokeWidth = 1.6, className, mono = false, ...props }: GoldIconProps) {
  const id = useId();
  const faceGrad = `${id}-silver-face`;
  const rimGrad = `${id}-silver-rim`;

  return (
    <svg
      aria-hidden={getSvgAria(props)}
      className={className ? `helper-icon helper-icon-silver ${className}` : "helper-icon helper-icon-silver"}
      fill="none"
      height={size}
      viewBox="0 0 24 24"
      width={size}
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      {!mono && (
        <defs>
          <linearGradient id={faceGrad} x1="4" y1="5" x2="20" y2="19" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="45%" stopColor="#CBD5E1" />
            <stop offset="100%" stopColor="#64748B" />
          </linearGradient>
          <linearGradient id={rimGrad} x1="4" y1="5" x2="20" y2="19" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F8FAFC" />
            <stop offset="100%" stopColor="#475569" />
          </linearGradient>
        </defs>
      )}
      <path
        d="M6.8 5.5h10.4l3.6 9.8-1.8 3.6H5l-1.8-3.6 3.6-9.8Z"
        fill={mono ? "currentColor" : `url(#${faceGrad})`}
        fillOpacity={mono ? 0.16 : 1}
        stroke={mono ? "currentColor" : `url(#${rimGrad})`}
        strokeLinejoin="round"
        strokeWidth={strokeWidth}
      />
      <path
        d="M8.5 8.4h7l1.9 5.3H6.6l1.9-5.3Z"
        fill={mono ? "currentColor" : "#FFFFFF"}
        fillOpacity={mono ? 0.14 : 0.42}
        stroke={mono ? "currentColor" : "#F8FAFC"}
        strokeLinejoin="round"
        strokeWidth={1.2}
      />
      <path
        d="M9.8 11.1h4.4"
        stroke={mono ? "currentColor" : "#475569"}
        strokeLinecap="round"
        strokeWidth={1.3}
      />
      <path
        d="M3.6 15.4h16.8"
        stroke={mono ? "currentColor" : "#94A3B8"}
        strokeLinecap="round"
        strokeOpacity={0.8}
        strokeWidth={1.2}
      />
    </svg>
  );
}

/**
 * Signature Crystalline Platinum Hex-Prism Emblem.
 * Luminous arctic-cyan faceted gemstone with inner starlight core.
 */
export function PlatinumIcon({ size = 24, strokeWidth = 1.6, className, mono = false, ...props }: GoldIconProps) {
  const id = useId();
  const outerGrad = `${id}-pt-outer`;
  const innerGrad = `${id}-pt-inner`;

  return (
    <svg
      aria-hidden={getSvgAria(props)}
      className={className ? `helper-icon helper-icon-platinum ${className}` : "helper-icon helper-icon-platinum"}
      fill="none"
      height={size}
      viewBox="0 0 24 24"
      width={size}
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      {!mono && (
        <defs>
          <linearGradient id={outerGrad} x1="4" y1="3" x2="20" y2="21" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E0F2FE" />
            <stop offset="50%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#0369A1" />
          </linearGradient>
          <linearGradient id={innerGrad} x1="8" y1="7" x2="16" y2="17" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#7DD3FC" />
          </linearGradient>
        </defs>
      )}
      <path
        d="M12 2.4 20.3 7.2v9.6L12 21.6 3.7 16.8V7.2L12 2.4Z"
        fill={mono ? "currentColor" : `url(#${outerGrad})`}
        fillOpacity={mono ? 0.16 : 1}
        stroke={mono ? "currentColor" : "#BAE6FD"}
        strokeLinejoin="round"
        strokeWidth={strokeWidth}
      />
      <path
        d="M12 6.8 16.5 9.4v5.2L12 17.2 7.5 14.6V9.4L12 6.8Z"
        fill={mono ? "currentColor" : `url(#${innerGrad})`}
        fillOpacity={mono ? 0.24 : 0.85}
        stroke={mono ? "currentColor" : "#FFFFFF"}
        strokeLinejoin="round"
        strokeWidth={1.15}
      />
      <path
        d="M12 2.4v4.4M20.3 7.2 16.5 9.4M3.7 7.2 7.5 9.4M12 17.2v4.4"
        stroke={mono ? "currentColor" : "#E0F2FE"}
        strokeOpacity={0.78}
        strokeWidth={1.15}
      />
    </svg>
  );
}
