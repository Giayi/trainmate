interface GlyphProps {
  name: string
  size?: number
  strokeWidth?: number
}

export function EquipmentGlyph({ name, size = 48, strokeWidth = 2.6 }: GlyphProps) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 64 64',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  }

  switch (name) {
    case 'dumbbell':
      return (
        <svg {...common}>
          <path d="M17 32h30" />
          <rect x="8" y="23" width="9" height="18" rx="2.5" />
          <rect x="47" y="23" width="9" height="18" rx="2.5" />
          <path d="M4 28v8M60 28v8" />
        </svg>
      )
    case 'kettlebell':
      return (
        <svg {...common}>
          <path d="M24 23c-3 3-4 6-4 9" />
          <path d="M40 23c3 3 4 6 4 9" />
          <path d="M24 23c0-6 3-9 8-9s8 3 8 9" />
          <path d="M22 31c0 7 4 11 10 11s10-4 10-11c0-8-4-12-10-12s-10 4-10 12Z" />
          <path d="M27 37c2 2 8 2 10 0" />
        </svg>
      )
    case 'barbell':
      return (
        <svg {...common}>
          <path d="M12 32h40" />
          <rect x="7" y="21" width="6" height="22" rx="2" />
          <rect x="15" y="24" width="5" height="16" rx="1.5" />
          <rect x="44" y="24" width="5" height="16" rx="1.5" />
          <rect x="51" y="21" width="6" height="22" rx="2" />
          <path d="M3 28v8M61 28v8" />
        </svg>
      )
    case 'bench':
      return (
        <svg {...common}>
          <path d="M10 31h44" />
          <path d="M16 31v10M48 31v10" />
          <path d="M12 45h8M44 45h8" />
          <path d="M20 24h13" />
          <path d="M10 31l3-7h5" />
          <path d="M33 31l3-5h8" />
        </svg>
      )
    case 'cable':
      return (
        <svg {...common}>
          <path d="M17 8v48M47 8v48M17 8h30M17 56h30" />
          <circle cx="47" cy="18" r="4" />
          <path d="M43 18H27l-3 13" />
          <path d="M24 31v6M20 37h8" />
          <rect x="23" y="46" width="18" height="6" rx="2" />
        </svg>
      )
    case 'lat':
      return (
        <svg {...common}>
          <path d="M12 10h40M32 10v12" />
          <path d="M18 24h28" />
          <path d="M18 24l4 7M46 24l-4 7" />
          <rect x="23" y="37" width="18" height="7" rx="2" />
          <path d="M25 44v8M39 44v8M20 52h24" />
        </svg>
      )
    case 'legpress':
      return (
        <svg {...common}>
          <path d="M9 15h23" />
          <path d="M13 15v12h14v-12" />
          <path d="M27 27l19 8" />
          <path d="M50 19l6 26" />
          <path d="M40 38h17" />
          <path d="M15 27v20h28" />
          <path d="M9 51h38" />
        </svg>
      )
    case 'smith':
      return (
        <svg {...common}>
          <path d="M17 6v52M47 6v52" />
          <path d="M12 6h10M42 6h10" />
          <path d="M20 27h24" />
          <rect x="15" y="23" width="5" height="8" rx="1.5" />
          <rect x="44" y="23" width="5" height="8" rx="1.5" />
          <path d="M22 42h20" />
          <circle cx="24" cy="42" r="3" />
          <circle cx="40" cy="42" r="3" />
        </svg>
      )
    case 'treadmill':
      return (
        <svg {...common}>
          <path d="M9 46h38" />
          <path d="M14 46l4-8h30l-3 8" />
          <path d="M24 38V21" />
          <path d="M24 21h15" />
          <path d="M35 21l4 9" />
          <path d="M53 46l3-18" />
          <path d="M15 54h36" />
          <path d="M20 54v-8M45 54v-8" />
        </svg>
      )
    case 'rower':
      return (
        <svg {...common}>
          <path d="M8 47h48" />
          <path d="M13 47l9-7M46 47l-7-6" />
          <rect x="27" y="34" width="13" height="6" rx="2" />
          <path d="M40 34l8-9" />
          <circle cx="50" cy="22" r="4" />
          <path d="M48 26l-10 6" />
          <path d="M16 40h14" />
          <circle cx="14" cy="40" r="2" />
        </svg>
      )
    case 'band':
      return (
        <svg {...common}>
          <path d="M9 22c8-10 20 10 30 0s15 2 16 8" />
          <path d="M9 38c8-10 20 10 30 0s15 2 16 8" />
          <path d="M11 18v22M53 27v22" />
        </svg>
      )
    case 'foam':
      return (
        <svg {...common}>
          <ellipse cx="32" cy="19" rx="15" ry="6" />
          <path d="M17 19v26c0 3 7 6 15 6s15-3 15-6V19" />
          <path d="M17 32c0 3 7 6 15 6s15-3 15-6" />
          <path d="M23 15c2 2 5 3 9 3" />
        </svg>
      )
    case 'mat':
      return (
        <svg {...common}>
          <rect x="10" y="26" width="38" height="20" rx="4" />
          <path d="M48 26c4 0 7 2 7 5v10c0 3-3 5-7 5" />
          <path d="M44 26c4 0 7 2 7 5" />
          <path d="M16 31h22M16 37h18" />
        </svg>
      )
    case 'pullup':
      return (
        <svg {...common}>
          <path d="M10 12h44M14 12v50M50 12v50" />
          <path d="M18 12v9M46 12v9" />
          <path d="M18 21h28" />
          <path d="M22 21l-3 9M42 21l3 9" />
          <circle cx="19" cy="33" r="3" />
          <circle cx="45" cy="33" r="3" />
        </svg>
      )
    case 'rope':
      return (
        <svg {...common}>
          <path d="M26 12c-6 8 6 12 0 20s6 12 0 20" />
          <path d="M38 12c6 8-6 12 0 20s-6 12 0 20" />
          <path d="M20 11h12M32 52h12" />
        </svg>
      )
    default:
      return (
        <svg {...common}>
          <circle cx="32" cy="32" r="20" />
          <path d="M32 20v24M20 32h24" />
        </svg>
      )
  }
}
