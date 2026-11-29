import type { ReviewRepository } from './ports'
import type { ProductReview, ProductRatingSummary, SubmitReviewInput } from '../domain/types'

export const createGetProductReviews = (repo: ReviewRepository) => {
  return async (productId: string, limit = 20): Promise<ProductReview[]> => {
    return repo.listApprovedReviews(productId, limit)
  }
}

export const createGetProductRatingSummary = (repo: ReviewRepository) => {
  return async (productId: string): Promise<ProductRatingSummary | null> => {
    return repo.getRatingSummary(productId)
  }
}

export const createSubmitReview = (repo: ReviewRepository) => {
  return async (input: SubmitReviewInput): Promise<string> => {
    return repo.submitReview(input)
  }
}
