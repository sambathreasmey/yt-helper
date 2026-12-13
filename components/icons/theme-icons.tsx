import { IconBase, type HelperIconProps } from "@/components/icons/icon-base";

export function Palette(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="M12 3.4a8.6 8.6 0 0 0 0 17.2c1.2 0 2-.8 2-1.8 0-.5-.2-.9-.5-1.3-.3-.4-.4-.8-.4-1.2 0-1 .8-1.8 1.8-1.8h2a3.8 3.8 0 0 0 3.8-3.8c0-4.1-3.9-7.3-8.7-7.3Z" fill="currentColor" fillOpacity="0.15" />
      <circle cx="8" cy="10.5" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="11.2" cy="7.6" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="15.4" cy="8.4" r="1.1" fill="currentColor" stroke="none" />
    </IconBase>
  );
}

export function Sun(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="12" r="4.2" fill="currentColor" fillOpacity="0.22" />
      <path d="M12 2.8v2.2M12 19v2.2M4.8 4.8l1.6 1.6M17.6 17.6l1.6 1.6M2.8 12H5M19 12h2.2M4.8 19.2l1.6-1.6M17.6 6.4l1.6-1.6" />
    </IconBase>
  );
}

export function SunDim(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="12" r="4" fill="currentColor" fillOpacity="0.18" />
      <path d="M12 4.5v.5M12 19v.5M4.5 12H5M19 12h.5M6.7 6.7l.4.4M16.9 16.9l.4.4M6.7 17.3l.4-.4M16.9 7.1l.4-.4" />
    </IconBase>
  );
}

export function Moon(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="M19.8 14.5A8.2 8.2 0 1 1 9.5 4.2a6.6 6.6 0 0 0 10.3 10.3Z" fill="currentColor" fillOpacity="0.18" />
    </IconBase>
  );
}

export function MoonStar(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="M19.2 14.8A8 8 0 1 1 9.2 4.8a6.3 6.3 0 0 0 10 10Z" fill="currentColor" fillOpacity="0.16" />
      <path d="M17.2 4.4v3.2M15.6 6h3.2" strokeWidth="1.6" />
    </IconBase>
  );
}

export function Cloud(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="M7.2 18.5h10.2a4.1 4.1 0 0 0 .7-8.1A5.8 5.8 0 0 0 6.8 9.2 4.4 4.4 0 0 0 7.2 18.5Z" fill="currentColor" fillOpacity="0.16" />
    </IconBase>
  );
}

export function Droplets(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="M7.5 14.2a3.7 3.7 0 0 0 7.4 0c0-2.5-3.7-6.6-3.7-6.6S7.5 11.7 7.5 14.2Z" fill="currentColor" fillOpacity="0.18" />
      <path d="M15.8 8.2a2.2 2.2 0 0 0 4.4 0c0-1.6-2.2-4-2.2-4s-2.2 2.4-2.2 4Z" fill="currentColor" fillOpacity="0.22" />
    </IconBase>
  );
}

export function Flower2(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="12" r="2.4" fill="currentColor" fillOpacity="0.3" />
      <path d="M12 4.4a3 3 0 0 1 2.8 4.4A3 3 0 0 1 19.6 12a3 3 0 0 1-4.8 3.2A3 3 0 0 1 12 19.6a3 3 0 0 1-2.8-4.4A3 3 0 0 1 4.4 12a3 3 0 0 1 4.8-3.2A3 3 0 0 1 12 4.4Z" fill="currentColor" fillOpacity="0.13" />
    </IconBase>
  );
}

export function Orbit(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="12" r="2.8" fill="currentColor" fillOpacity="0.24" />
      <ellipse cx="12" cy="12" rx="9" ry="4.2" transform="rotate(-32 12 12)" />
      <circle cx="18.2" cy="7.4" r="1.4" fill="currentColor" stroke="none" />
    </IconBase>
  );
}

export function Waves(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="M3 8.5c1.8-1.5 3.6-1.5 5.4 0s3.6 1.5 5.4 0 3.6-1.5 5.4 0" />
      <path d="M3 13c1.8-1.5 3.6-1.5 5.4 0s3.6 1.5 5.4 0 3.6-1.5 5.4 0" />
      <path d="M3 17.5c1.8-1.5 3.6-1.5 5.4 0s3.6 1.5 5.4 0 3.6-1.5 5.4 0" />
    </IconBase>
  );
}

export function Wind(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="M3.5 9.2h11.2a2.5 2.5 0 1 0-2.5-2.5" />
      <path d="M3.5 13h14.6a2.3 2.3 0 1 1-2.3 2.3" />
      <path d="M3.5 16.8h7.5" />
    </IconBase>
  );
}

export function Shapes(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="M8.5 4.2 13 11.4H4Z" fill="currentColor" fillOpacity="0.18" />
      <circle cx="17.2" cy="8.2" r="3.4" fill="currentColor" fillOpacity="0.16" />
      <rect x="11.8" y="14" width="7.2" height="6.2" rx="1.6" fill="currentColor" fillOpacity="0.18" />
    </IconBase>
  );
}

export function Blend(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <circle cx="9.4" cy="9.4" r="5.8" fill="currentColor" fillOpacity="0.16" />
      <circle cx="14.6" cy="14.6" r="5.8" fill="currentColor" fillOpacity="0.16" />
    </IconBase>
  );
}

export function CircleDot(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="12" r="8.8" fill="currentColor" fillOpacity="0.12" />
      <circle cx="12" cy="12" r="3" fill="currentColor" fillOpacity="0.35" />
    </IconBase>
  );
}

export function CircleOff(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="12" r="8.6" />
      <path d="M5.8 5.8 18.2 18.2" />
    </IconBase>
  );
}

export function Grid2X2(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.6" fill="currentColor" fillOpacity="0.18" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6" fill="currentColor" fillOpacity="0.14" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6" fill="currentColor" fillOpacity="0.14" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6" fill="currentColor" fillOpacity="0.18" />
    </IconBase>
  );
}

export function Grid3X3(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <rect x="3.8" y="3.8" width="16.4" height="16.4" rx="2.4" fill="currentColor" fillOpacity="0.12" />
      <path d="M9.3 3.8v16.4M14.7 3.8v16.4M3.8 9.3h16.4M3.8 14.7h16.4" />
    </IconBase>
  );
}

export function PanelsTopLeft(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <rect x="3.5" y="4" width="17" height="16" rx="2.4" fill="currentColor" fillOpacity="0.12" />
      <path d="M3.5 9.2h17M9.6 9.2V20" />
    </IconBase>
  );
}

export function Rows3(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <rect x="3.8" y="4.2" width="16.4" height="4.2" rx="1.3" fill="currentColor" fillOpacity="0.16" />
      <rect x="3.8" y="9.9" width="16.4" height="4.2" rx="1.3" fill="currentColor" fillOpacity="0.16" />
      <rect x="3.8" y="15.6" width="16.4" height="4.2" rx="1.3" fill="currentColor" fillOpacity="0.16" />
    </IconBase>
  );
}
