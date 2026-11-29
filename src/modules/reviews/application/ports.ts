import type { ProductReview, ProductRatingSummary, SubmitReviewInput } from '../domain/types'

export interface ReviewRepository {
  listApprovedReviews(productId: string, limit?: number): Promise<ProductReview[]>
  getRatingSummary(productId: string): Promise<ProductRatingSummary | null>
  submitReview(input: SubmitReviewInput): Promise<string>
  listAdminReviews(limit?: number): Promise<ProductReview[]>
  toggleReviewApproval(reviewId: string, approved: boolean): Promise<boolean>
  deleteReview(reviewId: string): Promise<boolean>
}
