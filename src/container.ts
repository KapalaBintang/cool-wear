import { publicEnv, serverEnv } from '@/shared/config/env'
import { MemoryCache } from '@/shared/infra/cache/memory-cache'
import { supabaseAdmin } from '@/shared/infra/supabase/admin'
import { SupabaseCatalogRepository } from '@/modules/catalog/infrastructure/supabase-catalog-repository'
import {
  listProducts as listProductsUseCase,
  getProductBySlug as getProductBySlugUseCase,
  listCategories as listCategoriesUseCase,
  getCartItems as getCartItemsUseCase,
  getVariantWeights as getVariantWeightsUseCase,
  type ProductFilterCriteria,
} from '@/modules/catalog'
import {
  RajaOngkirClient,
  MockShippingRateProvider,
  searchDestinations as searchDestinationsUseCase,
  quoteShipping as quoteShippingUseCase,
  verifyShippingOption as verifyShippingOptionUseCase,
  Weight,
  type CartWeightReader,
  type ShippingRateProvider,
  type DestinationSearch,
} from '@/modules/shipping'
import {
  KomercePaymentGateway,
  SupabasePaymentRepository,
  SupabaseWebhookEventRepository,
  createListPaymentMethods,
  createCreatePaymentForOrder,
  createApplyPaymentStatus,
  createHandleWebhook,
  createReconcilePendingPayments,
  createSyncPaymentsForOrder,
  createRefreshPaymentsForOrder,
  type ApplyPaymentStatusOpts,
  type ReconcileParams,
} from '@/modules/payments'
import {
  SupabaseOrderRepository,
  SupabaseOrderSettlement,
  createCreateCheckout,
  createRegenerateOrderPayment,
  createGetOrderForBuyer,
  createSyncOrderPayments,
  createExpireStaleOrders,
  type SyncOrderPaymentsInput,
  type ExpireStaleOrdersParams,
} from '@/modules/checkout'
import {
  SupabaseVoucherRepository,
  createPreviewVoucher,
  createGetAvailableVouchers,
  type PreviewVoucherInput,
  type GetAvailableVouchersInput,
} from '@/modules/vouchers'
import {
  SupabaseAdminRepository,
  requireAdmin,
  createGetDashboardStats,
  createListAdminOrders,
  createListCustomers,
  createGetAdminOrderDetail,
  createTransitionOrderStatus,
  createListManualRefunds,
  createMarkPaymentRefunded,
  createListAdminProducts,
  createCreateAdminProduct,
  createUpdateAdminProduct,
  createToggleProductActive,
  createDeleteAdminProduct,
  createUpdateVariantStock,
  createListAdminVouchers,
  createCreateAdminVoucher,
  createUpdateAdminVoucher,
  createToggleVoucherActive,
  createDeleteAdminVoucher,
  createCreateProductImageUploadUrl,
  type ListOrdersQuery,
  type TransitionOrderInput,
  type MarkRefundedInput,
  type AdminProductInput,
  type VariantStockUpdateItem,
  type AdminVoucherInput,
} from '@/modules/admin'
import {
  SupabaseReviewRepository,
  createGetProductReviews,
  createGetProductRatingSummary,
  createSubmitReview,
  type SubmitReviewInput,
} from '@/modules/reviews'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/shared/infra/supabase/types'

// Composition root: single place where adapters wire into use cases.
const catalogRepository = new SupabaseCatalogRepository()

// Shipping adapters
const shippingCache = new MemoryCache()

const isLiveShipping = serverEnv.SHIPPING_MODE === 'live'
const rajaOngkirClient = isLiveShipping
  ? new RajaOngkirClient({
      apiKey: serverEnv.RAJAONGKIR_SHIPPING_KEY,
      originId: serverEnv.RAJAONGKIR_ORIGIN_ID,
    })
  : null
const mockShippingProvider = new MockShippingRateProvider()

const rateProvider: ShippingRateProvider = rajaOngkirClient ?? mockShippingProvider
const destinationSearch: DestinationSearch = rajaOngkirClient ?? mockShippingProvider
const defaultCouriers = ['jne', 'jnt', 'sicepat']

// Cross-module CartWeightReader wired via Catalog public use case
const cartWeightReader: CartWeightReader = {
  async getCartWeight(items) {
    const variantIds = items.map((item) => item.variantId)
    const weightMap = await getVariantWeightsUseCase(catalogRepository, variantIds)

    const packagingGram = serverEnv.PACKAGING_WEIGHT_GRAM || 0
    let totalGram = packagingGram

    for (const item of items) {
      const entry = weightMap.get(item.variantId)
      if (entry) {
        totalGram += entry.weightGram * item.quantity
      }
    }

    // Weight value object enforces minimum 100g floor
    return Weight.fromGrams(totalGram)
  },
}

