import { useMemo, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { createSession, getSession, updateSession } from '@/api/sessions'
import { listPrograms } from '@/api/programs'
import { listSponsors, listFacilities } from '@/api/catalogs'
import { useAuth } from '@/hooks/useAuth'
import { isCountyScopedRole } from '@/lib/roles'
import { KENYA_COUNTIES, EDITABLE_SESSION_STATUSES } from '@/lib/constants'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { getApiErrorMessage } from '@/lib/utils'
import { formErrorSummary } from '@/lib/form'
import type { TrainingSession } from '@/types'
import { AlertTriangle } from 'lucide-react'

const schema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters'),
  program_id: z.string().min(1, 'Training program is required'),
  county: z.string().min(1, 'County is required'),
  facility: z.string().trim().min(2, 'Facility is required'),
  venue: z.string().optional(),
  funding_source: z.string().optional(),
  sponsor_id: z.string().optional(),
  start_date: z.string().min(1, 'Start date is required'),
  end_date: z.string().min(1, 'End date is required'),
  status: z.enum(EDITABLE_SESSION_STATUSES),
}).refine((d) => d.start_date <= d.end_date, {
  message: 'End date must be on or after start date',
  path: ['end_date'],
})

type FormData = z.infer<typeof schema>

export function SessionCreatePage() {
  return <SessionForm />
}

export function SessionEditPage() {
  const { sessionId = '' } = useParams()
  const { data: session, isLoading, isError, error } = useQuery({
    queryKey: ['session', sessionId],
    queryFn: () => getSession(sessionId),
    enabled: !!sessionId,
  })

  if (isLoading) {
    return <div className="mx-auto h-96 max-w-2xl animate-pulse rounded-xl bg-gray-100" />
  }
  if (isError || !session) {
    return (
      <div className="mx-auto max-w-2xl rounded-xl border border-red-200 bg-red-50 px-5 py-6 text-sm text-red-700">
        {getApiErrorMessage(error, 'Could not load this session.')}
      </div>
    )
  }
  return <SessionForm existing={session} />
}

