import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/shared/infra/supabase/types'
import { createClient } from '@/shared/infra/supabase/client'
import { supabaseAdmin } from '@/shared/infra/supabase/admin'
import type { ReviewRepository } from '../application/ports'
import type { ProductReview, ProductRatingSummary, SubmitReviewInput } from '../domain/types'

export class SupabaseReviewRepository implements ReviewRepository {
  private _client?: SupabaseClient<Database>

  constructor(client?: SupabaseClient<Database>) {
    this._client = client
  }

  private get client(): SupabaseClient<Database> {
    if (!this._client) {
      this._client = createClient()
    }
    return this._client
  }

  async listApprovedReviews(productId: string, limit = 20): Promise<ProductReview[]> {
    const { data, error } = await this.client
      .from('product_reviews')
      .select('*')
      .eq('product_id', productId)
      .eq('is_approved', true)
      .order('created_at', { ascending: false })
      .limit(limit)

    if (error) {
      console.error('SupabaseReviewRepository.listApprovedReviews error:', error)
      return []
    }

    return (data || []).map((row) => ({
      id: row.id,
      productId: row.product_id,
      orderId: row.order_id,
      buyerName: row.buyer_name,
      rating: row.rating,
      title: row.title,
      comment: row.comment,
      isVerifiedPurchase: row.is_verified_purchase,
      isApproved: row.is_approved,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }))
  }

  async getRatingSummary(productId: string): Promise<ProductRatingSummary | null> {
    const { data, error } = await this.client
      .from('v_product_rating_summary')
      .select('*')
      .eq('product_id', productId)
      .maybeSingle()

    if (error) {
      console.error('SupabaseReviewRepository.getRatingSummary error:', error)
      return null
    }

    if (!data) {
      return {
        productId,
        totalReviews: 0,
        averageRating: 5.0,
        star5: 0,
        star4: 0,
        star3: 0,
        star2: 0,
        star1: 0,
      }
    }

    return {
      productId: data.product_id || productId,
      totalReviews: data.total_reviews ?? 0,
      averageRating: data.average_rating ? Number(data.average_rating) : 5.0,
      star5: data.star_5 ?? 0,
      star4: data.star_4 ?? 0,
      star3: data.star_3 ?? 0,
      star2: data.star_2 ?? 0,
      star1: data.star_1 ?? 0,
    }
  }

  async submitReview(input: SubmitReviewInput): Promise<string> {
    const admin = supabaseAdmin()
    const { data, error } = await admin.rpc('submit_product_review', {
      p_product_id: input.productId,
      p_buyer_name: input.buyerName,
      p_buyer_phone: input.buyerPhone || '',
      p_rating: input.rating,
      p_title: input.title || null,
      p_comment: input.comment || null,
      p_order_id: input.orderId || null,
    })

    if (error) {
      throw new Error(`Gagal mengirim ulasan: ${error.message}`)
    }

    return data as string
  }

  async listAdminReviews(limit = 100): Promise<ProductReview[]> {
    const admin = supabaseAdmin()
    const { data, error } = await admin
      .from('product_reviews')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit)

    if (error) {
      console.error('SupabaseReviewRepository.listAdminReviews error:', error)
      return []
    }

    type ReviewRow = Database['public']['Tables']['product_reviews']['Row']
    return ((data || []) as ReviewRow[]).map((row: ReviewRow) => ({
      id: row.id,
      productId: row.product_id,
      orderId: row.order_id,
      buyerName: row.buyer_name,
      rating: row.rating,
      title: row.title,
      comment: row.comment,
      isVerifiedPurchase: row.is_verified_purchase,
      isApproved: row.is_approved,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }))
  }

  async toggleReviewApproval(reviewId: string, approved: boolean): Promise<boolean> {
    const admin = supabaseAdmin()
    const { error } = await admin
      .from('product_reviews')
      .update({ is_approved: approved })
      .eq('id', reviewId)

    return !error
  }

  async deleteReview(reviewId: string): Promise<boolean> {
    const admin = supabaseAdmin()
    const { error } = await admin
      .from('product_reviews')
      .delete()
      .eq('id', reviewId)

    return !error
  }
}