// Payment adapters & use cases
const paymentCache = new MemoryCache()
const adminClient = supabaseAdmin()
const komerceGateway = new KomercePaymentGateway({
  apiKey: serverEnv.RAJAONGKIR_PAYMENT_KEY,
  paymentEnv: serverEnv.PAYMENT_ENV,
})
const paymentRepository = new SupabasePaymentRepository(adminClient)
const webhookEventRepository = new SupabaseWebhookEventRepository(adminClient)

// Checkout adapters
const orderRepository = new SupabaseOrderRepository(adminClient)
const orderSettlement = new SupabaseOrderSettlement(adminClient)

const listPaymentMethodsUseCase = createListPaymentMethods({
  gateway: komerceGateway,
  cache: paymentCache,
})

const createPaymentForOrderUseCase = createCreatePaymentForOrder({
  gateway: komerceGateway,
  repository: paymentRepository,
  siteUrl: publicEnv.NEXT_PUBLIC_SITE_URL,
  callbackApiKey: serverEnv.PAYMENT_CALLBACK_API_KEY,
})

const applyPaymentStatusUseCase = createApplyPaymentStatus({
  gateway: komerceGateway,
  paymentRepo: paymentRepository,
  orderSettlement,
})

const handleWebhookUseCase = createHandleWebhook({
  callbackApiKey: serverEnv.PAYMENT_CALLBACK_API_KEY,
  webhookRepo: webhookEventRepository,
  applyPaymentStatus: applyPaymentStatusUseCase,
})

const reconcilePendingPaymentsUseCase = createReconcilePendingPayments({
  paymentRepo: paymentRepository,
  applyPaymentStatus: applyPaymentStatusUseCase,
})

const syncPaymentsForOrderUseCase = createSyncPaymentsForOrder({
  paymentRepo: paymentRepository,
  applyPaymentStatus: applyPaymentStatusUseCase,
})

const refreshPaymentsForOrderUseCase = createRefreshPaymentsForOrder({
  paymentRepo: paymentRepository,
  applyPaymentStatus: applyPaymentStatusUseCase,
})

// Checkout use cases
const createCheckoutUseCase = createCreateCheckout({
  orderRepo: orderRepository,
  verifyShippingOption: (input) =>
    verifyShippingOptionUseCase({ rateProvider, cartWeightReader }, input),
  createPaymentForOrder: createPaymentForOrderUseCase,
})

const regenerateOrderPaymentUseCase = createRegenerateOrderPayment({
  orderRepo: orderRepository,
  createPaymentForOrder: createPaymentForOrderUseCase,
})

const getOrderForBuyerUseCase = createGetOrderForBuyer({
  orderRepo: orderRepository,
})

const syncOrderPaymentsUseCase = createSyncOrderPayments({
  orderRepo: orderRepository,
  syncPaymentsForOrder: syncPaymentsForOrderUseCase,
})

const expireStaleOrdersUseCase = createExpireStaleOrders({
  orderRepo: orderRepository,
  refreshPaymentsForOrder: refreshPaymentsForOrderUseCase,
})

// Voucher adapters & use cases
const voucherRepository = new SupabaseVoucherRepository(adminClient)
const voucherSubtotalCalculator = async (items: Array<{ variantId: string; quantity: number }>) => {
  const variantIds = items.map((i) => i.variantId)
  const cartItems = await getCartItemsUseCase(catalogRepository, variantIds)
  const itemMap = new Map(cartItems.map((ci) => [ci.variant.id, ci]))

  let subtotal = 0
  for (const item of items) {
    const found = itemMap.get(item.variantId)
    if (found && found.product.isActive) {
      subtotal += found.product.price * item.quantity
    }
  }
  return subtotal
}

const previewVoucherUseCase = createPreviewVoucher({
  voucherRepo: voucherRepository,
  calculateSubtotal: voucherSubtotalCalculator,
})

const getAvailableVouchersUseCase = createGetAvailableVouchers({
  voucherRepo: voucherRepository,
  calculateSubtotal: voucherSubtotalCalculator,
})

// Review adapters & use cases
const reviewRepository = new SupabaseReviewRepository()
const getProductReviewsUseCase = createGetProductReviews(reviewRepository)
const getProductRatingSummaryUseCase = createGetProductRatingSummary(reviewRepository)
const submitReviewUseCase = createSubmitReview(reviewRepository)

// Admin adapters & use cases
const adminRepo = new SupabaseAdminRepository(adminClient)

