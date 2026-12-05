import type { FieldErrors } from 'react-hook-form'

const humanize = (field: string) => {
  const words = field.replace(/_/g, ' ').trim()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/** Readable summary of form validation errors, for forms that show one message box. */
export function formErrorSummary(errors: FieldErrors): string {
  const parts = Object.entries(errors)
    .filter(([, e]) => e)
    .map(([field, e]) => {
      const msg = typeof e?.message === 'string' && e.message ? e.message : 'is invalid'
      const label = humanize(field)
      return msg.toLowerCase().includes(label.toLowerCase()) ? msg : `${label}: ${msg}`
    })
  return parts.length ? `Please fix the following — ${parts.join('; ')}` : 'Please check the form.'
}
