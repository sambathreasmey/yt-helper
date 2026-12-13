import { IconBase, type HelperIconProps } from "@/components/icons/icon-base";

export function ArrowDown(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="M12 4.5v14.5" />
      <path d="m6.5 13.5 5.5 5.8 5.5-5.8" />
    </IconBase>
  );
}

export function ArrowLeft(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="M19.5 12H5" />
      <path d="m10.8 6.5-5.8 5.5 5.8 5.5" />
    </IconBase>
  );
}

export function ArrowRight(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="M4.5 12H19" />
      <path d="m13.2 6.5 5.8 5.5-5.8 5.5" />
    </IconBase>
  );
}

export function ArrowUpRight(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="M6.8 17.2 17.2 6.8" />
      <path d="M8.5 6.8h8.7v8.7" />
    </IconBase>
  );
}

export function ArrowDownRight(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="M6.8 6.8 17.2 17.2" />
      <path d="M17.2 8.5v8.7H8.5" />
    </IconBase>
  );
}

export function ArrowDownToLine(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <rect x="4" y="18.2" width="16" height="2.4" rx="1.2" fill="currentColor" fillOpacity="0.22" stroke="none" />
      <path d="M12 3.5v11.5" />
      <path d="m7.2 10.6 4.8 4.8 4.8-4.8" />
      <path d="M4.5 19.5h15" />
    </IconBase>
  );
}

export function ArrowUpFromLine(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <rect x="4" y="18.2" width="16" height="2.4" rx="1.2" fill="currentColor" fillOpacity="0.22" stroke="none" />
      <path d="M12 15.5V4" />
      <path d="m7.2 8.8 4.8-4.8 4.8 4.8" />
      <path d="M4.5 19.5h15" />
    </IconBase>
  );
}

export function ChevronDown(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="m6.2 9.2 5.8 5.8 5.8-5.8" />
    </IconBase>
  );
}

export function ChevronLeft(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="m14.8 6.2-5.8 5.8 5.8 5.8" />
    </IconBase>
  );
}

export function ChevronRight(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="m9.2 6.2 5.8 5.8-5.8 5.8" />
    </IconBase>
  );
}

export function Check(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="M4.5 12.6 9.6 17.5 19.5 6.8" />
    </IconBase>
  );
}

export function Plus(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="M12 5v14M5 12h14" />
    </IconBase>
  );
}

export function Minus(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="M5 12h14" />
    </IconBase>
  );
}

export function X(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="M6.2 6.2 17.8 17.8M17.8 6.2 6.2 17.8" />
    </IconBase>
  );
}

export function Menu(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="M4.5 7h15" />
      <path d="M4.5 12h11.5" />
      <path d="M4.5 17h15" />
    </IconBase>
  );
}

export function Ellipsis(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <circle cx="5.5" cy="12" r="1.4" fill="currentColor" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" />
      <circle cx="18.5" cy="12" r="1.4" fill="currentColor" />
    </IconBase>
  );
}

export function Search(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <circle cx="10.8" cy="10.8" r="6.8" fill="currentColor" fillOpacity="0.14" />
      <path d="m16 16 4.5 4.5" />
      <path d="M8.4 8.6a3.4 3.4 0 0 1 3.4-1.2" strokeOpacity="0.7" />
    </IconBase>
  );
}

export function ExternalLink(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <rect x="4" y="6.5" width="13.5" height="13.5" rx="3" fill="currentColor" fillOpacity="0.12" stroke="none" />
      <path d="M14.5 4h5.5v5.5" />
      <path d="M11 13 20 4" />
      <path d="M18 13.5v4a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 4 17.5v-9A2.5 2.5 0 0 1 6.5 6h4" />
    </IconBase>
  );
}

export function Link2(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="M9.5 16.5H7.2a4.5 4.5 0 1 1 0-9h2.3" />
      <path d="M14.5 7.5h2.3a4.5 4.5 0 1 1 0 9h-2.3" />
      <path d="M8.5 12h7" />
    </IconBase>
  );
}

export function Copy(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2.5" fill="currentColor" fillOpacity="0.16" />
      <path d="M5.5 15.5h-.8A2.2 2.2 0 0 1 2.5 13.3V4.7A2.2 2.2 0 0 1 4.7 2.5h8.6a2.2 2.2 0 0 1 2.2 2.2v.8" />
    </IconBase>
  );
}

export function Download(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="M4 16.5v1.8A2.2 2.2 0 0 0 6.2 20.5h11.6a2.2 2.2 0 0 0 2.2-2.2v-1.8" />
      <path d="M12 3.5v11.2" />
      <path d="m7.6 10.6 4.4 4.5 4.4-4.5" />
    </IconBase>
  );
}

export function Share2(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <circle cx="17.5" cy="5.5" r="2.7" fill="currentColor" fillOpacity="0.2" />
      <circle cx="6.5" cy="12" r="2.7" fill="currentColor" fillOpacity="0.2" />
      <circle cx="17.5" cy="18.5" r="2.7" fill="currentColor" fillOpacity="0.2" />
      <path d="m8.9 10.6 6.2-3.7M8.9 13.4l6.2 3.7" />
    </IconBase>
  );
}