const getDashboardStatsUseCase = createGetDashboardStats(adminRepo)
const listAdminOrdersUseCase = createListAdminOrders(adminRepo)
const listCustomersUseCase = createListCustomers(adminRepo)
const getAdminOrderDetailUseCase = createGetAdminOrderDetail(adminRepo)
const transitionOrderStatusUseCase = createTransitionOrderStatus(
  adminRepo,
  adminRepo,
  komerceGateway
)
const listManualRefundsUseCase = createListManualRefunds(adminRepo)
const markPaymentRefundedUseCase = createMarkPaymentRefunded(adminRepo, adminRepo)

// Admin Catalog (Products, Stock, Images) & Voucher use cases
const listAdminProductsUseCase = createListAdminProducts(adminRepo)
const createAdminProductUseCase = createCreateAdminProduct(adminRepo, adminRepo)
const updateAdminProductUseCase = createUpdateAdminProduct(adminRepo, adminRepo)
const toggleProductActiveUseCase = createToggleProductActive(adminRepo, adminRepo)
const deleteAdminProductUseCase = createDeleteAdminProduct(adminRepo, adminRepo)
const updateVariantStockUseCase = createUpdateVariantStock(adminRepo, adminRepo)
const listAdminVouchersUseCase = createListAdminVouchers(adminRepo)
const createAdminVoucherUseCase = createCreateAdminVoucher(adminRepo, adminRepo)
const updateAdminVoucherUseCase = createUpdateAdminVoucher(adminRepo, adminRepo)
const toggleVoucherActiveUseCase = createToggleVoucherActive(adminRepo, adminRepo)
const deleteAdminVoucherUseCase = createDeleteAdminVoucher(adminRepo, adminRepo)
const createProductImageUploadUrlUseCase = createCreateProductImageUploadUrl(adminRepo)

