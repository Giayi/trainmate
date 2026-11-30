import { useId } from 'react'

export type MonkeyExpression = 'happy' | 'content' | 'hungry' | 'sleepy'

interface PetMonkeyProps {
  level: number
  mood?: number
  size?: number
  action?: 'idle' | 'happy' | 'eating'
  className?: string
}

function expressionFromMood(mood: number): MonkeyExpression {
  if (mood >= 82) return 'happy'
  if (mood >= 58) return 'content'
  if (mood >= 38) return 'hungry'
  return 'sleepy'
}

export function PetMonkey({ level, mood = 70, size = 260, action = 'idle', className = '' }: PetMonkeyProps) {
  const uid = useId().replace(/:/g, '')
  const stage = level >= 7 ? 3 : level >= 5 ? 2 : level >= 4 ? 1 : 0
  const expression = action === 'happy' ? 'happy' : expressionFromMood(mood)
  const furId = `monkey-fur-${uid}`
  const faceId = `monkey-face-${uid}`
  const vestId = `monkey-vest-${uid}`
  const goldId = `monkey-gold-${uid}`

  return (
    <svg
      className={`pet-monkey pet-monkey--s${stage} pet-monkey--${expression} pet-monkey--${action} ${className}`}
      width={size}
      height={size * 1.08}
      viewBox="0 0 320 346"
      role="img"
      aria-label={`健身小猴，等级 ${level}`}
    >
      <defs>
        <linearGradient id={furId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#C68A52" />
          <stop offset="52%" stopColor="#A26839" />
          <stop offset="100%" stopColor="#7C4A2A" />
        </linearGradient>
        <linearGradient id={faceId} x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0%" stopColor="#F8E0BE" />
          <stop offset="100%" stopColor="#E9BF92" />
        </linearGradient>
        <linearGradient id={vestId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FF8A3C" />
          <stop offset="100%" stopColor="#E84916" />
        </linearGradient>
        <linearGradient id={goldId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFE79A" />
          <stop offset="100%" stopColor="#D6A13D" />
        </linearGradient>
      </defs>

      <ellipse cx="160" cy="322" rx="85" ry="14" fill="rgba(25,18,10,.2)" />

      {stage >= 3 && (
        <path
          className="pet-monkey-cape"
          d="M112 226c-46 27-60 76-55 94 23-6 42-18 61-37 12 17 25 27 42 37 5-20-2-67-48-94Z"
          fill="#C43B23"
          opacity="0.9"
        />
      )}

      <g className="pet-monkey-tail">
        <path
          d="M203 279c48 15 88-4 91-36 2-23-17-39-35-33-15 5-20 24-9 32 10 7 22-1 17-12"
          fill="none"
          stroke="#6E4024"
          strokeWidth="19"
          strokeLinecap="round"
        />
        <path
          d="M203 279c48 15 88-4 91-36 2-23-17-39-35-33-15 5-20 24-9 32 10 7 22-1 17-12"
          fill="none"
          stroke="#A26839"
          strokeWidth="12"
          strokeLinecap="round"
          opacity="0.72"
        />
        <path
          d="M247 241c9 6 18 1 19-9"
          fill="none"
          stroke="#DDAA73"
          strokeWidth="7"
          strokeLinecap="round"
        />
      </g>

      <g className="pet-monkey-inner">
        <g className="pet-monkey-legs">
          <path d="M132 286c-7 17-11 31-10 42" fill="none" stroke="#7C4A2A" strokeWidth="22" strokeLinecap="round" />
          <path d="M188 286c7 17 11 31 10 42" fill="none" stroke="#7C4A2A" strokeWidth="22" strokeLinecap="round" />
          <ellipse cx="116" cy="328" rx="24" ry="10" fill="#5C3922" />
          <ellipse cx="204" cy="328" rx="24" ry="10" fill="#5C3922" />
          <path d="M100 328c9-4 20-4 29 0" fill="none" stroke="#D8A66D" strokeWidth="3" strokeLinecap="round" opacity="0.55" />
          <path d="M191 328c9-4 20-4 29 0" fill="none" stroke="#D8A66D" strokeWidth="3" strokeLinecap="round" opacity="0.55" />
        </g>

        <g className="pet-monkey-body">
          <ellipse cx="160" cy="253" rx="57" ry="67" fill={`url(#${furId})`} />
          <ellipse cx="160" cy="263" rx="31" ry="40" fill={`url(#${faceId})`} opacity="0.86" />
          <path
            d="M113 221c8-12 24-20 47-20s39 8 47 20c5 8 5 25 0 33-13 7-31 10-47 10s-34-3-47-10c-5-8-5-25 0-33Z"
            fill={`url(#${vestId})`}
          />
          <path d="M116 237c13 6 29 9 44 9s31-3 44-9" fill="none" stroke="#D7F75B" strokeWidth="3" opacity="0.8" />
          <path d="M160 210v50" fill="none" stroke="#C73D12" strokeWidth="2" opacity="0.35" />
          <circle cx="160" cy="264" r="3" fill="#B23A12" opacity="0.7" />

          <g className="pet-monkey-arms">
            <path d="M112 231c-15 9-25 24-27 39" fill="none" stroke="#8C5732" strokeWidth="18" strokeLinecap="round" />
            <path d="M208 231c15 9 25 24 27 39" fill="none" stroke="#8C5732" strokeWidth="18" strokeLinecap="round" />
            <circle cx="83" cy="275" r="12" fill="#B47849" />
            <circle cx="237" cy="275" r="12" fill="#B47849" />
            <path d="M76 273c4-4 10-4 14 0" fill="none" stroke="#D8A66D" strokeWidth="2.5" strokeLinecap="round" opacity="0.6" />
            <path d="M230 273c4-4 10-4 14 0" fill="none" stroke="#D8A66D" strokeWidth="2.5" strokeLinecap="round" opacity="0.6" />
          </g>

          <g className="pet-monkey-head">
            <circle cx="75" cy="143" r="35" fill="#7C4A2A" />
            <circle cx="75" cy="143" r="22" fill="#E4A883" />
            <circle cx="245" cy="143" r="35" fill="#7C4A2A" />
            <circle cx="245" cy="143" r="22" fill="#E4A883" />

            <ellipse cx="160" cy="130" rx="78" ry="72" fill={`url(#${furId})`} />
            <path
              d="M160 82c-30 0-51 17-51 42 0 12 6 21 15 27-4 29 14 54 36 54s40-25 36-54c9-6 15-15 15-27 0-25-21-42-51-42Z"
              fill={`url(#${faceId})`}
              stroke="#C79564"
              strokeWidth="2"
            />
            <path
              d="M160 82c-13 0-25 3-34 9 8 11 20 17 34 17s26-6 34-17c-9-6-21-9-34-9Z"
              fill="#9C6339"
            />
            <path d="M95 164c8 7 14 17 16 28-11-3-20-11-24-22Z" fill="#7C4A2A" opacity="0.75" />
            <path d="M225 164c-8 7-14 17-16 28 11-3 20-11 24-22Z" fill="#7C4A2A" opacity="0.75" />

            <g className="pet-monkey-tuft">
              <path d="M148 64c-6-14-1-25 9-32 0 8 4 13 10 17 4-9 11-15 21-17-3 10-1 19 4 26" fill="#7C4A2A" />
              <path d="M161 60c-2-8 0-13 5-17 1 6 3 9 7 12 2-5 6-8 11-9-2 8-2 12 1 16" fill="#B47849" />
            </g>

            <g className="pet-monkey-face">
              <ellipse cx="132" cy="132" rx="8" ry="10" fill="#291A11" className="pet-monkey-eyes" />
              <ellipse cx="188" cy="132" rx="8" ry="10" fill="#291A11" className="pet-monkey-eyes" />
              <circle cx="134.5" cy="129" r="2.4" fill="#fff" opacity="0.85" />
              <circle cx="190.5" cy="129" r="2.4" fill="#fff" opacity="0.85" />
              <path d="M119 115c6-4 14-4 20 0M181 115c6-4 14-4 20 0" fill="none" stroke="#7C4A2A" strokeWidth="2.5" strokeLinecap="round" opacity="0.65" />
              <ellipse cx="160" cy="166" rx="31" ry="23" fill="#FBE7C9" stroke="#D3A374" strokeWidth="1.5" />
              <ellipse cx="150" cy="159" rx="2.6" ry="3.2" fill="#8E5B36" opacity="0.8" />
              <ellipse cx="170" cy="159" rx="2.6" ry="3.2" fill="#8E5B36" opacity="0.8" />
              {expression === 'happy' && (
                <path d="M144 173c10 13 22 13 32 0" fill="#7A3825" stroke="#6F3020" strokeWidth="2" strokeLinecap="round" />
              )}
              {expression === 'content' && (
                <path d="M147 174c8 7 18 7 26 0" fill="none" stroke="#7A3825" strokeWidth="3" strokeLinecap="round" />
              )}
              {expression === 'hungry' && (
                <ellipse cx="160" cy="176" rx="9" ry="10" fill="#7A3825" opacity="0.85" />
              )}
              {expression === 'sleepy' && (
                <path d="M147 175c8 3 18 3 26 0" fill="none" stroke="#7A3825" strokeWidth="2.5" strokeLinecap="round" opacity="0.65" />
              )}
              <ellipse cx="116" cy="158" rx="10" ry="5.5" fill="#E88974" opacity="0.4" />
              <ellipse cx="204" cy="158" rx="10" ry="5.5" fill="#E88974" opacity="0.4" />
            </g>

            {stage >= 1 && (
              <g className="pet-monkey-headband">
                <path d="M95 111c35-17 95-17 130 0" fill="none" stroke="#FF5A1F" strokeWidth="11" strokeLinecap="round" />
                <path d="M223 105l17-12 4 20-13 4z" fill="#FF5A1F" />
                <path d="M218 110l14 2" fill="none" stroke="#FFD39A" strokeWidth="3" strokeLinecap="round" opacity="0.6" />
              </g>
            )}

            {stage >= 2 && (
              <g className="pet-monkey-circlet">
                <path d="M92 104c38-19 98-19 136 0" fill="none" stroke={`url(#${goldId})`} strokeWidth="7" strokeLinecap="round" />
                <circle cx="160" cy="90" r="6" fill={`url(#${goldId})`} />
                <path d="M160 80l4 8-4 7-4-7 4-8Z" fill="#FFF0B2" />
              </g>
            )}
          </g>

          <g className="pet-monkey-wristbands">
            <path d="M92 269c7 3 14 3 21 0" fill="none" stroke="#D7F75B" strokeWidth="5" strokeLinecap="round" />
            <path d="M207 269c7 3 14 3 21 0" fill="none" stroke="#D7F75B" strokeWidth="5" strokeLinecap="round" />
          </g>

          {stage >= 3 && (
            <g className="pet-monkey-crown">
              <path d="M137 79l8-23 15 13 15-13 8 23" fill={`url(#${goldId})`} stroke="#B8872D" strokeWidth="2" strokeLinejoin="round" />
              <circle cx="160" cy="72" r="3.2" fill="#FF5A1F" />
            </g>
          )}

          {action === 'eating' && (
            <g className="pet-monkey-banana">
              <path d="M216 249c12-7 25-4 29 6-11 9-25 9-35 1 1-4 3-6 6-7Z" fill="#FFD84D" stroke="#C0912A" strokeWidth="2" />
              <path d="M218 249c-4 2-7 5-8 8" fill="none" stroke="#8E6A1F" strokeWidth="2.5" strokeLinecap="round" />
              <path d="M228 256c4 0 8-1 11-3" fill="none" stroke="#E6B936" strokeWidth="2" strokeLinecap="round" />
            </g>
          )}
        </g>
      </g>

      <g className="pet-monkey-sparks">
        <circle cx="77" cy="208" r="4" fill="#D7F75B" />
        <circle cx="247" cy="190" r="3" fill="#FFD45C" />
        <circle cx="63" cy="109" r="2.5" fill="#FFB46E" />
        <circle cx="260" cy="251" r="3.5" fill="#D7F75B" opacity="0.7" />
      </g>
    </svg>
  )
}
