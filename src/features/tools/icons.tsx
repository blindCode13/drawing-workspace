import type { ReactNode, SVGProps } from "react";

function Icon({ children, ...props }: SVGProps<SVGSVGElement> & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={20}
      height={20}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  );
}

type IconProps = SVGProps<SVGSVGElement>;

export const SelectIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M5.5 3.5l13 6.3-5.7 1.8L10 17.5z" />
    <path d="M12.8 11.6l4.7 5.9" />
  </Icon>
);

export const PenIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4 20l1.1-4.3L16.4 4.4a2 2 0 0 1 2.8 0l.4.4a2 2 0 0 1 0 2.8L8.3 18.9z" />
    <path d="M14.3 6.5l3.2 3.2" />
  </Icon>
);

export const EraserIcon = (p: IconProps) => (
  <Icon {...p}>
    <g transform="rotate(-45 12 12)">
      <rect x="3.5" y="8.5" width="17" height="7" rx="1.6" />
      <path d="M11 8.5v7" />
    </g>
  </Icon>
);

export const TapIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="12" cy="12" r="2.6" />
    <path d="M6 6.4a8 8 0 0 0 0 11.2M18 6.4a8 8 0 0 1 0 11.2" />
  </Icon>
);

export const BoxIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="4" y="4" width="16" height="16" rx="1.5" strokeDasharray="3 3" />
  </Icon>
);

export const LassoIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M8 17.6C4.9 16.5 3 14.5 3 12.2 3 8.8 7 6 12 6s9 2.8 9 6.2-4 6.2-9 6.2c-.7 0-1.5-.1-2.2-.2" strokeDasharray="3 2.6" />
    <path d="M9.6 18.4c-.4 1.3-1.4 2.2-2.9 2.6" />
  </Icon>
);

export const UndoIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M9 14L4 9l5-5" />
    <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
  </Icon>
);

export const RedoIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M15 14l5-5-5-5" />
    <path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />
  </Icon>
);

export const TrashIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
  </Icon>
);

export const CopyIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="8.5" y="8.5" width="11" height="11" rx="2" />
    <path d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2" />
  </Icon>
);

export const DuplicateIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="3.5" y="3.5" width="11" height="11" rx="2" />
    <rect x="9.5" y="9.5" width="11" height="11" rx="2" fill="white" />
    <path d="M15 12.8v5.4M12.3 15.5h5.4" />
  </Icon>
);

export const PasteIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="5" y="4.5" width="14" height="16" rx="2" />
    <path d="M9 4.5V3.8a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v.7M9 11h6M9 15h4" />
  </Icon>
);

export const ThicknessIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4 6h16" strokeWidth={1.2} />
    <path d="M4 12h16" strokeWidth={2.6} />
    <path d="M4 19h16" strokeWidth={4.4} />
  </Icon>
);

export const ColorIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.4 0 2-.9 2-1.8 0-1.3-1-1.6-1-2.7 0-.9.7-1.5 1.6-1.5H17a3.5 3.5 0 0 0 3.5-3.5C20.5 6.7 16.7 3.5 12 3.5z" />
    <circle cx="7.8" cy="11" r="1" />
    <circle cx="10.5" cy="7.6" r="1" />
    <circle cx="14.8" cy="7.8" r="1" />
  </Icon>
);