export const container = {
  catalog: {
    listProducts: (criteria?: ProductFilterCriteria) =>
      listProductsUseCase(catalogRepository, criteria),
    getProductBySlug: (slug: string) =>
      getProductBySlugUseCase(catalogRepository, slug),
    listCategories: () =>
      listCategoriesUseCase(catalogRepository),
    getCartItems: (variantIds: string[]) =>
      getCartItemsUseCase(catalogRepository, variantIds),
    getVariantWeights: (variantIds: string[]) =>
      getVariantWeightsUseCase(catalogRepository, variantIds),
  },
  shipping: {
    searchDestinations: (query: string) =>
      searchDestinationsUseCase({ destinationSearch, cache: shippingCache }, query),
    quoteShipping: (input: {
      destinationId: number
      items: Array<{ variantId: string; quantity: number }>
      couriers?: string[]
    }) =>
      quoteShippingUseCase(
        {
          rateProvider,
          cartWeightReader,
          cache: shippingCache,
          originId: serverEnv.RAJAONGKIR_ORIGIN_ID,
          couriers: defaultCouriers,
        },
        input,
      ),
    verifyShippingOption: (input: {
      destinationId: number
      items: Array<{ variantId: string; quantity: number }>
      courier: string
      service: string
    }) =>
      verifyShippingOptionUseCase({ rateProvider, cartWeightReader }, input),
  },
  payments: {
    listMethods: () => listPaymentMethodsUseCase(),
    createPaymentForOrder: createPaymentForOrderUseCase,
    applyPaymentStatus: (paymentRef: string, opts?: ApplyPaymentStatusOpts) =>
      applyPaymentStatusUseCase(paymentRef, opts),
    handleWebhook: (rawBody: string, signatureHeader?: string | null) =>
      handleWebhookUseCase(rawBody, signatureHeader),
    reconcilePendingPayments: (params?: ReconcileParams) =>
      reconcilePendingPaymentsUseCase(params),
  },
  checkout: {
    createCheckout: createCheckoutUseCase,
    regenerateOrderPayment: regenerateOrderPaymentUseCase,
    getOrderForBuyer: getOrderForBuyerUseCase,
    syncOrderPayments: (input: SyncOrderPaymentsInput) =>
      syncOrderPaymentsUseCase(input),
    expireStaleOrders: (params?: ExpireStaleOrdersParams) =>
      expireStaleOrdersUseCase(params),
  },
  vouchers: {
    previewVoucher: (input: PreviewVoucherInput) => previewVoucherUseCase(input),
    getAvailableVouchers: (input: GetAvailableVouchersInput) => getAvailableVouchersUseCase(input),
  },
  admin: {
    verifyAdminRole: (userId: string) => adminRepo.verifyAdminRole(userId),
    requireAdmin: (client: SupabaseClient<Database>) => requireAdmin(client),
    getDashboardStats: async (client: SupabaseClient<Database>) => {
      await requireAdmin(client)
      return getDashboardStatsUseCase()
    },
    listOrders: async (client: SupabaseClient<Database>, query: ListOrdersQuery) => {
      await requireAdmin(client)
      return listAdminOrdersUseCase(query)
    },
    listCustomers: async (client: SupabaseClient<Database>, query?: { search?: string }) => {
      await requireAdmin(client)
      return listCustomersUseCase(query)
    },
    getOrderDetail: async (client: SupabaseClient<Database>, id: string) => {
      await requireAdmin(client)
      return getAdminOrderDetailUseCase(id)
    },
    transitionOrderStatus: async (
      client: SupabaseClient<Database>,
      input: TransitionOrderInput
    ) => {
      const adminUser = await requireAdmin(client)
      return transitionOrderStatusUseCase({
        ...input,
        actorId: adminUser.id,
      })
    },
    listManualRefunds: async (client: SupabaseClient<Database>) => {
      await requireAdmin(client)
      return listManualRefundsUseCase()
    },
    markPaymentRefunded: async (
      client: SupabaseClient<Database>,
      input: MarkRefundedInput
    ) => {
      const adminUser = await requireAdmin(client)
      return markPaymentRefundedUseCase({
        ...input,
        actorId: adminUser.id,
      })
    },

    // Products
    listProducts: async (
      client: SupabaseClient<Database>,
      query?: { search?: string; category?: string }
    ) => {
      await requireAdmin(client)
      return listAdminProductsUseCase(query)
    },
    getProduct: async (client: SupabaseClient<Database>, id: string) => {
      await requireAdmin(client)
      return adminRepo.getProduct(id)
    },
    createProduct: async (
      client: SupabaseClient<Database>,
      input: AdminProductInput
    ) => {
      const adminUser = await requireAdmin(client)
      return createAdminProductUseCase(input, adminUser.id)
    },
    updateProduct: async (
      client: SupabaseClient<Database>,
      input: AdminProductInput & { id: string }
    ) => {
      const adminUser = await requireAdmin(client)
      return updateAdminProductUseCase(input, adminUser.id)
    },
    toggleProductActive: async (
      client: SupabaseClient<Database>,
      id: string,
      isActive: boolean
    ) => {
      const adminUser = await requireAdmin(client)
      return toggleProductActiveUseCase(id, isActive, adminUser.id)
    },
    deleteProduct: async (client: SupabaseClient<Database>, id: string) => {
      const adminUser = await requireAdmin(client)
      return deleteAdminProductUseCase(id, adminUser.id)
    },

    // Stock
    updateVariantStock: async (
      client: SupabaseClient<Database>,
      updates: VariantStockUpdateItem[]
    ) => {
      const adminUser = await requireAdmin(client)
      return updateVariantStockUseCase(updates, adminUser.id)
    },
    listStockRows: async (
      client: SupabaseClient<Database>,
      query?: { search?: string }
    ) => {
      await requireAdmin(client)
      return adminRepo.listStockRows(query)
    },

    // Vouchers
    listVouchers: async (client: SupabaseClient<Database>) => {
      await requireAdmin(client)
      return listAdminVouchersUseCase()
    },
    getVoucher: async (client: SupabaseClient<Database>, id: string) => {
      await requireAdmin(client)
      return adminRepo.getVoucher(id)
    },
    createVoucher: async (
      client: SupabaseClient<Database>,
      input: AdminVoucherInput
    ) => {
      const adminUser = await requireAdmin(client)
      return createAdminVoucherUseCase(input, adminUser.id)
    },
    updateVoucher: async (
      client: SupabaseClient<Database>,
      id: string,
      input: AdminVoucherInput
    ) => {
      const adminUser = await requireAdmin(client)
      return updateAdminVoucherUseCase(id, input, adminUser.id)
    },
    toggleVoucherActive: async (
      client: SupabaseClient<Database>,
      id: string,
      isActive: boolean
    ) => {
      const adminUser = await requireAdmin(client)
      return toggleVoucherActiveUseCase(id, isActive, adminUser.id)
    },
    deleteVoucher: async (client: SupabaseClient<Database>, id: string) => {
      const adminUser = await requireAdmin(client)
      return deleteAdminVoucherUseCase(id, adminUser.id)
    },

    // Images & Storage
    createProductImageUploadUrl: async (
      client: SupabaseClient<Database>,
      filename: string,
      contentType: string,
      fileSize?: number
    ) => {
      await requireAdmin(client)
      return createProductImageUploadUrlUseCase(filename, contentType, fileSize)
    },
  },

  reviews: {
    listByProduct: (productId: string, limit?: number) =>
      getProductReviewsUseCase(productId, limit),
    getRatingSummary: (productId: string) =>
      getProductRatingSummaryUseCase(productId),
    submitReview: (input: SubmitReviewInput) =>
      submitReviewUseCase(input),
  },
}
