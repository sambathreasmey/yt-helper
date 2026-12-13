import type { ComponentType, ReactNode, SVGProps } from "react";

export interface HelperIconProps extends Omit<SVGProps<SVGSVGElement>, "width" | "height"> {
  size?: number | string;
  strokeWidth?: number | string;
  absoluteStrokeWidth?: boolean;
}

export type HelperIconComponent = ComponentType<HelperIconProps>;

// Compatibility aliases so existing typed icon props stay drop-in compatible.
export type LucideProps = HelperIconProps;
export type LucideIcon = HelperIconComponent;

interface IconBaseProps extends HelperIconProps {
  children: ReactNode;
}

/**
 * Shared SVG wrapper for the custom "Helper Prism Duotone" icon set.
 * Enforces a crisp 24x24 geometric grid, consistent stroke joins, and automatic
 * `aria-hidden="true"` when used purely decoratively.
 */
export function IconBase({
  size = 24,
  strokeWidth = 1.9,
  absoluteStrokeWidth = false,
  className,
  children,
  ...props
}: IconBaseProps) {
  const numericSize = typeof size === "number" ? size : Number(size) || 24;
  const numericStroke = typeof strokeWidth === "number" ? strokeWidth : Number(strokeWidth) || 1.9;
  const computedStroke = absoluteStrokeWidth ? (numericStroke * 24) / numericSize : numericStroke;
  const hasAccessibleName = Boolean(props["aria-label"] || props["aria-labelledby"] || props.role === "img");

  return (
    <svg
      aria-hidden={props["aria-hidden"] ?? (hasAccessibleName ? undefined : true)}
      className={className ? `helper-icon ${className}` : "helper-icon"}
      fill="none"
      height={size}
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={computedStroke}
      viewBox="0 0 24 24"
      width={size}
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      {children}
    </svg>
  );
}
