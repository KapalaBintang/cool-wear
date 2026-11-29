export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type OrderStatus =
  | 'pending_payment'
  | 'paid'
  | 'processing'
  | 'shipped'
  | 'completed'
  | 'cancelled'
  | 'expired'

export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'expired' | 'canceled'
export type DiscountType = 'percent' | 'fixed'

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          full_name: string | null
          role: 'admin'
          created_at: string
        }
        Insert: {
          id: string
          full_name?: string | null
          role?: 'admin'
          created_at?: string
        }
        Update: {
          id?: string
          full_name?: string | null
          role?: 'admin'
          created_at?: string
        }
        Relationships: []
      }
      categories: {
        Row: {
          id: number
          slug: string
          name: string
          sort_order: number
        }
        Insert: {
          id?: number
          slug: string
          name: string
          sort_order?: number
        }
        Update: {
          id?: number
          slug?: string
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      products: {
        Row: {
          id: string
          slug: string
          name: string
          category_id: number | null
          description: string | null
          material: string | null
          price: number
          compare_price: number | null
          weight_gram: number
          is_active: boolean
          is_new: boolean
          is_best_seller: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          slug: string
          name: string
          category_id?: number | null
          description?: string | null
          material?: string | null
          price: number
          compare_price?: number | null
          weight_gram?: number
          is_active?: boolean
          is_new?: boolean
          is_best_seller?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          slug?: string
          name?: string
          category_id?: number | null
          description?: string | null
          material?: string | null
          price?: number
          compare_price?: number | null
          weight_gram?: number
          is_active?: boolean
          is_new?: boolean
          is_best_seller?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      product_images: {
        Row: {
          id: string
          product_id: string
          url: string
          sort_order: number
        }
        Insert: {
          id?: string
          product_id: string
          url: string
          sort_order?: number
        }
        Update: {
          id?: string
          product_id?: string
          url?: string
          sort_order?: number
        }
        Relationships: []
      }
      product_variants: {
        Row: {
          id: string
          product_id: string
          sku: string | null
          size: string
          color: string
          stock: number
        }
        Insert: {
          id?: string
          product_id: string
          sku?: string | null
          size: string
          color?: string
          stock?: number
        }
        Update: {
          id?: string
          product_id?: string
          sku?: string | null
          size?: string
          color?: string
          stock?: number
        }
        Relationships: []
      }
      vouchers: {
        Row: {
          id: string
          code: string
          type: DiscountType
          value: number
          min_purchase: number
          max_discount: number | null
          quota: number | null
          used_count: number
          starts_at: string | null
          ends_at: string | null
          is_active: boolean
        }
        Insert: {
          id?: string
          code: string
          type: DiscountType
          value: number
          min_purchase?: number
          max_discount?: number | null
          quota?: number | null
          used_count?: number
          starts_at?: string | null
          ends_at?: string | null
          is_active?: boolean
        }
        Update: {
          id?: string
          code?: string
          type?: DiscountType
          value?: number
          min_purchase?: number
          max_discount?: number | null
          quota?: number | null
          used_count?: number
          starts_at?: string | null
          ends_at?: string | null
          is_active?: boolean
        }
        Relationships: []
      }
      orders: {
        Row: {
          id: string
          idempotency_key: string | null
          order_number: string
          status: OrderStatus
          buyer_name: string
          buyer_phone: string
          buyer_email: string | null
          address_line: string
          province_name: string | null
          city_name: string | null
          district_name: string | null
          subdistrict_name: string | null
          destination_id: string
          destination_label: string | null
          postal_code: string | null
          note: string | null
          courier: string
          courier_service: string
          shipping_etd: string | null
          shipping_cost: number
          tracking_number: string | null
          voucher_id: string | null
          subtotal: number
          discount: number
          total: number
          expires_at: string
          paid_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          idempotency_key?: string | null
          order_number?: string
          status?: OrderStatus
          buyer_name: string
          buyer_phone: string
          buyer_email?: string | null
          address_line: string
          province_name?: string | null
          city_name?: string | null
          district_name?: string | null
          subdistrict_name?: string | null
          destination_id: string
          destination_label?: string | null
          postal_code?: string | null
          note?: string | null
          courier: string
          courier_service: string
          shipping_etd?: string | null
          shipping_cost: number
          tracking_number?: string | null
          voucher_id?: string | null
          subtotal?: number
          discount?: number
          total?: number
          expires_at?: string
          paid_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          order_number?: string
          status?: OrderStatus
          buyer_name?: string
          buyer_phone?: string
          buyer_email?: string | null
          address_line?: string
          province_name?: string | null
          city_name?: string | null
          district_name?: string | null
          subdistrict_name?: string | null
          destination_id?: string
          destination_label?: string | null
          postal_code?: string | null
          note?: string | null
          courier?: string
          courier_service?: string
          shipping_etd?: string | null
          shipping_cost?: number
          tracking_number?: string | null
          voucher_id?: string | null
          subtotal?: number
          discount?: number
          total?: number
          expires_at?: string
          paid_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      order_items: {
        Row: {
          id: string
          order_id: string
          variant_id: string
          product_name: string
          size: string
          color: string
          unit_price: number
          qty: number
          weight_gram: number
        }
        Insert: {
          id?: string
          order_id: string
          variant_id: string
          product_name: string
          size: string
          color: string
          unit_price: number
          qty: number
          weight_gram: number
        }
        Update: {
          id?: string
          order_id?: string
          variant_id?: string
          product_name?: string
          size?: string
          color?: string
          unit_price?: number
          qty?: number
          weight_gram?: number
        }
        Relationships: []
      }
      order_status_history: {
        Row: {
          id: number
          order_id: string
          status: OrderStatus
          created_at: string
        }
        Insert: {
          id?: number
          order_id: string
          status: OrderStatus
          created_at?: string
        }
        Update: {
          id?: number
          order_id?: string
          status?: OrderStatus
          created_at?: string
        }
        Relationships: []
      }
      payments: {
        Row: {
          id: string
          order_id: string
          provider: string
          method: string
          provider_ref: string | null
          amount: number
          status: PaymentStatus
          va_number: string | null
          qr_string: string | null
          payment_url: string | null
          expires_at: string | null
          paid_at: string | null
          last_checked_at: string | null
          needs_manual_refund: boolean
          refunded_at: string | null
          refund_note: string | null
          refunded_by: string | null
          raw_response: Json | null
          created_at: string
        }
        Insert: {
          id?: string
          order_id: string
          provider?: string
          method: string
          provider_ref?: string | null
          amount: number
          status?: PaymentStatus
          va_number?: string | null
          qr_string?: string | null
          payment_url?: string | null
          expires_at?: string | null
          paid_at?: string | null
          last_checked_at?: string | null
          needs_manual_refund?: boolean
          refunded_at?: string | null
          refund_note?: string | null
          refunded_by?: string | null
          raw_response?: Json | null
          created_at?: string
        }
        Update: {
          id?: string
          order_id?: string
          provider?: string
          method?: string
          provider_ref?: string | null
          amount?: number
          status?: PaymentStatus
          va_number?: string | null
          qr_string?: string | null
          payment_url?: string | null
          expires_at?: string | null
          paid_at?: string | null
          last_checked_at?: string | null
          needs_manual_refund?: boolean
          refunded_at?: string | null
          refund_note?: string | null
          refunded_by?: string | null
          raw_response?: Json | null
          created_at?: string
        }
        Relationships: []
      }
      webhook_events: {
        Row: {
          id: number
          provider: string
          event_id: string
          payload: Json
          received_at: string
          processed_at: string | null
          error: string | null
        }
        Insert: {
          id?: number
          provider: string
          event_id: string
          payload: Json
          received_at?: string
          processed_at?: string | null
          error?: string | null
        }
        Update: {
          id?: number
          provider?: string
          event_id?: string
          payload?: Json
          received_at?: string
          processed_at?: string | null
          error?: string | null
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          id: string
          actor_id: string | null
          action: string
          entity: string
          entity_id: string | null
          detail: Json | null
          created_at: string
        }
        Insert: {
          id?: string
          actor_id?: string | null
          action: string
          entity: string
          entity_id?: string | null
          detail?: Json | null
          created_at?: string
        }
        Update: {
          id?: string
          actor_id?: string | null
          action?: string
          entity?: string
          entity_id?: string | null
          detail?: Json | null
          created_at?: string
        }
        Relationships: []
      }
      product_reviews: {
        Row: {
          id: string
          product_id: string
          order_id: string | null
          buyer_name: string
          buyer_phone: string | null
          rating: number
          title: string | null
          comment: string | null
          is_verified_purchase: boolean
          is_approved: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          product_id: string
          order_id?: string | null
          buyer_name: string
          buyer_phone?: string | null
          rating: number
          title?: string | null
          comment?: string | null
          is_verified_purchase?: boolean
          is_approved?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          product_id?: string
          order_id?: string | null
          buyer_name?: string
          buyer_phone?: string | null
          rating?: number
          title?: string | null
          comment?: string | null
          is_verified_purchase?: boolean
          is_approved?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      v_sales_daily: {
        Row: {
          day: string | null
          orders: number | null
          revenue: number | null
        }
        Relationships: []
      }
      v_product_rating_summary: {
        Row: {
          product_id: string | null
          total_reviews: number | null
          average_rating: number | null
          star_5: number | null
          star_4: number | null
          star_3: number | null
          star_2: number | null
          star_1: number | null
        }
        Relationships: []
      }
      v_customers_summary: {
        Row: {
          buyer_phone: string | null
          buyer_name: string | null
          buyer_email: string | null
          last_address: string | null
          city_name: string | null
          province_name: string | null
          total_orders: number | null
          paid_orders: number | null
          total_spend: number | null
          first_order_at: string | null
          last_order_at: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      admin_create_product: {
        Args: {
          p_product: Json
        }
        Returns: string
      }
      admin_update_product: {
        Args: {
          p_product: Json
        }
        Returns: string
      }
      admin_delete_product: {
        Args: {
          p_product_id: string
        }
        Returns: Json
      }
      admin_update_variant_stock: {
        Args: {
          p_updates: Json
        }
        Returns: boolean
      }
      admin_delete_voucher: {
        Args: {
          p_voucher_id: string
        }
        Returns: Json
      }
      admin_transition_order: {
        Args: {
          p_order_id: string
          p_expected_status: OrderStatus
          p_new_status: OrderStatus
          p_tracking_number?: string | null
        }
        Returns: Database['public']['Tables']['orders']['Row']
      }
      calculate_voucher_discount: {
        Args: {
          p_voucher_code: string
          p_subtotal: number
          p_for_update?: boolean
        }
        Returns: {
          voucher_id: string
          code: string
          discount: number
          subtotal: number
          total: number
          min_purchase: number
        }[]
      }
      create_order: {
        Args: {
          p_buyer: Json
          p_items: Json
          p_voucher_code: string | null
          p_shipping: Json
          p_idempotency_key?: string | null
        }
        Returns: string
      }
      mark_order_paid: {
        Args: {
          p_order_id: string
          p_amount: number
          p_payment_id?: string | null
        }
        Returns: boolean
      }
      expire_order: {
        Args: {
          p_order_id: string
          p_new_status?: OrderStatus
        }
        Returns: boolean
      }
      expire_stale_orders: {
        Args: Record<string, never>
        Returns: number
      }
      is_admin: {
        Args: Record<string, never>
        Returns: boolean
      }
      submit_product_review: {
        Args: {
          p_product_id: string
          p_buyer_name: string
          p_buyer_phone: string
          p_rating: number
          p_title?: string | null
          p_comment?: string | null
          p_order_id?: string | null
        }
        Returns: string
      }
    }
    Enums: {
      order_status: OrderStatus
      payment_status: PaymentStatus
      discount_type: DiscountType
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}
