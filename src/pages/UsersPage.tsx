import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { strongPassword } from '@/lib/password'
import { activateUser, deactivateUser, listUsers, registerUser } from '@/api/auth'
import { KENYA_COUNTIES, ROLE_LABELS } from '@/lib/constants'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { LegacyCertificateImport } from '@/components/admin/LegacyCertificateImport'
import { getApiErrorMessage } from '@/lib/utils'
import { formErrorSummary } from '@/lib/form'
import { ChevronLeft, ChevronRight } from 'lucide-react'

const schema = z.object({
  username: z.string().min(3),
  email: z.string().email(),
  password: strongPassword,
  full_name: z.string().min(2),
  role: z.string().min(1),
  county: z.string().min(1),
  staff_number: z.string().optional(),
})

type FormData = z.infer<typeof schema>

const ROLES = Object.keys(ROLE_LABELS)
const PAGE_SIZE = 50

export function UsersPage() {
  const queryClient = useQueryClient()
  const [error, setError] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [page, setPage] = useState(0)

  const { data, isLoading } = useQuery({
    queryKey: ['users', page],
    queryFn: () => listUsers(page * PAGE_SIZE, PAGE_SIZE),
  })
  const users = data?.items ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  const { register, handleSubmit, setValue, control, reset, formState: { isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { role: 'ROLE_TRAINER', county: 'Nairobi' },
  })
  const watched = useWatch({ control })

  const createMut = useMutation({
    mutationFn: registerUser,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
      reset()
      setShowForm(false)
      setError('')
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  })

  const toggleMut = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      active ? activateUser(id) : deactivateUser(id),
    onSuccess: () => {
      setError('')
      queryClient.invalidateQueries({ queryKey: ['users'] })
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  })

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">User Management</h1>
          <p className="text-sm text-gray-500">System administrator accounts</p>
        </div>
        <Button onClick={() => setShowForm(!showForm)}>
          {showForm ? 'Cancel' : 'Create User'}
        </Button>
      </div>

      {showForm && (
        <Card>
          <CardHeader><CardTitle className="text-base">New user</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit((d) => createMut.mutate(d), (errs) => setError(formErrorSummary(errs)))} className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Full name</Label>
                <Input {...register('full_name')} />
              </div>
              <div className="space-y-2">
                <Label>Username</Label>
                <Input {...register('username')} />
              </div>
              <div className="space-y-2">
                <Label>Email</Label>
                <Input type="email" {...register('email')} />
              </div>
              <div className="space-y-2">
                <Label>Password</Label>
                <Input type="password" {...register('password')} />
              </div>
              <div className="space-y-2">
                <Label>Role</Label>
                <Select value={watched.role} onValueChange={(v) => setValue('role', v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {ROLES.map((r) => (
                      <SelectItem key={r} value={r}>{ROLE_LABELS[r]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>County</Label>
                <Select value={watched.county} onValueChange={(v) => setValue('county', v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {KENYA_COUNTIES.map((c) => (
                      <SelectItem key={c} value={c}>{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label>Staff number (optional)</Label>
                <Input {...register('staff_number')} />
              </div>
              {error && <p className="sm:col-span-2 text-sm text-red-600">{error}</p>}
              <Button type="submit" className="sm:col-span-2" disabled={isSubmitting || createMut.isPending}>
                Create User
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <p className="text-sm text-gray-500">Loading users…</p>
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border bg-white">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="border-b bg-gray-50 text-left text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Username</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">County</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-b last:border-0">
                    <td className="px-4 py-3 font-medium">{u.full_name}</td>
                    <td className="px-4 py-3">{u.username}</td>
                    <td className="px-4 py-3">{ROLE_LABELS[u.role] ?? u.role}</td>
                    <td className="px-4 py-3">{u.county}</td>
                    <td className="px-4 py-3">
                      <Badge variant={u.is_active ? 'approved' : 'rejected'}>
                        {u.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={toggleMut.isPending}
                        onClick={() => toggleMut.mutate({ id: u.id, active: !u.is_active })}
                      >
                        {u.is_active ? 'Deactivate' : 'Activate'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between text-sm text-gray-500">
            <span>{total} user{total === 1 ? '' : 's'}</span>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={page <= 0} onClick={() => setPage((p) => p - 1)}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span>Page {page + 1} / {totalPages}</span>
              <Button variant="outline" size="sm" disabled={page + 1 >= totalPages} onClick={() => setPage((p) => p + 1)}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </>
      )}
      <LegacyCertificateImport />
    </div>
  )
}
