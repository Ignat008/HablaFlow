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

export function SpainFlag({ className = '' }: DecorationProps) {
  return (
    <svg className={className} viewBox="0 0 180 112" aria-label="Bandera de España" role="img">
      <rect width="180" height="112" rx="8" fill="#A92D32" />
      <rect y="28" width="180" height="56" fill="#E0A526" />
      <path d="M46 43h10v28H46zM40 48h22v18H40z" fill="#A92D32" />
      <path d="m51 38 6 8H45l6-8Zm-12 14h24M39 70h24" stroke="#A92D32" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function FlamencoFan({ className = '' }: DecorationProps) {
  return (
    <svg className={className} viewBox="0 0 160 170" fill="none" aria-hidden="true">
      <path d="M20 145C34 73 58 25 80 16c22 9 46 57 60 129H20Z" fill="currentColor" opacity=".14" />
      <path d="M80 16v129M58 26l22 119M38 42l42 103M122 42l-42 103M142 145H18" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
      <path d="M20 145c20 11 41 14 60 14 19 0 40-3 60-14" stroke="currentColor" strokeWidth="5" />
      <circle cx="80" cy="16" r="7" fill="currentColor" />
    </svg>
  );
}

export function Castanets({ className = '' }: DecorationProps) {
  return (
    <svg className={className} viewBox="0 0 150 130" fill="none" aria-hidden="true">
      <path d="M75 68C50 18 20 18 12 44c-6 20 18 47 63 24Zm0 0c25-50 55-50 63-24 6 20-18 47-63 24Z" fill="currentColor" />
      <circle cx="75" cy="68" r="8" fill="#FFF8E7" />
      <path d="M75 68v52M65 120h20" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
      <path d="M24 43c12 4 20 11 25 22M126 43c-12 4-20 11-25 22" stroke="#FFF8E7" strokeWidth="3" opacity=".8" />
    </svg>
  );
}

export function MoorishArch({ className = '' }: DecorationProps) {
  return (
    <svg className={className} viewBox="0 0 260 180" fill="none" aria-hidden="true">
      <path d="M18 180V95C18 38 54 8 130 8s112 30 112 87v85h-38v-85c0-33-24-49-74-49S56 62 56 95v85H18Z" fill="currentColor" opacity=".12" />
      <path d="M18 180V95C18 38 54 8 130 8s112 30 112 87v85M56 180V95c0-33 24-49 74-49s74 16 74 49v85" stroke="currentColor" strokeWidth="7" />
      <path d="M130 46v134M18 146h224M56 98h148" stroke="currentColor" strokeWidth="3" opacity=".5" />
    </svg>
  );
}

export function FiestaGarland({ className = '' }: DecorationProps) {
  return (
    <svg className={className} viewBox="0 0 420 100" fill="none" aria-hidden="true">
      <path d="M12 18c70 45 326 45 396 0" stroke="currentColor" strokeWidth="3" />
      <g stroke="#fff" strokeWidth="2">
        <path d="m65 44 20-9 3 27Z" fill="#A92D32" />
        <path d="m105 57 21-7-2 27Z" fill="#C58A20" />
        <path d="m146 64 22-3-7 26Z" fill="#6F7B3B" />
        <path d="m188 66 23 1-11 24Z" fill="#A94F3D" />
        <path d="m231 64 22 5-15 21Z" fill="#A92D32" />
        <path d="m275 57 21 9-18 18Z" fill="#C58A20" />
        <path d="m317 46 19 12-21 14Z" fill="#6F7B3B" />
        <path d="m354 33 17 14-23 10Z" fill="#A94F3D" />
      </g>
    </svg>
  );
}
