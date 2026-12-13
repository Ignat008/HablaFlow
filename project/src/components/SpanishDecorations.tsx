interface DecorationProps {
  className?: string;
}

export function BullMark({ className = '' }: DecorationProps) {
  return (
    <svg className={className} viewBox="0 0 180 150" fill="none" aria-hidden="true">
      <path d="M38 68c10-20 31-34 52-34 25 0 49 16 57 39 5 15 1 29-8 40l-17 7-10 22H88l-7-20H55l-8-22-20-10 11-22Z" fill="currentColor" />
      <path d="M42 71 20 55l-10 7 21 26M136 71l24-20 10 8-20 26M72 34 57 18l-15 3 13 21M108 34l15-16 15 3-13 21" fill="currentColor" />
      <path d="M89 122v20M108 122l8 20M72 122l-7 20" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".75" />
      <circle cx="68" cy="76" r="4" fill="#fff" opacity=".9" />
      <circle cx="121" cy="76" r="4" fill="#fff" opacity=".9" />
    </svg>
  );
}

export function SpanishCrest({ className = '' }: DecorationProps) {
  return (
    <svg className={className} viewBox="0 0 100 120" fill="none" aria-hidden="true">
      <path d="M50 8c14 9 28 12 40 12v38c0 28-15 44-40 54-25-10-40-26-40-54V20c12 0 26-3 40-12Z" fill="currentColor" />
      <path d="M50 20v78M20 42h60M20 72h60" stroke="#fff" strokeWidth="4" opacity=".9" />
      <path d="M18 20h64M50 8l-8-7h16l-8 7Z" fill="#fff" opacity=".95" />
      <path d="M27 32h46v30H27V32Zm23 0v30M27 62h46" stroke="#fff" strokeWidth="3" />
      <path d="m31 29 4-7 4 7m22 0 4-7 4 7" stroke="#fff" strokeWidth="3" strokeLinejoin="round" />
    </svg>
  );
}

export function AzulejoDivider({ className = '' }: DecorationProps) {
  return (
    <svg className={className} viewBox="0 0 260 34" fill="none" aria-hidden="true">
      <path d="M1 17h68M191 17h68" stroke="currentColor" strokeWidth="1.5" />
      <g transform="translate(130 17)" stroke="currentColor" strokeWidth="1.5">
        <circle r="15" />
        <circle r="7" />
        <path d="M0-15c8 4 11 8 7 15 7 4 7 9 0 15-8-4-11-8-7-15-7-4-7-9 0-15Zm0 30c-8-4-11-8-7-15-7-4-7-9 0-15 8 4 11 8 7 15 7 4 7 9 0 15Z" />
      </g>
    </svg>
  );
}