export function Eye(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="M2.4 12S5.8 5.8 12 5.8 21.6 12 21.6 12 18.2 18.2 12 18.2 2.4 12 2.4 12Z" fill="currentColor" fillOpacity="0.12" />
      <circle cx="12" cy="12" r="2.8" fill="currentColor" fillOpacity="0.25" />
    </IconBase>
  );
}

export function EyeOff(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="M9.7 6.2A9.8 9.8 0 0 1 12 5.9c6 0 9.6 6.1 9.6 6.1a17.6 17.6 0 0 1-3.3 4" />
      <path d="M14.3 17.8A9.8 9.8 0 0 1 12 18.1c-6 0-9.6-6.1-9.6-6.1a17.4 17.4 0 0 1 3.7-4.4" />
      <path d="M10.4 10.4a2.6 2.6 0 0 0 3.2 3.2" />
      <path d="M3.2 3.2 20.8 20.8" />
    </IconBase>
  );
}

export function Pencil(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="M15.8 4.4a2.2 2.2 0 0 1 3.1 0l.7.7a2.2 2.2 0 0 1 0 3.1L8.9 18.9l-4.6 1.2 1.2-4.6Z" fill="currentColor" fillOpacity="0.15" />
      <path d="m13.6 6.6 3.8 3.8" />
    </IconBase>
  );
}

export function Trash2(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="M6.2 7.2h11.6l-.9 12.1a2 2 0 0 1-2 1.9H9.1a2 2 0 0 1-2-1.9Z" fill="currentColor" fillOpacity="0.14" />
      <path d="M3.8 7.2h16.4" />
      <path d="M9 7.2V5a1.8 1.8 0 0 1 1.8-1.8h2.4A1.8 1.8 0 0 1 15 5v2.2" />
      <path d="M10 11.4v5.4M14 11.4v5.4" />
    </IconBase>
  );
}

export function Save(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="M5.5 3.5h10.8l4.2 4.2v11.1a1.7 1.7 0 0 1-1.7 1.7H5.5a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2Z" fill="currentColor" fillOpacity="0.14" />
      <path d="M7.5 3.5v5h8v-5" />
      <rect x="7.5" y="13.5" width="9" height="7" rx="1.2" fill="currentColor" fillOpacity="0.16" />
    </IconBase>
  );
}

export function RefreshCw(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="M20 5v5.2h-5.2" />
      <path d="M4 19v-5.2h5.2" />
      <path d="M5.4 9.5a7.2 7.2 0 0 1 12.4-2.4L20 10.2" />
      <path d="M18.6 14.5a7.2 7.2 0 0 1-12.4 2.4L4 13.8" />
    </IconBase>
  );
}

export function Repeat2(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="m2.5 8.5 3-3 3 3" />
      <path d="M5.5 5.5v9.8a3.2 3.2 0 0 0 3.2 3.2H12" />
      <path d="m21.5 15.5-3 3-3-3" />
      <path d="M18.5 18.5V8.7a3.2 3.2 0 0 0-3.2-3.2H12" />
    </IconBase>
  );
}

export function RotateCcw(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="M4.2 5.2v5.3h5.3" />
      <path d="M4.4 10.5a7.8 7.8 0 1 1 .8 5.2" />
    </IconBase>
  );
}

export function RotateCw(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="M19.8 5.2v5.3h-5.3" />
      <path d="M19.6 10.5a7.8 7.8 0 1 0-.8 5.2" />
    </IconBase>
  );
}

export function Maximize(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="M8.5 3.8H5.8a2 2 0 0 0-2 2v2.7" />
      <path d="M15.5 3.8h2.7a2 2 0 0 1 2 2v2.7" />
      <path d="M20.2 15.5v2.7a2 2 0 0 1-2 2h-2.7" />
      <path d="M3.8 15.5v2.7a2 2 0 0 0 2 2h2.7" />
    </IconBase>
  );
}

export function Maximize2(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="M14.5 3.8h5.7v5.7" />
      <path d="M9.5 20.2H3.8v-5.7" />
      <path d="M20.2 3.8 13.8 10.2" />
      <path d="M3.8 20.2 10.2 13.8" />
    </IconBase>
  );
}

export function Minimize(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <path d="M3.8 8.5h2.7a2 2 0 0 0 2-2V3.8" />
      <path d="M20.2 8.5h-2.7a2 2 0 0 1-2-2V3.8" />
      <path d="M15.5 20.2v-2.7a2 2 0 0 1 2-2h2.7" />
      <path d="M8.5 20.2v-2.7a2 2 0 0 0-2-2H3.8" />
    </IconBase>
  );
}

export function LayoutGrid(props: HelperIconProps) {
  return (
    <IconBase {...props}>
      <rect x="3.5" y="3.5" width="7" height="7" rx="2" fill="currentColor" fillOpacity="0.2" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="2" fill="currentColor" fillOpacity="0.12" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="2" fill="currentColor" fillOpacity="0.12" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="2" fill="currentColor" fillOpacity="0.2" />
    </IconBase>
  );
}
