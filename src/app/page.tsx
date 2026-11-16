import { container } from '@/container'
import { Storefront } from '@/components/storefront'

export const dynamic = 'force-dynamic'

export default async function Page() {
  const [productsResult, categories] = await Promise.all([
    container.catalog.listProducts({ limit: 12 }),
    container.catalog.listCategories(),
  ])

  return (
    <Storefront
      initialProducts={productsResult.items}
      initialCategories={categories}
    />
  )
}
