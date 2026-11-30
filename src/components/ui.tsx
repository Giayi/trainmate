import { useEffect, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AlertTriangle, Check, CheckCircle2, Info, Star, X } from 'lucide-react'
import { useApp } from '../store'
import type { Coach } from '../types'

type ModalSize = 'sm' | 'md' | 'lg' | 'xl' | 'full'

interface ModalProps {
  open: boolean
  onClose: () => void
  children: ReactNode
  size?: ModalSize
  panelClassName?: string
  hideClose?: boolean
  labelledBy?: string
}

export function Modal({
  open,
  onClose,
  children,
  size = 'lg',
  panelClassName = '',
  hideClose = false,
  labelledBy,
}: ModalProps) {
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [open, onClose])

  if (!open) return null
  return createPortal(
    <div
      className="modal-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        className={`modal-panel modal-panel--${size} ${panelClassName}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
      >
        {!hideClose && (
          <button className="modal-close" onClick={onClose} aria-label="关闭">
            <X size={19} />
          </button>
        )}
        {children}
      </div>
    </div>,
    document.body,
  )
}

export function ToastViewport() {
  const { toasts, dismissToast } = useApp()
  return createPortal(
    <div className="toast-viewport" aria-live="polite">
      {toasts.map((toast) => (
        <button
          key={toast.id}
          className={`toast toast--${toast.tone ?? 'default'}`}
          onClick={() => dismissToast(toast.id)}
        >
          <span className="toast-icon">
            {toast.tone === 'warning' ? (
              <AlertTriangle size={17} />
            ) : toast.tone === 'success' ? (
              <CheckCircle2 size={17} />
            ) : (
              <Info size={17} />
            )}
          </span>
          <span className="toast-copy">
            <strong>{toast.title}</strong>
            {toast.description && <span>{toast.description}</span>}
          </span>
          <X size={15} className="toast-x" />
        </button>
      ))}
    </div>,
    document.body,
  )
}

export function ProgressRing({
  value,
  size = 88,
  stroke = 7,
  color = 'var(--accent)',
  track = 'rgba(255,255,255,.15)',
  children,
}: {
  value: number
  size?: number
  stroke?: number
  color?: string
  track?: string
  children?: ReactNode
}) {
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (Math.max(0, Math.min(100, value)) / 100) * circumference
  return (
    <div className="progress-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={track} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <span className="progress-ring-label">{children}</span>
    </div>
  )
}

export function BMIScale({ value, compact = false }: { value: number; compact?: boolean }) {
  const position = Math.max(0, Math.min(100, ((value - 15) / 20) * 100))
  return (
    <div className={`bmi-scale ${compact ? 'bmi-scale--compact' : ''}`}>
      <div className="bmi-scale-track">
        <span style={{ width: '17.5%', background: '#86BFE8' }} />
        <span style={{ width: '27.5%', background: '#5E9B76' }} />
        <span style={{ width: '20%', background: '#F2A35E' }} />
        <span style={{ width: '35%', background: '#E4674C' }} />
        <i className="bmi-scale-marker" style={{ left: `${position}%` }}>
          <b />
        </i>
      </div>
      {!compact && (
        <div className="bmi-scale-labels">
          <span>偏瘦</span>
          <span>标准</span>
          <span>偏重</span>
          <span>肥胖</span>
        </div>
      )}
    </div>
  )
}

export function CoachAvatar({
  coach,
  size = 64,
  className = '',
}: {
  coach: Pick<Coach, 'name' | 'initials' | 'accent'>
  size?: number
  className?: string
}) {
  return (
    <div
      className={`coach-avatar ${className}`}
      style={{ '--avatar-accent': coach.accent, width: size, height: size } as CSSProperties}
      aria-label={coach.name}
    >
      <span className="coach-avatar-orbit" />
      <span className="coach-avatar-line" />
      <span className="coach-avatar-initial">{coach.initials}</span>
      <span className="coach-avatar-dot" />
    </div>
  )
}

export function Rating({ value, count, light = false }: { value: number; count?: number; light?: boolean }) {
  return (
    <span className={`rating ${light ? 'rating--light' : ''}`}>
      <Star size={13} fill="currentColor" />
      <b>{value.toFixed(1)}</b>
      {count !== undefined && <span>({count})</span>}
    </span>
  )
}

export function FeatureCheck({ children }: { children: ReactNode }) {
  return (
    <span className="feature-check">
      <Check size={13} />
      {children}
    </span>
  )
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
  label?: string
}) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={option.value === value ? 'is-active' : ''}
          onClick={() => onChange(option.value)}
          aria-pressed={option.value === value}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

export function PageHeading({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string
  title: ReactNode
  description?: string
  actions?: ReactNode
}) {
  return (
    <header className="page-heading">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {description && <p className="page-description">{description}</p>}
      </div>
      {actions && <div className="page-heading-actions">{actions}</div>}
    </header>
  )
}
