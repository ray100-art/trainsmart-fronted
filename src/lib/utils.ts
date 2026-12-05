import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/
const HAS_TIMEZONE = /(Z|[+-]\d{2}:?\d{2})$/

/** Parse API dates: plain dates are local calendar days; timestamps without a zone are UTC. */
function parseApiDate(value: string) {
  if (DATE_ONLY.test(value)) return new Date(value + 'T00:00:00')
  return new Date(HAS_TIMEZONE.test(value) ? value : value + 'Z')
}

export function formatDate(date: string) {
  const d = parseApiDate(date)
  if (Number.isNaN(d.getTime())) return date
  return d.toLocaleDateString('en-KE', { year: 'numeric', month: 'short', day: 'numeric' })
}

export function formatDateTime(value: string) {
  const d = parseApiDate(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleString('en-KE', {
    year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  })
}

/** Today's date as YYYY-MM-DD in the user's own time zone (not UTC). */
export function localDateStamp(d = new Date()) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function getApiErrorMessage(error: unknown, fallback = 'Something went wrong.') {
  if (error && typeof error === 'object' && 'response' in error) {
    const detail = (error as { response?: { data?: { detail?: unknown } } }).response?.data?.detail
    if (typeof detail === 'string') return detail
    if (Array.isArray(detail)) {
      return detail.map((d) => (typeof d === 'object' && d && 'msg' in d ? String(d.msg) : String(d))).join(', ')
    }
  }
  if (error instanceof Error) return error.message
  return fallback
}
