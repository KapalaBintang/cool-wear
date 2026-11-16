import { container } from '@/container'
import { withErrorHandling, parseBody, jsonOk } from '@/shared/http'
import { GetCartItemsBodySchema } from '@/modules/catalog/contracts'

export const dynamic = 'force-dynamic'

export const POST = withErrorHandling(async (req) => {
  const { variantIds } = await parseBody(req, GetCartItemsBodySchema)
  const items = await container.catalog.getCartItems(variantIds)

  return jsonOk({ items })
})
