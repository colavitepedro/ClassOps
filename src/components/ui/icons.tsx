import * as React from "react";

import { cn } from "@/lib/utils";

export type IconProps = React.SVGProps<SVGSVGElement>;

function baseIconProps({ className, ...props }: IconProps): IconProps {
  return {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": props["aria-label"] ? undefined : true,
    ...props,
    className: cn("h-5 w-5", className),
  };
}

export function IconHome(props: IconProps) {
  return (
    <svg {...baseIconProps(props)}>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5.5 10.5V21h13V10.5" />
    </svg>
  );
}

export function IconBook(props: IconProps) {
  return (
    <svg {...baseIconProps(props)}>
      <path d="M4.5 5.5c2.2-1.4 5.1-1.4 7.3 0v14c-2.2-1.4-5.1-1.4-7.3 0z" />
      <path d="M12.2 5.5c2.2-1.4 5.1-1.4 7.3 0v14c-2.2-1.4-5.1-1.4-7.3 0z" />
      <path d="M12 6v14" />
    </svg>
  );
}

export function IconBookmark(props: IconProps) {
  return (
    <svg {...baseIconProps(props)}>
      <path d="M7 4h10a1 1 0 0 1 1 1v16l-6-3-6 3V5a1 1 0 0 1 1-1z" />
    </svg>
  );
}

export function IconUsers(props: IconProps) {
  return (
    <svg {...baseIconProps(props)}>
      <path d="M16 11.5a3 3 0 1 0-3-3 3 3 0 0 0 3 3z" />
      <path d="M8.5 12a2.5 2.5 0 1 0-2.5-2.5A2.5 2.5 0 0 0 8.5 12z" />
      <path d="M3.5 20a5 5 0 0 1 10 0" />
      <path d="M13 20a6 6 0 0 1 9 0" />
    </svg>
  );
}

export function IconUser(props: IconProps) {
  return (
    <svg {...baseIconProps(props)}>
      <path d="M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4z" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </svg>
  );
}

export function IconCalendar(props: IconProps) {
  return (
    <svg {...baseIconProps(props)}>
      <path d="M7 3v3" />
      <path d="M17 3v3" />
      <path d="M4.5 7.5h15" />
      <path d="M5 6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z" />
      <path d="M8 11h3" />
      <path d="M13 11h3" />
      <path d="M8 15h3" />
      <path d="M13 15h3" />
    </svg>
  );
}

export function IconBox(props: IconProps) {
  return (
    <svg {...baseIconProps(props)}>
      <path d="M12 3 20 7v10l-8 4-8-4V7z" />
      <path d="M12 21V11" />
      <path d="M20 7l-8 4-8-4" />
    </svg>
  );
}

export function IconFlask(props: IconProps) {
  return (
    <svg {...baseIconProps(props)}>
      <path d="M10 3v6l-5.5 9.5A3 3 0 0 0 7.1 23h9.8a3 3 0 0 0 2.6-4.5L14 9V3" />
      <path d="M8.5 13h7" />
    </svg>
  );
}

export function IconPlus(props: IconProps) {
  return (
    <svg {...baseIconProps(props)}>
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </svg>
  );
}

export function IconArrowLeft(props: IconProps) {
  return (
    <svg {...baseIconProps(props)}>
      <path d="M19 12H5" />
      <path d="M12 19l-7-7 7-7" />
    </svg>
  );
}

export function IconFilter(props: IconProps) {
  return (
    <svg {...baseIconProps(props)}>
      <path d="M4 5h16" />
      <path d="M7 12h10" />
      <path d="M10 19h4" />
    </svg>
  );
}

export function IconSearch(props: IconProps) {
  return (
    <svg {...baseIconProps(props)}>
      <path d="M10.5 18a7.5 7.5 0 1 1 7.5-7.5A7.5 7.5 0 0 1 10.5 18z" />
      <path d="M20 20l-3.2-3.2" />
    </svg>
  );
}

export function IconPencil(props: IconProps) {
  return (
    <svg {...baseIconProps(props)}>
      <path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0 0-3L16.5 4.5a2.1 2.1 0 0 0-3 0L3 15v5z" />
      <path d="M13.5 6.5l4 4" />
    </svg>
  );
}

export function IconTrash(props: IconProps) {
  return (
    <svg {...baseIconProps(props)}>
      <path d="M4 7h16" />
      <path d="M10 11v7" />
      <path d="M14 11v7" />
      <path d="M6 7l1 14h10l1-14" />
      <path d="M9 7V4h6v3" />
    </svg>
  );
}

