import { useId } from "react";
import { IconBase, type HelperIconProps } from "@/components/icons/icon-base";

/**
 * Signature YouTube Helper Cinema Emblem.
 * Sculpted ruby-crimson rounded squircle with top glass gloss arc and razor-sharp geometric play triangle.
 */
export function YouTubeIcon({
  size = 24,
  className,
  mono = false,
  ...props
}: HelperIconProps & { mono?: boolean }) {
  const id = useId();
  const bgGrad = `${id}-yt-bg`;
  const glossGrad = `${id}-yt-gloss`;
  const hasName = Boolean(props["aria-label"] || props["aria-labelledby"] || props.role === "img");

  return (
    <svg
      aria-hidden={props["aria-hidden"] ?? (hasName ? undefined : true)}
      className={className ? `helper-icon helper-icon-youtube ${className}` : "helper-icon helper-icon-youtube"}
      fill="none"
      height={size}
      viewBox="0 0 24 24"
      width={size}
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      {!mono && (
        <defs>
          <linearGradient id={bgGrad} x1="2" y1="3" x2="22" y2="21" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FF5A5F" />
            <stop offset="52%" stopColor="#EF233C" />
            <stop offset="100%" stopColor="#9F1239" />
          </linearGradient>
          <linearGradient id={glossGrad} x1="12" y1="3.5" x2="12" y2="12" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
        </defs>
      )}
      <rect
        x="2"
        y="3.6"
        width="20"
        height="16.8"
        rx="5.4"
        fill={mono ? "currentColor" : `url(#${bgGrad})`}
        fillOpacity={mono ? 0.18 : 1}
        stroke={mono ? "currentColor" : "#FDA4AF"}
        strokeOpacity={mono ? 1 : 0.45}
        strokeWidth={1.3}
      />
      {!mono && (
        <path
          d="M6.6 5.1h10.8c1.6 0 2.9 1.1 3.1 2.7C17.8 9.2 15 9.8 12 9.8S6.2 9.2 3.5 7.8c.2-1.6 1.5-2.7 3.1-2.7Z"
          fill={`url(#${glossGrad})`}
        />
      )}
      <path
        d="M10.1 8.8a.95.95 0 0 1 1.44-.81l5.12 3.2a.95.95 0 0 1 0 1.62l-5.12 3.2a.95.95 0 0 1-1.44-.81V8.8Z"
        fill={mono ? "currentColor" : "#FFFFFF"}
      />
    </svg>
  );
}

export function Play({ fill = "none", ...props }: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path
        d="M6.8 4.8a1.4 1.4 0 0 1 2.1-1.2l11.2 6.8a1.4 1.4 0 0 1 0 2.4L8.9 19.6a1.4 1.4 0 0 1-2.1-1.2Z"
        fill={fill === "none" ? "currentColor" : fill}
        fillOpacity={fill === "none" ? 0.2 : 1}
      />
    </IconBase>
  );
}

export function CirclePlay(props: HelperIconProps) {
  return <YouTubeIcon {...props} />;
}

export function Pause(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <rect x="6" y="4.8" width="4.2" height="14.4" rx="1.4" fill="currentColor" fillOpacity="0.24" />
      <rect x="13.8" y="4.8" width="4.2" height="14.4" rx="1.4" fill="currentColor" fillOpacity="0.24" />
    </IconBase>
  );
}

export function Clapperboard(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="M4 9.5h16v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z" fill="currentColor" fillOpacity="0.14" />
      <path d="M3.6 7.4 18.8 3.6l1.2 4.6-15.2 3.8Z" fill="currentColor" fillOpacity="0.18" />
      <path d="M7.6 6.4 9.8 10M13 5.1 15.2 8.6" />
    </IconBase>
  );
}

export function Film(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <rect x="3.5" y="4.2" width="17" height="15.6" rx="2.4" fill="currentColor" fillOpacity="0.13" />
      <path d="M7.8 4.2v15.6M16.2 4.2v15.6M3.5 9.2h4.3M3.5 14.8h4.3M16.2 9.2h4.3M16.2 14.8h4.3M7.8 12h8.4" />
    </IconBase>
  );
}

export function Headphones(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="M4.2 14v-2a7.8 7.8 0 1 1 15.6 0v2" />
      <rect x="3.5" y="13.5" width="3.8" height="6.2" rx="1.7" fill="currentColor" fillOpacity="0.2" />
      <rect x="16.7" y="13.5" width="3.8" height="6.2" rx="1.7" fill="currentColor" fillOpacity="0.2" />
    </IconBase>
  );
}

export function Send(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="M20.8 3.6 10.6 13.8" />
      <path d="M20.8 3.6 14.4 20.6l-3.8-6.8-6.8-3.8Z" fill="currentColor" fillOpacity="0.18" />
    </IconBase>
  );
}

export function Megaphone(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="M18.8 5.2v12.2l-10-3.2V8.4Z" fill="currentColor" fillOpacity="0.18" />
      <path d="M8.8 8.4H5.4A1.9 1.9 0 0 0 3.5 10.3v2a1.9 1.9 0 0 0 1.9 1.9h3.4" />
      <path d="m7.2 14.2 1.6 5.2h2.4l-1.4-4.8" />
      <path d="M20.8 9.2a3.2 3.2 0 0 1 0 4.2" />
    </IconBase>
  );
}

