import { useId } from 'react'

interface WoodfishProps {
  size?: number
  striking?: boolean
  className?: string
}

export function Woodfish({ size = 190, striking = false, className = '' }: WoodfishProps) {
  const uid = useId().replace(/:/g, '')
  const wood = `wf-wood-${uid}`
  const dark = `wf-dark-${uid}`
  const gold = `wf-gold-${uid}`

  return (
    <svg
      className={`woodfish ${striking ? 'is-striking' : ''} ${className}`}
      width={size}
      height={size * 0.83}
      viewBox="0 0 260 216"
      role="img"
      aria-label="木鱼"
    >
      <defs>
        <linearGradient id={wood} x1="0" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stopColor="#C48245" />
          <stop offset="48%" stopColor="#955526" />
          <stop offset="100%" stopColor="#623719" />
        </linearGradient>
        <linearGradient id={dark} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#5A3218" />
          <stop offset="100%" stopColor="#3E2311" />
        </linearGradient>
        <linearGradient id={gold} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFE7A0" />
          <stop offset="100%" stopColor="#C79138" />
        </linearGradient>
      </defs>

      <ellipse cx="126" cy="196" rx="83" ry="11" fill="rgba(28,18,8,.18)" />

      <g className="woodfish-body">
        <path
          d="M21 111c0-43 35-74 88-74 33 0 58 11 77 31l33-18-8 37 20 10-20 10 8 37-33-18c-19 20-44 31-77 31-53 0-88-31-88-74Z"
          fill={`url(#${wood})`}
          stroke="#573017"
          strokeWidth="3"
        />
        <path
          d="M31 111c0-35 30-60 77-60 31 0 55 10 72 28l25-13-5 26 14 8-14 8 5 26-25-13c-17 18-41 28-72 28-47 0-77-25-77-60Z"
          fill="rgba(255,220,170,.09)"
        />
        <path
          d="M31 118c24 13 74 17 122 7 15-3 28-7 39-13"
          fill="none"
          stroke="#4A2A13"
          strokeWidth="9"
          strokeLinecap="round"
        />
        <path
          d="M44 104c7-16 24-29 48-35"
          fill="none"
          stroke="#E4B077"
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0.55"
        />
        <path
          d="M62 52c20-12 44-16 63-13"
          fill="none"
          stroke="#4F2D15"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.55"
        />
        <path
          d="M45 141c12 18 32 29 58 34 20 4 40 2 57-3"
          fill="none"
          stroke="#4D2B13"
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0.55"
        />

        <circle cx="66" cy="97" r="9" fill={`url(#${dark})`} />
        <circle cx="63" cy="94" r="3" fill="#E8B577" opacity="0.7" />
        <path d="M77 84c5-4 11-3 15 2" fill="none" stroke="#5A341A" strokeWidth="2.5" strokeLinecap="round" opacity="0.7" />

        <path
          d="M136 162c-12 0-21-5-27-14 8-4 17-5 25-3"
          fill="none"
          stroke="#D7F75B"
          strokeWidth="4"
          strokeLinecap="round"
          opacity="0.8"
        />
        <circle cx="170" cy="152" r="4" fill={`url(#${gold})`} />
        <circle cx="185" cy="146" r="2.5" fill={`url(#${gold})`} />
      </g>

      <g className="woodfish-mallet">
        <path d="M145 72l67-47" fill="none" stroke="#70441F" strokeWidth="7" strokeLinecap="round" />
        <path d="M145 72l-8 9" fill="none" stroke="#70441F" strokeWidth="7" strokeLinecap="round" />
        <rect x="196" y="6" width="46" height="34" rx="16" fill="#8B542B" stroke="#4D2B13" strokeWidth="3" transform="rotate(-31 219 23)" />
        <path d="M201 11c7-5 15-5 22 0" fill="none" stroke="#D19A5D" strokeWidth="3.5" strokeLinecap="round" transform="rotate(-31 219 23)" />
        <path d="M210 36l-5 12M226 33l-3 11" fill="none" stroke="#4D2B13" strokeWidth="2.5" strokeLinecap="round" opacity="0.5" />
      </g>

      <g className="woodfish-ring" fill="none" stroke="#D7F75B" strokeLinecap="round">
        <path d="M120 34c-7 4-12 9-16 16" strokeWidth="3" />
        <path d="M104 25c-11 6-18 14-23 24" strokeWidth="2" opacity="0.6" />
      </g>
    </svg>
  )
}
