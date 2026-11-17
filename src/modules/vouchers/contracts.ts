export type {
  VoucherDiscountType,
  VoucherRecord,
  VoucherPreviewResult,
} from './domain/types'

export {
  calculateVoucherDiscount,
  type CalculateVoucherResult,
  type VoucherDiscountError,
} from './domain/voucher-rules'

export type {
  VoucherRepository,
  CartSubtotalCalculator,
} from './application/ports'

export type {
  PreviewVoucherInput,
} from './application/preview-voucher'

export type PreviewVoucherFn = (
  input: import('./application/preview-voucher').PreviewVoucherInput,
) => Promise<import('./domain/types').VoucherPreviewResult>
