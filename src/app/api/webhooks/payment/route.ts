import { container } from '@/container'
import { withErrorHandling } from '@/shared/http'

export const dynamic = 'force-dynamic'

export const POST = withErrorHandling(async (req) => {
  const rawBody = await req.text()
  const signatureHeader = req.headers.get('x-callback-api-key')

  const result = await container.payments.handleWebhook(rawBody, signatureHeader)

  return new Response(
    JSON.stringify({
      message: result.message,
      duplicate: result.duplicate,
    }),
    {
      status: result.statusCode,
      headers: {
        'Content-Type': 'application/json',
      },
    },
  )
})