function SessionForm({ existing }: { existing?: TrainingSession }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [error, setError] = useState('')
  const countyLocked = !!user && isCountyScopedRole(user.role)
  const isEdit = !!existing
  // A completed session keeps its status; the API only accepts Upcoming / In progress here
  const statusEditable = !existing || existing.status !== 'COMPLETED'

  const { data: programs = [], isLoading: programsLoading } = useQuery({
    queryKey: ['programs'],
    queryFn: () => listPrograms(true),
  })

  const { data: sponsorsData } = useQuery({
    queryKey: ['sponsors', true],
    queryFn: () => listSponsors({ active_only: true, limit: 200 }),
  })
  const sponsors = sponsorsData?.items ?? []

  const { register, handleSubmit, setValue, control, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: existing
      ? {
          title: existing.title,
          program_id: existing.program_id ?? '',
          county: existing.county,
          facility: existing.facility,
          venue: existing.venue ?? '',
          funding_source: existing.funding_source ?? '',
          sponsor_id: existing.sponsor_id ?? undefined,
          start_date: existing.start_date,
          end_date: existing.end_date,
          status: existing.status === 'IN_PROGRESS' ? 'IN_PROGRESS' : 'UPCOMING',
        }
      : {
          county: user?.county ?? '',
          status: 'UPCOMING',
        },
  })
  const watched = useWatch({ control })

  const selectedCounty = watched.county || user?.county || ''
  const { data: facilitiesData } = useQuery({
    queryKey: ['facilities', selectedCounty],
    queryFn: () => listFacilities({ county: selectedCounty || undefined, active_only: true, limit: 200 }),
    enabled: !!selectedCounty,
  })
  // Keep the session's current facility selectable even if it isn't in the catalog
  const facilityOptions = useMemo(() => {
    const opts = (facilitiesData?.items ?? []).map((f) => ({
      value: f.name,
      label: f.mfl_code ? `${f.name} (${f.mfl_code})` : f.name,
    }))
    const current = watched.facility
    if (current && opts.length > 0 && !opts.some((o) => o.value === current)) {
      opts.unshift({ value: current, label: current })
    }
    return opts
  }, [facilitiesData, watched.facility])

  const mutation = useMutation({
    mutationFn: (data: FormData) => {
      const payload = {
        title: data.title.trim(),
        program_id: data.program_id,
        county: countyLocked && user?.county ? user.county : data.county,
        facility: data.facility.trim(),
        start_date: data.start_date,
        end_date: data.end_date,
        ...(statusEditable ? { status: data.status } : {}),
      }
      if (existing) {
        // Empty strings clear optional fields on the server
        return updateSession(existing.id, {
          ...payload,
          venue: data.venue?.trim() ?? '',
          funding_source: data.funding_source?.trim() ?? '',
          sponsor_id: data.sponsor_id ?? '',
        })
      }
      return createSession({
        ...payload,
        venue: data.venue?.trim() || undefined,
        funding_source: data.funding_source?.trim() || undefined,
        sponsor_id: data.sponsor_id || undefined,
      })
    },
    onSuccess: (session) => {
      queryClient.invalidateQueries({ queryKey: ['sessions'] })
      queryClient.invalidateQueries({ queryKey: ['session', session.id] })
      queryClient.invalidateQueries({ queryKey: ['stats'] })
      navigate(`/sessions/${session.id}`)
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  })

  const onSubmit = (data: FormData) => {
    setError('')
    mutation.mutate(data)
  }

  const submitLabel = isEdit
    ? (existing.approval_status === 'REJECTED' ? 'Save & Resubmit for Approval' : 'Save Changes')
    : 'Create Session'

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{isEdit ? 'Edit Training Session' : 'New Training Session'}</h1>
        <p className="text-sm text-gray-500">
          {isEdit ? existing.title : 'Create a session for county approval'}
        </p>
      </div>

      {existing?.approval_status === 'REJECTED' && (
        <div className="flex items-start gap-3 rounded-xl bg-red-50 px-4 py-3 ring-1 ring-red-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
          <div className="text-sm text-red-800">
            <p className="font-semibold">This session was rejected</p>
            {existing.approval_note && <p className="mt-1">Reason: {existing.approval_note}</p>}
            <p className="mt-1">Fix the details below and save. The session goes back to the county for approval.</p>
          </div>
        </div>
      )}
      {existing?.approval_status === 'APPROVED' && (
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">
          Changing the county, facility or dates sends this session back for county approval.
        </p>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Session details</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit, (errs) => setError(formErrorSummary(errs)))} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="title">Training title</Label>
              <Input id="title" placeholder="e.g. NASCOP HTS Training" {...register('title')} />
              {errors.title && <p className="text-xs text-red-600">{errors.title.message}</p>}
            </div>

            <div className="space-y-2">
              <Label>Training program</Label>
              <Select
                value={watched.program_id || undefined}
                onValueChange={(v) => setValue('program_id', v, { shouldValidate: true })}
                disabled={programsLoading || programs.length === 0}
              >
                <SelectTrigger>
                  <SelectValue placeholder={programsLoading ? 'Loading programs…' : 'Select NHITC program'} />
                </SelectTrigger>
                <SelectContent>
                  {programs.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.code} — {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.program_id && <p className="text-xs text-red-600">{errors.program_id.message}</p>}
              {!programsLoading && programs.length === 0 && (
                <p className="text-xs text-amber-700">
                  No programs in catalog. Ask a system administrator to seed the NHITC program list.
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>County</Label>
                {countyLocked ? (
                  <>
                    <Input value={user?.county ?? ''} disabled readOnly />
                    <input type="hidden" {...register('county')} />
                    <p className="text-xs text-gray-500">County is locked to your assigned county.</p>
                  </>
                ) : (
                  <Select
                    value={watched.county || undefined}
                    onValueChange={(v) => { setValue('county', v, { shouldValidate: true }); setValue('facility', '') }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select county" />
                    </SelectTrigger>
                    <SelectContent>
                      {KENYA_COUNTIES.map((c) => (
                        <SelectItem key={c} value={c}>{c}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                {errors.county && <p className="text-xs text-red-600">{errors.county.message}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="facility">Facility</Label>
                {facilityOptions.length > 0 ? (
                  <Select
                    value={watched.facility || undefined}
                    onValueChange={(v) => setValue('facility', v, { shouldValidate: true })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select facility" />
                    </SelectTrigger>
                    <SelectContent>
                      {facilityOptions.map((f) => (
                        <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input id="facility" placeholder="Health facility name" {...register('facility')} />
                )}
                {errors.facility && <p className="text-xs text-red-600">{errors.facility.message}</p>}
                {facilityOptions.length === 0 && (
                  <p className="text-xs text-gray-500">No catalog facilities — type the facility name.</p>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="venue">Venue (optional)</Label>
                <Input id="venue" placeholder="Training venue" {...register('venue')} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="funding_source">Funding source (optional)</Label>
                <Input id="funding_source" placeholder="e.g. PEPFAR, GOK" {...register('funding_source')} />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Sponsor (optional)</Label>
              <Select
                value={watched.sponsor_id || 'none'}
                onValueChange={(v) => setValue('sponsor_id', v === 'none' ? undefined : v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select sponsor" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No sponsor</SelectItem>
                  {sponsors.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.code ? `${s.code} — ${s.name}` : s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="start_date">Start date</Label>
                <Input id="start_date" type="date" {...register('start_date')} />
                {errors.start_date && <p className="text-xs text-red-600">{errors.start_date.message}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="end_date">End date</Label>
                <Input id="end_date" type="date" {...register('end_date')} />
                {errors.end_date && <p className="text-xs text-red-600">{errors.end_date.message}</p>}
              </div>
            </div>

            {statusEditable && (
              <div className="space-y-2">
                <Label>Status</Label>
                <Select value={watched.status} onValueChange={(v) => setValue('status', v as FormData['status'])}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {EDITABLE_SESSION_STATUSES.map((s) => (
                      <SelectItem key={s} value={s}>{s.replace(/_/g, ' ')}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-gray-500">
                  A session becomes Completed when you mark it complete or submit its report.
                </p>
              </div>
            )}

            {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

            <div className="flex gap-3">
              <Button type="submit" disabled={isSubmitting || mutation.isPending}>
                {mutation.isPending ? 'Saving…' : submitLabel}
              </Button>
              <Button type="button" variant="outline" asChild>
                <Link to={existing ? `/sessions/${existing.id}` : '/sessions'}>Cancel</Link>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
