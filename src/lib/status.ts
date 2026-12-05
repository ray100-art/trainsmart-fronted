import type { BadgeProps } from '@/components/ui/badge'

export function statusBadgeVariant(status: string): BadgeProps['variant'] {
  const map: Record<string, BadgeProps['variant']> = {
    PENDING: 'pending', APPROVED: 'approved', REJECTED: 'rejected',
    UPCOMING: 'upcoming', IN_PROGRESS: 'progress', COMPLETED: 'completed',
    PRESENT: 'approved', ABSENT: 'rejected',
  }
  return map[status] ?? 'default'
}
