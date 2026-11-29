export interface ProductReview {
  id: string
  productId: string
  orderId: string | null
  buyerName: string
  rating: number
  title: string | null
  comment: string | null
  isVerifiedPurchase: boolean
  isApproved: boolean
  createdAt: string
  updatedAt: string
}

export interface ProductRatingSummary {
  productId: string
  totalReviews: number
  averageRating: number
  star5: number
  star4: number
  star3: number
  star2: number
  star1: number
}

export interface SubmitReviewInput {
  productId: string
  buyerName: string
  buyerPhone?: string
  rating: number
  title?: string | null
  comment?: string | null
  orderId?: string | null
}
