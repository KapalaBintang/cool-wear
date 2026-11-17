import { ConflictError, NotFoundError, ValidationError } from '@/shared/errors'
import { logger } from '@/shared/lib/logger'
import { isValidIndonesianPhone, normalizePhone } from '@/shared/lib/phone'
import type { CheckoutResult, CreateCheckoutInput } from '../domain/types'
import type { OrderPaymentCreator, OrderRepository, ShippingVerifier } from './ports'

export interface CreateCheckoutDeps {
  orderRepo: OrderRepository
  verifyShippingOption: ShippingVerifier
  createPaymentForOrder: OrderPaymentCreator
}

function mapCreateOrderError(error: unknown): never {
  const message = error instanceof Error ? error.message : String(error)

  if (message.includes('EMPTY_CART')) {
    throw new ValidationError('Cart is empty', 'Keranjang belanja masih kosong.')
  }
  if (message.includes('INVALID_QTY')) {
    throw new ValidationError('Invalid quantity', 'Jumlah pesanan tidak valid.')
  }
  if (message.includes('VARIANT_NOT_FOUND')) {
    throw new ValidationError('Variant not found', 'Varian produk tidak ditemukan.')
  }
  if (message.includes('PRODUCT_INACTIVE')) {
    throw new ConflictError('Product inactive', 'Produk sedang tidak aktif atau tidak tersedia.')
  }
  if (message.includes('OUT_OF_STOCK')) {
    throw new ConflictError('Stock exhausted', 'Stok produk tidak mencukupi untuk jumlah yang diminta.')
  }
  if (message.includes('VOUCHER_INVALID')) {
    throw new ValidationError('Voucher invalid', 'Kode voucher tidak valid atau kuota telah habis.')
  }
  if (message.includes('VOUCHER_MIN_PURCHASE')) {
    throw new ValidationError(
      'Voucher minimum purchase not met',
      'Nominal belanja belum mencapai batas minimum penggunaan voucher.',
    )
  }

  // Rethrow original or generic ConflictError
  if (error instanceof Error) {
    throw error
  }
  throw new ConflictError('Order creation failed', 'Gagal memproses pesanan. Silakan coba lagi.')
}

export function createCreateCheckout({
  orderRepo,
  verifyShippingOption,
  createPaymentForOrder,
}: CreateCheckoutDeps) {
  return async function createCheckout(
    input: CreateCheckoutInput,
    now: Date = new Date(),
  ): Promise<CheckoutResult> {
    if (!input.items || input.items.length === 0) {
      throw new ValidationError('Cart is empty', 'Keranjang belanja masih kosong.')
    }

    if (!input.buyer.email || !input.buyer.email.includes('@')) {
      throw new ValidationError('Valid email is required', 'Alamat email wajib diisi.')
    }

    const normalizedPhone = normalizePhone(input.buyer.phone)
    if (!isValidIndonesianPhone(normalizedPhone)) {
      throw new ValidationError(
        'Invalid Indonesian phone number',
        'Nomor telepon tidak valid. Masukkan nomor HP Indonesia yang aktif (08...).',
      )
    }

    // Step 1: Verify shipping cost and service server-side
    const verifiedShipping = await verifyShippingOption({
      destinationId: input.buyer.destinationId,
      items: input.items,
      courier: input.shipping.courier,
      service: input.shipping.service,
    })

    // Step 2: Atomic DB order creation & stock reservation
    let orderId: string
    try {
      orderId = await orderRepo.createOrderWithStockReservation({
        buyer: {
          name: input.buyer.name.trim(),
          phone: normalizedPhone,
          email: input.buyer.email.trim(),
          address_line: input.buyer.addressLine.trim(),
          province_name: input.buyer.provinceName ?? null,
          city_name: input.buyer.cityName ?? null,
          district_name: input.buyer.districtName ?? null,
          subdistrict_name: input.buyer.subdistrictName ?? null,
          destination_id: String(input.buyer.destinationId),
          destination_label: input.buyer.destinationLabel ?? null,
          postal_code: input.buyer.postalCode ?? null,
          note: input.buyer.note ?? null,
        },
        items: input.items.map((it) => ({
          variant_id: it.variantId,
          qty: it.quantity,
        })),
        voucherCode: input.voucherCode ? input.voucherCode.trim() : null,
        shipping: {
          courier: verifiedShipping.courier,
          service: verifiedShipping.service,
          cost: verifiedShipping.cost,
          etd: verifiedShipping.etd,
        },
        idempotencyKey: input.idempotencyKey ?? null,
      })
    } catch (err: unknown) {
      mapCreateOrderError(err)
    }

    // Step 3: Fetch created/retrieved order
    const order = await orderRepo.findById(orderId)
    if (!order) {
      throw new NotFoundError(
        `Order ${orderId} not found after creation`,
        'Pesanan tidak ditemukan setelah diproses.',
      )
    }

    // Step 4: Create payment for order
    try {
      const payment = await createPaymentForOrder(
        {
          orderId: order.id,
          orderNumber: order.orderNumber,
          total: order.total,
          expiresAt: order.expiresAt,
          buyer: {
            name: order.buyerName,
            phone: order.buyerPhone,
            email: order.buyerEmail || input.buyer.email,
          },
        },
        input.paymentChoice,
        now,
      )

      return {
        orderId: order.id,
        orderNumber: order.orderNumber,
        total: order.total,
        status: order.status,
        expiresAt: order.expiresAt,
        payment,
      }
    } catch (paymentError) {
      // Step 5: Compensation Rollback
      logger.error('Payment creation failed during checkout, cancelling order to release reserved stock', {
        orderId,
        orderNumber: order.orderNumber,
        error: String(paymentError),
      })

      try {
        await orderRepo.expireOrder(orderId, 'cancelled')
      } catch (expireError) {
        logger.error('CRITICAL: Failed to cancel order during checkout rollback', {
          orderId,
          orderNumber: order.orderNumber,
          error: String(expireError),
        })
        throw new ConflictError(
          `Checkout rollback failed: ${String(expireError)}`,
          'Terjadi kendala sistem saat membatalkan reservasi pesanan. Silakan hubungi admin.',
          expireError,
        )
      }

      throw paymentError
    }
  }
}
