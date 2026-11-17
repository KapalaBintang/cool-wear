import { z } from 'zod'
import { withErrorHandling, parseBody, verifyOrigin, jsonAdminOk } from '@/shared/http'
import { createServerSupabaseClient } from '@/shared/infra/supabase/server'
import { container } from '@/container'

export const dynamic = 'force-dynamic'

const refundSchema = z.object({
  note: z.string().min(1, 'Catatan pengembalian dana wajib diisi'),
})

export const POST = withErrorHandling(async (req, context) => {
  verifyOrigin(req)

  const params = await context.params
  const paymentId = String(params?.id ?? '')

  const body = await parseBody(req, refundSchema)
  const supabase = await createServerSupabaseClient()

  await container.admin.markPaymentRefunded(supabase, {
    paymentId,
    note: body.note,
  })

  return jsonAdminOk({ success: true })
})
