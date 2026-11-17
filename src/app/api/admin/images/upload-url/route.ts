import { z } from 'zod'
import { withErrorHandling, parseBody, verifyOrigin, jsonAdminOk } from '@/shared/http'
import { createServerSupabaseClient } from '@/shared/infra/supabase/server'
import { container } from '@/container'

export const dynamic = 'force-dynamic'

const uploadUrlSchema = z.object({
  filename: z.string().min(1, 'Nama file wajib diisi'),
  contentType: z.string().min(1, 'Tipe konten wajib diisi'),
  fileSize: z.number().int().min(0).optional(),
})

export const POST = withErrorHandling(async (req) => {
  verifyOrigin(req)
  const body = await parseBody(req, uploadUrlSchema)

  const supabase = await createServerSupabaseClient()
  const result = await container.admin.createProductImageUploadUrl(
    supabase,
    body.filename,
    body.contentType,
    body.fileSize
  )

  return jsonAdminOk(result)
})
