import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database, Json } from '@/shared/infra/supabase/types'
import { ConflictError, NotFoundError, ValidationError, UpstreamError } from '@/shared/errors'
import type {
  AdminOrderDetail,
  AdminOrderSummary,
  AdminProductInput,
  AdminProductItem,
  AdminVariantStockRow,
  AdminVoucherInput,
  AdminVoucherItem,
  CustomerSummary,
  DashboardStats,
  ListOrdersQuery,
  ManualRefundItem,
  OrderStatus,
  PaymentStatus,
  SignedUploadUrlResult,
  TransitionOrderInput,
  VariantStockUpdateItem,
} from '../domain/types'
import { mapOrderStatusLabel } from '../domain/types'
import type { AdminRepository, AuditLogger } from '../application/ports'
import { zeroFillSalesDaily } from '../application/get-dashboard-stats'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export class SupabaseAdminRepository implements AdminRepository, AuditLogger {
  constructor(private readonly supabase: SupabaseClient<Database>) {}

  async verifyAdminRole(userId: string): Promise<boolean> {
    const { data: profile } = await this.supabase
      .from('profiles')
      .select('role')
      .eq('id', userId)
      .maybeSingle()

    return profile?.role === 'admin'
  }

  async getDashboardMetrics(): Promise<DashboardStats> {
    // 1. Fetch 30-day sales from v_sales_daily
    const { data: salesData, error: salesError } = await this.supabase
      .from('v_sales_daily')
      .select('day, orders, revenue')
      .order('day', { ascending: false })
      .limit(30)

    if (salesError) {
      throw new Error(`Failed to load sales stats: ${salesError.message}`)
    }

    const rawPoints = (salesData ?? []).map((row) => ({
      day: row.day ?? '',
      orders: Number(row.orders ?? 0),
      revenue: Number(row.revenue ?? 0),
    }))

    const salesDaily = zeroFillSalesDaily(rawPoints, new Date())

    // 2. Net store revenue = sum of subtotal - discount across completed/paid orders
    const netRevenue = rawPoints.reduce((sum, p) => sum + p.revenue, 0)

    // 3. Count orders needing processing (status = 'paid')
    const { count: needsProcessingCount, error: countErr } = await this.supabase
      .from('orders')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'paid')

    if (countErr) {
      throw new Error(`Failed to count pending processing orders: ${countErr.message}`)
    }

    // 4. Count total orders
    const { count: totalOrdersCount } = await this.supabase
      .from('orders')
      .select('*', { count: 'exact', head: true })

    // 5. Count low stock variants (stock <= 3)
    const { count: lowStockCount } = await this.supabase
      .from('product_variants')
      .select('*', { count: 'exact', head: true })
      .lte('stock', 3)

    // 6. Recent 5 orders
    const { orders: recentOrders } = await this.listOrders({ limit: 5 })

    // 7. Top products (by best sellers or order item count)
    const { data: topProds } = await this.supabase
      .from('products')
      .select('id, name, price, category_id, is_best_seller, categories(name), product_images(url)')
      .eq('is_active', true)
      .limit(4)

    const topProducts = (topProds ?? []).map((p) => {
      const cat = p.categories as unknown as { name: string } | null
      const images = p.product_images as unknown as Array<{ url: string }> | null
      return {
        id: p.id,
        name: p.name,
        category: cat?.name ?? 'Kategori',
        price: p.price,
        soldCount: 0,
        image: images?.[0]?.url,
      }
    })

    return {
      netRevenue,
      totalOrders: totalOrdersCount ?? 0,
      needsProcessingCount: needsProcessingCount ?? 0,
      lowStockCount: lowStockCount ?? 0,
      salesDaily,
      topProducts,
      recentOrders,
    }
  }

  async listOrders(query: ListOrdersQuery): Promise<{ orders: AdminOrderSummary[]; total: number }> {
    let q = this.supabase
      .from('orders')
      .select('id, order_number, buyer_name, buyer_phone, total, status, tracking_number, created_at, courier, courier_service, shipping_cost, city_name, province_name, order_items(id), payments(status)', { count: 'exact' })
      .order('created_at', { ascending: false })

    if (query.status && query.status !== 'Semua') {
      // Handle both Indonesian label and DB enum
      const statusMap: Record<string, OrderStatus> = {
        'Perlu diproses': 'paid',
        'Diproses': 'processing',
        'Dikirim': 'shipped',
        'Selesai': 'completed',
        'Dibatalkan': 'cancelled',
        'Menunggu pembayaran': 'pending_payment',
        'Kedaluwarsa': 'expired',
      }
      const dbStatus = statusMap[query.status] ?? (query.status as OrderStatus)
      q = q.eq('status', dbStatus)
    }

    if (query.search && query.search.trim()) {
      const s = `%${query.search.trim()}%`
      q = q.or(`order_number.ilike.${s},buyer_name.ilike.${s},buyer_phone.ilike.${s}`)
    }

    if (query.limit) {
      const offset = query.offset ?? 0
      q = q.range(offset, offset + query.limit - 1)
    }

    const { data, count, error } = await q

    if (error) {
      throw new Error(`Failed to list orders: ${error.message}`)
    }

    const orders: AdminOrderSummary[] = (data ?? []).map((row) => {
      const payments = row.payments as unknown as Array<{ status: PaymentStatus }> | null
      const latestPayment = payments?.[0]
      const paymentStatus =
        latestPayment?.status === 'paid'
          ? 'Lunas'
          : latestPayment?.status === 'pending'
            ? 'Menunggu pembayaran'
            : 'Gagal'

      const items = row.order_items as unknown as Array<{ id: string }> | null
      const orderStatus = row.status as OrderStatus

      return {
        id: row.id,
        orderNumber: row.order_number,
        buyerName: row.buyer_name,
        buyerPhone: row.buyer_phone,
        total: row.total,
        status: orderStatus,
        statusLabel: mapOrderStatusLabel(orderStatus),
        paymentStatus,
        trackingNumber: row.tracking_number,
        createdAt: row.created_at,
        itemCount: items?.length ?? 0,
        courier: row.courier,
        courierService: row.courier_service,
        shippingCost: row.shipping_cost,
        cityName: row.city_name,
        provinceName: row.province_name,
      }
    })

    return { orders, total: count ?? orders.length }
  }

  async listCustomers(query?: { search?: string }): Promise<CustomerSummary[]> {
    let q = this.supabase
      .from('v_customers_summary')
      .select('*')
      .order('total_spend', { ascending: false })

    if (query?.search && query.search.trim()) {
      const s = `%${query.search.trim()}%`
      q = q.or(`buyer_name.ilike.${s},buyer_phone.ilike.${s},buyer_email.ilike.${s}`)
    }

    const { data, error } = await q
    if (error) {
      console.error('SupabaseAdminRepository.listCustomers error:', error)
      return []
    }

    return (data ?? []).map((row) => ({
      buyerPhone: row.buyer_phone ?? '',
      buyerName: row.buyer_name ?? 'Pelanggan',
      buyerEmail: row.buyer_email,
      lastAddress: row.last_address,
      cityName: row.city_name,
      provinceName: row.province_name,
      totalOrders: Number(row.total_orders ?? 0),
      paidOrders: Number(row.paid_orders ?? 0),
      totalSpend: Number(row.total_spend ?? 0),
      firstOrderAt: row.first_order_at ?? '',
      lastOrderAt: row.last_order_at ?? '',
    }))
  }

  async getOrderDetail(id: string): Promise<AdminOrderDetail | null> {
    const { data: order, error } = await this.supabase
      .from('orders')
      .select('*')
      .eq('id', id)
      .maybeSingle()

    if (error || !order) return null

    // Get order items
    const { data: items } = await this.supabase
      .from('order_items')
      .select('*')
      .eq('order_id', id)

    // Get payments
    const { data: payments } = await this.supabase
      .from('payments')
      .select('*')
      .eq('order_id', id)
      .order('created_at', { ascending: false })
      .limit(1)

    const latestPayment = payments?.[0]
    const orderStatus = order.status as OrderStatus

    return {
      id: order.id,
      orderNumber: order.order_number,
      status: orderStatus,
      statusLabel: mapOrderStatusLabel(orderStatus),
      createdAt: order.created_at,
      paidAt: order.paid_at,
      subtotal: order.subtotal,
      discount: order.discount,
      total: order.total,
      buyer: {
        name: order.buyer_name,
        phone: order.buyer_phone,
        email: order.buyer_email,
        addressLine: order.address_line,
        provinceName: order.province_name,
        cityName: order.city_name,
        districtName: order.district_name,
        subdistrictName: order.subdistrict_name,
        postalCode: order.postal_code,
        destinationLabel: order.destination_label,
        note: order.note,
      },
      shipping: {
        courier: order.courier,
        service: order.courier_service,
        etd: order.shipping_etd,
        cost: order.shipping_cost,
        trackingNumber: order.tracking_number,
      },
      payment: latestPayment
        ? {
            id: latestPayment.id,
            method: latestPayment.method,
            provider: latestPayment.provider,
            status: latestPayment.status as PaymentStatus,
            isPaid: latestPayment.status === 'paid',
            amount: latestPayment.amount,
            vaNumber: latestPayment.va_number,
            qrString: latestPayment.qr_string,
            paymentUrl: latestPayment.payment_url,
            providerRef: latestPayment.provider_ref,
            needsManualRefund: latestPayment.needs_manual_refund,
          }
        : null,
      items: (items ?? []).map((item) => ({
        id: item.id,
        variantId: item.variant_id,
        productName: item.product_name,
        size: item.size,
        color: item.color,
        unitPrice: item.unit_price,
        qty: item.qty,
        weightGram: item.weight_gram,
      })),
    }
  }

  async transitionOrderStatus(input: TransitionOrderInput): Promise<AdminOrderDetail> {
    const { data: updated, error } = await this.supabase.rpc('admin_transition_order', {
      p_order_id: input.orderId,
      p_expected_status: input.expectedStatus,
      p_new_status: input.newStatus,
      p_tracking_number: input.trackingNumber ?? null,
    })

    if (error) {
      const msg = error.message || ''
      if (msg.includes('ORDER_STATUS_CONFLICT')) {
        throw new ConflictError(
          'Order status was modified concurrently',
          'Status pesanan telah berubah di server. Silakan muat ulang halaman.'
        )
      }
      if (msg.includes('ORDER_PAID_CANNOT_CANCEL')) {
        throw new ConflictError(
          'Paid order cannot be cancelled directly',
          'Pesanan yang sudah dibayar tidak dapat dibatalkan langsung. Silakan proses pengembalian dana terlebih dahulu.'
        )
      }
      if (msg.includes('TRACKING_NUMBER_REQUIRED')) {
        throw new ValidationError(
          'Tracking number is required',
          'Nomor resi pengiriman wajib diisi.'
        )
      }
      if (msg.includes('ORDER_NOT_FOUND')) {
        throw new NotFoundError(
          'Order not found',
          'Pesanan tidak ditemukan.'
        )
      }
      throw new Error(`Database error transitioning order status: ${error.message}`)
    }

    const detail = await this.getOrderDetail(input.orderId)
    if (!detail) {
      throw new NotFoundError('Order not found after transition', 'Pesanan tidak ditemukan.')
    }
    return detail
  }

  async listManualRefunds(): Promise<ManualRefundItem[]> {
    const { data, error } = await this.supabase
      .from('payments')
      .select('id, order_id, method, amount, status, provider_ref, needs_manual_refund, refunded_at, refund_note, created_at, orders(id, order_number, buyer_name, buyer_phone, status)')
      .eq('needs_manual_refund', true)
      .is('refunded_at', null)
      .order('created_at', { ascending: false })

    if (error) {
      throw new Error(`Failed to list manual refunds: ${error.message}`)
    }

    return (data ?? []).map((row) => {
      const order = row.orders as unknown as {
        id: string
        order_number: string
        buyer_name: string
        buyer_phone: string
        status: OrderStatus
      } | null

      return {
        id: row.id,
        orderId: row.order_id,
        orderNumber: order?.order_number ?? 'UNKNOWN',
        buyerName: order?.buyer_name ?? 'Pelanggan',
        buyerPhone: order?.buyer_phone ?? '-',
        amount: row.amount,
        method: row.method,
        providerRef: row.provider_ref,
        orderStatus: order?.status ?? 'cancelled',
        paymentStatus: row.status as PaymentStatus,
        createdAt: row.created_at,
        needsManualRefund: row.needs_manual_refund,
        refundedAt: row.refunded_at,
        refundNote: row.refund_note,
      }
    })
  }

  async markPaymentRefunded(input: {
    paymentId: string
    note: string
    actorId: string
  }): Promise<void> {
    const { data, error } = await this.supabase
      .from('payments')
      .update({
        refunded_at: new Date().toISOString(),
        refund_note: input.note,
        refunded_by: input.actorId,
      })
      .eq('id', input.paymentId)
      .eq('needs_manual_refund', true)
      .is('refunded_at', null)
      .select('id')

    if (error) {
      throw new Error(`Failed to update refund record: ${error.message}`)
    }

    if (!data || data.length === 0) {
      throw new ConflictError(
        'Payment refund already processed or not eligible',
        'Pengembalian dana telah diproses sebelumnya atau data tidak valid.'
      )
    }
  }

  // -------------------------------------------------------------------------
  // Products & Stock Methods
  // -------------------------------------------------------------------------

  private async resolveCategoryId(categoryNameOrId?: string | number | null): Promise<number | null> {
    if (typeof categoryNameOrId === 'number') return categoryNameOrId
    if (!categoryNameOrId || typeof categoryNameOrId !== 'string') return null

    const { data: category } = await this.supabase
      .from('categories')
      .select('id')
      .ilike('name', categoryNameOrId.trim())
      .maybeSingle()

    return category?.id ?? null
  }

  async countActiveProducts(): Promise<number> {
    const { count, error } = await this.supabase
      .from('products')
      .select('*', { count: 'exact', head: true })
      .eq('is_active', true)

    if (error) {
      throw new Error(`Failed to count active products: ${error.message}`)
    }

    return count ?? 0
  }

  async listProducts(query?: { search?: string; category?: string }): Promise<AdminProductItem[]> {
    let q = this.supabase
      .from('products')
      .select(
        `
        id,
        name,
        slug,
        category_id,
        description,
        material,
        price,
        compare_price,
        weight_gram,
        is_active,
        is_new,
        is_best_seller,
        created_at,
        categories ( id, name ),
        product_images ( id, url, sort_order ),
        product_variants ( id, size, color, stock, sku )
      `
      )
      .order('created_at', { ascending: false })

    if (query?.search?.trim()) {
      q = q.ilike('name', `%${query.search.trim()}%`)
    }

    const { data, error } = await q

    if (error) {
      throw new Error(`Failed to list products: ${error.message}`)
    }

    const items = (data ?? []).map((row) => {
      const cat = row.categories as unknown as { id: number; name: string } | null
      const rawImages = (row.product_images as unknown as Array<{ id: string; url: string; sort_order: number }>) ?? []
      const rawVariants = (row.product_variants as unknown as Array<{ id: string; size: string; color: string; stock: number; sku: string | null }>) ?? []

      const sortedImages = rawImages
        .sort((a, b) => a.sort_order - b.sort_order)
        .map((img) => img.url)

      const variants = rawVariants.map((v) => ({
        id: v.id,
        size: v.size,
        color: v.color,
        stock: v.stock,
        sku: v.sku,
      }))

      const totalStock = variants.reduce((sum, v) => sum + v.stock, 0)

      return {
        id: row.id,
        name: row.name,
        slug: row.slug,
        categoryId: row.category_id,
        categoryName: cat?.name ?? 'Jersey',
        description: row.description,
        material: row.material,
        price: row.price,
        comparePrice: row.compare_price,
        weightGram: row.weight_gram,
        isActive: row.is_active,
        isNew: row.is_new,
        isBestSeller: row.is_best_seller,
        images: sortedImages,
        variants,
        totalStock,
        createdAt: row.created_at,
      }
    })

    if (query?.category?.trim() && query.category !== 'Semua kategori') {
      return items.filter((p) => p.categoryName.toLowerCase() === query.category!.toLowerCase())
    }

    return items
  }

  async getProduct(id: string): Promise<AdminProductItem | null> {
    if (!UUID_REGEX.test(id)) {
      return null
    }

    const { data: row, error } = await this.supabase
      .from('products')
      .select(
        `
        id,
        name,
        slug,
        category_id,
        description,
        material,
        price,
        compare_price,
        weight_gram,
        is_active,
        is_new,
        is_best_seller,
        created_at,
        categories ( id, name ),
        product_images ( id, url, sort_order ),
        product_variants ( id, size, color, stock, sku )
      `
      )
      .eq('id', id)
      .maybeSingle()

    if (error) {
      throw new Error(`Failed to get product: ${error.message}`)
    }

    if (!row) return null

    const cat = row.categories as unknown as { id: number; name: string } | null
    const rawImages = (row.product_images as unknown as Array<{ id: string; url: string; sort_order: number }>) ?? []
    const rawVariants = (row.product_variants as unknown as Array<{ id: string; size: string; color: string; stock: number; sku: string | null }>) ?? []

    const sortedImages = rawImages
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((img) => img.url)

    const variants = rawVariants.map((v) => ({
      id: v.id,
      size: v.size,
      color: v.color,
      stock: v.stock,
      sku: v.sku,
    }))

    const totalStock = variants.reduce((sum, v) => sum + v.stock, 0)

    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      categoryId: row.category_id,
      categoryName: cat?.name ?? 'Jersey',
      description: row.description,
      material: row.material,
      price: row.price,
      comparePrice: row.compare_price,
      weightGram: row.weight_gram,
      isActive: row.is_active,
      isNew: row.is_new,
      isBestSeller: row.is_best_seller,
      images: sortedImages,
      variants,
      totalStock,
      createdAt: row.created_at,
    }
  }

  async createProduct(input: AdminProductInput): Promise<{ id: string }> {
    const categoryId = await this.resolveCategoryId(input.categoryId ?? input.category)

    const payload = {
      name: input.name,
      slug: input.slug,
      categoryId,
      description: input.description,
      material: input.material,
      price: input.price,
      comparePrice: input.comparePrice,
      weightGram: input.weightGram ?? 250,
      isActive: input.isActive ?? true,
      isNew: input.isNew ?? false,
      isBestSeller: input.isBestSeller ?? false,
      images: (input.images ?? []).map((url, sortOrder) => ({ url, sortOrder })),
      variants: (input.variants ?? []).map((v) => ({
        size: v.size,
        color: v.color,
        stock: v.stock,
        sku: v.sku ?? null,
      })),
    }

    const { data, error } = await this.supabase.rpc('admin_create_product', {
      p_product: payload as unknown as Json,
    })

    if (error) {
      if (error.code === 'P0001') {
        throw new ConflictError(error.message, error.message)
      }
      throw new Error(`Failed to create product: ${error.message}`)
    }

    return { id: data }
  }

  async updateProduct(input: AdminProductInput & { id: string }): Promise<{ id: string }> {
    if (!UUID_REGEX.test(input.id)) {
      throw new NotFoundError('Produk tidak ditemukan.')
    }

    const categoryId = await this.resolveCategoryId(input.categoryId ?? input.category)

    const payload = {
      id: input.id,
      name: input.name,
      slug: input.slug,
      categoryId,
      description: input.description,
      material: input.material,
      price: input.price,
      comparePrice: input.comparePrice,
      weightGram: input.weightGram,
      isActive: input.isActive,
      isNew: input.isNew,
      isBestSeller: input.isBestSeller,
      images: (input.images ?? []).map((url, sortOrder) => ({ url, sortOrder })),
      variants: (input.variants ?? []).map((v) => ({
        id: v.id,
        size: v.size,
        color: v.color,
        stock: v.stock,
        sku: v.sku ?? null,
      })),
    }

    const { data, error } = await this.supabase.rpc('admin_update_product', {
      p_product: payload as unknown as Json,
    })

    if (error) {
      if (error.code === 'P0001') {
        throw new ConflictError(error.message, error.message)
      }
      if (error.code === 'P0003') {
        throw new NotFoundError(error.message)
      }
      if (error.code === 'P0004') {
        throw new ValidationError(error.message)
      }
      if (error.code === '23505') {
        throw new ConflictError(
          'Product conflict: ' + error.message,
          'Data produk atau varian konflik / sudah ada (misalnya slug atau varian ukuran & warna yang sama).'
        )
      }
      throw new Error(`Failed to update product: ${error.message}`)
    }

    return { id: data }
  }

  async toggleProductActive(id: string, isActive: boolean): Promise<{ id: string; isActive: boolean }> {
    if (!UUID_REGEX.test(id)) {
      throw new NotFoundError('Produk tidak ditemukan.')
    }

    const { data, error } = await this.supabase.rpc('admin_update_product', {
      p_product: { id, isActive } as unknown as Json,
    })

    if (error) {
      if (error.code === 'P0001') {
        throw new ConflictError(error.message, error.message)
      }
      if (error.code === 'P0003') {
        throw new NotFoundError(error.message)
      }
      throw new Error(`Failed to toggle product status: ${error.message}`)
    }

    return { id: data, isActive }
  }

  async deleteProduct(id: string): Promise<{ id: string; action: 'archived' | 'deleted' }> {
    if (!UUID_REGEX.test(id)) {
      throw new NotFoundError('Produk tidak ditemukan.')
    }

    const { data, error } = await this.supabase.rpc('admin_delete_product', {
      p_product_id: id,
    })

    if (error) {
      throw new Error(`Failed to delete product: ${error.message}`)
    }

    const res = data as unknown as { action: 'archived' | 'deleted'; id: string }
    return { id: res.id, action: res.action }
  }

  async updateVariantStock(updates: VariantStockUpdateItem[]): Promise<void> {
    const { error } = await this.supabase.rpc('admin_update_variant_stock', {
      p_updates: updates as unknown as Json,
    })

    if (error) {
      if (error.code === 'P0002') {
        throw new ConflictError(
          'Stok telah diperbarui oleh sesi lain. Silakan muat ulang halaman.',
          error.message
        )
      }
      throw new Error(`Failed to update variant stock: ${error.message}`)
    }
  }

  async listStockRows(query?: { search?: string }): Promise<AdminVariantStockRow[]> {
    const { data, error } = await this.supabase
      .from('product_variants')
      .select(
        `
        id,
        size,
        color,
        stock,
        sku,
        product_id,
        products ( id, name, product_images ( url, sort_order ) )
      `
      )
      .order('product_id', { ascending: true })

    if (error) {
      throw new Error(`Failed to list stock rows: ${error.message}`)
    }

    const rows: AdminVariantStockRow[] = (data ?? []).map((v) => {
      const prod = v.products as unknown as {
        id: string
        name: string
        product_images: Array<{ url: string; sort_order: number }> | null
      } | null

      const images = (prod?.product_images ?? []).sort((a, b) => a.sort_order - b.sort_order)

      return {
        variantId: v.id,
        productId: prod?.id ?? v.product_id,
        productName: prod?.name ?? 'Produk',
        productImage: images[0]?.url ?? '/placeholder.png',
        size: v.size,
        color: v.color,
        sku: v.sku,
        stock: v.stock,
      }
    })

    if (query?.search?.trim()) {
      const s = query.search.trim().toLowerCase()
      return rows.filter(
        (r) =>
          r.productName.toLowerCase().includes(s) ||
          r.size.toLowerCase().includes(s) ||
          r.color.toLowerCase().includes(s) ||
          (r.sku && r.sku.toLowerCase().includes(s))
      )
    }

    return rows
  }

  // -------------------------------------------------------------------------
  // Vouchers Methods
  // -------------------------------------------------------------------------

  async listVouchers(): Promise<AdminVoucherItem[]> {
    const { data, error } = await this.supabase
      .from('vouchers')
      .select('*')
      .order('is_active', { ascending: false })
      .order('code', { ascending: true })

    if (error) {
      throw new Error(`Failed to list vouchers: ${error.message}`)
    }

    return (data ?? []).map((row) => ({
      id: row.id,
      code: row.code,
      type: row.type,
      typeLabel: row.type === 'percent' ? 'Persen' : 'Nominal',
      value: row.value,
      minPurchase: row.min_purchase,
      maxDiscount: row.max_discount,
      quota: row.quota,
      usedCount: row.used_count,
      startsAt: row.starts_at,
      endsAt: row.ends_at,
      isActive: row.is_active,
    }))
  }

  async getVoucher(id: string): Promise<AdminVoucherItem | null> {
    const { data: row, error } = await this.supabase
      .from('vouchers')
      .select('*')
      .eq('id', id)
      .maybeSingle()

    if (error) {
      throw new Error(`Failed to get voucher: ${error.message}`)
    }

    if (!row) return null

    return {
      id: row.id,
      code: row.code,
      type: row.type,
      typeLabel: row.type === 'percent' ? 'Persen' : 'Nominal',
      value: row.value,
      minPurchase: row.min_purchase,
      maxDiscount: row.max_discount,
      quota: row.quota,
      usedCount: row.used_count,
      startsAt: row.starts_at,
      endsAt: row.ends_at,
      isActive: row.is_active,
    }
  }

  async createVoucher(input: AdminVoucherInput): Promise<{ id: string }> {
    const { data, error } = await this.supabase
      .from('vouchers')
      .insert({
        code: input.code.trim().toUpperCase(),
        type: input.type,
        value: input.value,
        min_purchase: input.minPurchase,
        max_discount: input.type === 'percent' ? input.maxDiscount ?? null : null,
        quota: input.quota ?? null,
        starts_at: input.startsAt ? new Date(input.startsAt).toISOString() : null,
        ends_at: input.endsAt ? new Date(input.endsAt).toISOString() : null,
        is_active: input.isActive ?? true,
      })
      .select('id')
      .single()

    if (error) {
      if (error.code === '23505') {
        throw new ConflictError('Kode voucher sudah digunakan. Gunakan kode lain.')
      }
      throw new Error(`Failed to create voucher: ${error.message}`)
    }

    return { id: data.id }
  }

  async updateVoucher(id: string, input: Partial<AdminVoucherInput>): Promise<{ id: string }> {
    const updatePayload: Database['public']['Tables']['vouchers']['Update'] = {}

    if (input.code != null) updatePayload.code = input.code.trim().toUpperCase()
    if (input.type != null) updatePayload.type = input.type
    if (input.value != null) updatePayload.value = input.value
    if (input.minPurchase != null) updatePayload.min_purchase = input.minPurchase
    if (input.maxDiscount !== undefined) {
      updatePayload.max_discount = input.type === 'percent' ? input.maxDiscount : null
    }
    if (input.quota !== undefined) updatePayload.quota = input.quota
    if (input.startsAt !== undefined) {
      updatePayload.starts_at = input.startsAt ? new Date(input.startsAt).toISOString() : null
    }
    if (input.endsAt !== undefined) {
      updatePayload.ends_at = input.endsAt ? new Date(input.endsAt).toISOString() : null
    }
    if (input.isActive !== undefined) updatePayload.is_active = input.isActive

    const { error } = await this.supabase.from('vouchers').update(updatePayload).eq('id', id)

    if (error) {
      if (error.code === '23505') {
        throw new ConflictError('Kode voucher sudah digunakan. Gunakan kode lain.')
      }
      throw new Error(`Failed to update voucher: ${error.message}`)
    }

    return { id }
  }

  async toggleVoucherActive(id: string, isActive: boolean): Promise<{ id: string; isActive: boolean }> {
    const { error } = await this.supabase.from('vouchers').update({ is_active: isActive }).eq('id', id)

    if (error) {
      throw new Error(`Failed to toggle voucher active status: ${error.message}`)
    }

    return { id, isActive }
  }

  async deleteVoucher(id: string): Promise<{ id: string; action: 'deactivated' | 'deleted' }> {
    const { data, error } = await this.supabase.rpc('admin_delete_voucher', {
      p_voucher_id: id,
    })

    if (error) {
      if (error.code === 'P0003') {
        throw new NotFoundError(error.message)
      }
      throw new Error(`Failed to delete voucher: ${error.message}`)
    }

    const res = data as unknown as { action: 'deactivated' | 'deleted'; id: string }
    return { id: res.id, action: res.action }
  }

  // -------------------------------------------------------------------------
  // Storage Methods
  // -------------------------------------------------------------------------

  async createProductImageUploadUrl(filename: string, contentType: string): Promise<SignedUploadUrlResult> {
    const ext = filename.split('.').pop()?.toLowerCase() || 'webp'
    const path = `${crypto.randomUUID()}.${ext}`

    const { data, error } = await this.supabase.storage
      .from('product-images')
      .createSignedUploadUrl(path)

    if (error) {
      // Supabase storage NOT_FOUND = bucket doesn't exist or path is wrong
      if (error.message?.toLowerCase().includes('not found') || error.message?.toLowerCase().includes('bucket')) {
        throw new UpstreamError(
          `Storage bucket error: ${error.message}`,
          'Layanan penyimpanan gambar tidak tersedia. Pastikan bucket sudah dikonfigurasi di Supabase.'
        )
      }
      throw new UpstreamError(`Failed to create signed upload URL: ${error.message}`, 'Gagal memproses upload gambar, coba lagi.')
    }

    const {
      data: { publicUrl },
    } = this.supabase.storage.from('product-images').getPublicUrl(path)

    return {
      signedUrl: data.signedUrl,
      token: data.token,
      path: data.path,
      publicUrl,
    }
  }

  async log(event: {
    actorId: string
    action: string
    entity: string
    entityId?: string | null
    detail?: Record<string, unknown>
  }): Promise<void> {
    try {
      await this.supabase.from('audit_logs').insert({
        actor_id: event.actorId,
        action: event.action,
        entity: event.entity,
        entity_id: event.entityId ?? null,
        detail: (event.detail ?? {}) as unknown as Json,
      })
    } catch (err) {
      // Audit log failures must not block the main transaction, but log at error level
      console.error(
        JSON.stringify({
          timestamp: new Date().toISOString(),
          level: 'error',
          message: 'Failed to write audit log',
          event,
          error: String(err),
        })
      )
    }
  }
}