export function IconEye(props: IconProps) {
  return (
    <svg {...baseIconProps(props)}>
      <path d="M2.5 12s3.5-7 9.5-7 9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7z" />
      <path d="M12 15.5a3.5 3.5 0 1 0-3.5-3.5A3.5 3.5 0 0 0 12 15.5z" />
    </svg>
  );
}

export function IconMenu(props: IconProps) {
  return (
    <svg {...baseIconProps(props)}>
      <path d="M4 6h16" />
      <path d="M4 12h16" />
      <path d="M4 18h16" />
    </svg>
  );
}

export function IconSidebarCollapse(props: IconProps) {
  return (
    <svg {...baseIconProps(props)}>
      <path d="M4 6h16" />
      <path d="M4 12h10" />
      <path d="M4 18h16" />
      <path d="M18 10l2 2-2 2" />
    </svg>
  );
}

export function IconCheck(props: IconProps) {
  return (
    <svg {...baseIconProps(props)}>
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

export function IconChart(props: IconProps) {
  return (
    <svg {...baseIconProps(props)}>
      <path d="M4 19h16" />
      <path d="M7 16v-5" />
      <path d="M12 16V8" />
      <path d="M17 16v-9" />
    </svg>
  );
}

export function IconMoon(props: IconProps) {
  return (
    <svg {...baseIconProps(props)}>
      <path d="M21 13.2A7.6 7.6 0 0 1 10.8 3a6.8 6.8 0 1 0 10.2 10.2z" />
    </svg>
  );
}

export function IconSun(props: IconProps) {
  return (
    <svg {...baseIconProps(props)}>
      <path d="M12 18a6 6 0 1 0-6-6 6 6 0 0 0 6 6z" />
      <path d="M12 2v2.5" />
      <path d="M12 19.5V22" />
      <path d="M4 12H2" />
      <path d="M22 12h-2" />
      <path d="M4.6 4.6 6.4 6.4" />
      <path d="M17.6 17.6 19.4 19.4" />
      <path d="M19.4 4.6 17.6 6.4" />
      <path d="M6.4 17.6 4.6 19.4" />
    </svg>
  );
}

export function IconLinkedin(props: IconProps) {
  return (
    <svg {...baseIconProps(props)}>
      <path d="M6.5 9.5V18" />
      <path d="M6.5 6.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2z" />
      <path d="M10.5 18V9.5" />
      <path d="M10.5 13a3 3 0 0 1 6 0V18" />
    </svg>
  );
}

export function IconInstagram(props: IconProps) {
  return (
    <svg {...baseIconProps(props)}>
      <rect x="4" y="4" width="16" height="16" rx="4" />
      <circle cx="12" cy="12" r="3.2" />
      <circle cx="16.9" cy="7.2" r="0.8" />
    </svg>
  );
}

export function IconGithub(props: IconProps) {
  return (
    <svg {...baseIconProps(props)}>
      <path d="M9.5 18.5c-4 1.2-4-2-5.5-2.5" />
      <path d="M14.5 18.5v-3.2a2.8 2.8 0 0 0-.8-2.1c2.6-.3 5.3-1.3 5.3-5.7a4.5 4.5 0 0 0-1.2-3.1 4.2 4.2 0 0 0-.1-3s-1-.3-3.2 1.2a11 11 0 0 0-5.9 0C6.4 1.1 5.4 1.4 5.4 1.4a4.2 4.2 0 0 0-.1 3A4.5 4.5 0 0 0 4 7.5c0 4.4 2.7 5.4 5.3 5.7a2.5 2.5 0 0 0-.8 1.9v3.4" />
    </svg>
  );
}

export const Icons = {
  home: IconHome,
  book: IconBook,
  bookmark: IconBookmark,
  users: IconUsers,
  calendar: IconCalendar,
  box: IconBox,
  flask: IconFlask,
  user: IconUser,
  plus: IconPlus,
  arrowLeft: IconArrowLeft,
  filter: IconFilter,
  search: IconSearch,
  pencil: IconPencil,
  trash: IconTrash,
  eye: IconEye,
  menu: IconMenu,
  sidebarCollapse: IconSidebarCollapse,
  check: IconCheck,
  chart: IconChart,
  moon: IconMoon,
  sun: IconSun,
  linkedin: IconLinkedin,
  instagram: IconInstagram,
  github: IconGithub,
} as const;

export type IconName = keyof typeof Icons;