export function Globe2(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity="0.13" />
      <ellipse cx="12" cy="12" rx="4.2" ry="9" />
      <path d="M3.4 9.2h17.2M3.4 14.8h17.2" />
    </IconBase>
  );
}

export function Radio(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="12" r="2.2" fill="currentColor" fillOpacity="0.3" />
      <path d="M8.2 8.2a5.4 5.4 0 0 0 0 7.6M15.8 8.2a5.4 5.4 0 0 1 0 7.6" />
      <path d="M5.2 5.2a9.6 9.6 0 0 0 0 13.6M18.8 5.2a9.6 9.6 0 0 1 0 13.6" />
    </IconBase>
  );
}

export function Signal(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="M4.5 19.5v-3M9.5 19.5v-6.5M14.5 19.5v-10M19.5 19.5v-14" />
    </IconBase>
  );
}

export function Smartphone(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <rect x="6" y="2.8" width="12" height="18.4" rx="2.8" fill="currentColor" fillOpacity="0.14" />
      <path d="M10.4 5.6h3.2" strokeOpacity="0.7" />
      <circle cx="12" cy="17.8" r="0.9" fill="currentColor" stroke="none" />
    </IconBase>
  );
}

export function Monitor(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <rect x="3" y="4" width="18" height="12.4" rx="2.2" fill="currentColor" fillOpacity="0.14" />
      <path d="M8.5 20h7M12 16.4V20" />
    </IconBase>
  );
}

export function LayoutDashboard(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <rect x="3.5" y="3.5" width="7.2" height="9.2" rx="2" fill="currentColor" fillOpacity="0.2" />
      <rect x="13.3" y="3.5" width="7.2" height="5.4" rx="2" fill="currentColor" fillOpacity="0.14" />
      <rect x="13.3" y="11.3" width="7.2" height="9.2" rx="2" fill="currentColor" fillOpacity="0.2" />
      <rect x="3.5" y="15.1" width="7.2" height="5.4" rx="2" fill="currentColor" fillOpacity="0.14" />
    </IconBase>
  );
}

export function LogOut(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="M10 4H6.2A2.2 2.2 0 0 0 4 6.2v11.6A2.2 2.2 0 0 0 6.2 20H10" />
      <path d="M15.4 7.8 19.8 12l-4.4 4.2" />
      <path d="M19.8 12H9.6" />
    </IconBase>
  );
}

export function Crown(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="M3.5 18.2 5 8.5l4.4 3.4L12 5.6l2.6 6.3 4.4-3.4 1.5 9.7Z" fill="currentColor" fillOpacity="0.2" />
      <path d="M4.6 18.2h14.8" />
    </IconBase>
  );
}

export function UserRound(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="8.2" r="4" fill="currentColor" fillOpacity="0.2" />
      <path d="M4.8 20a7.2 7.2 0 0 1 14.4 0" fill="currentColor" fillOpacity="0.12" />
    </IconBase>
  );
}

export function Users(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <circle cx="9.2" cy="8.4" r="3.6" fill="currentColor" fillOpacity="0.2" />
      <path d="M3.2 19.6a6 6 0 0 1 12 0" fill="currentColor" fillOpacity="0.12" />
      <path d="M15.8 5.2a3.2 3.2 0 0 1 0 6.2" />
      <path d="M17.2 14.2a5.2 5.2 0 0 1 3.6 5.4" />
    </IconBase>
  );
}

export function UserCheck(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <circle cx="9.2" cy="8.2" r="3.8" fill="currentColor" fillOpacity="0.18" />
      <path d="M3.2 19.8a6.2 6.2 0 0 1 11.4-3.3" />
      <path d="m14.8 14.6 2 2 4-4.2" />
    </IconBase>
  );
}

export function UserPlus(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <circle cx="9.2" cy="8.2" r="3.8" fill="currentColor" fillOpacity="0.18" />
      <path d="M3.2 19.8a6.2 6.2 0 0 1 11.4-3.3" />
      <path d="M18 11.8v5.6M15.2 14.6h5.6" />
    </IconBase>
  );
}

export function UserX(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <circle cx="9.2" cy="8.2" r="3.8" fill="currentColor" fillOpacity="0.18" />
      <path d="M3.2 19.8a6.2 6.2 0 0 1 11.4-3.3" />
      <path d="m15.6 12.2 4.8 4.8M20.4 12.2l-4.8 4.8" />
    </IconBase>
  );
}

export function Star({ fill = "none", ...props }: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path
        d="m12 3.2 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17.2l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z"
        fill={fill === "none" ? "currentColor" : fill}
        fillOpacity={fill === "none" ? 0.16 : 1}
      />
    </IconBase>
  );
}

export function Stars(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="M9.5 3.6 11 7.6l4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5Z" fill="currentColor" fillOpacity="0.22" />
      <path d="M17.4 12.6 18.4 15.2l2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1Z" fill="currentColor" fillOpacity="0.2" />
    </IconBase>
  );
}

export function Heart({ fill = "none", ...props }: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path
        d="M12 20.2S3.8 14.8 3.8 9.2A4.6 4.6 0 0 1 12 6.4a4.6 4.6 0 0 1 8.2 2.8c0 5.6-8.2 11-8.2 11Z"
        fill={fill === "none" ? "currentColor" : fill}
        fillOpacity={fill === "none" ? 0.18 : 1}
      />
    </IconBase>
  );
}
