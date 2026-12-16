export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      addresses: {
        Row: {
          created_at: string
          detail: string
          district: string | null
          id: string
          is_default: boolean
          khoroo: string | null
          label: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detail: string
          district?: string | null
          id?: string
          is_default?: boolean
          khoroo?: string | null
          label?: string
          user_id: string
        }
        Update: {
          created_at?: string
          detail?: string
          district?: string | null
          id?: string
          is_default?: boolean
          khoroo?: string | null
          label?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "addresses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      brands: {
        Row: {
          card_from: string | null
          card_to: string | null
          created_at: string
          id: string
          is_active: boolean
          logo_mode: string
          logo_url: string | null
          name: string
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          card_from?: string | null
          card_to?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          logo_mode?: string
          logo_url?: string | null
          name: string
          slug: string
          sort_order?: number
        }
        Update: {
          card_from?: string | null
          card_to?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          logo_mode?: string
          logo_url?: string | null
          name?: string
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      categories: {
        Row: {
          color_gradient: string | null
          created_at: string
          emoji: string | null
          id: string
          intro_mn: string | null
          is_active: boolean
          is_featured: boolean
          meta_description: string | null
          name_en: string | null
          name_mn: string
          parent_id: string | null
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          color_gradient?: string | null
          created_at?: string
          emoji?: string | null
          id?: string
          intro_mn?: string | null
          is_active?: boolean
          is_featured?: boolean
          meta_description?: string | null
          name_en?: string | null
          name_mn: string
          parent_id?: string | null
          slug: string
          sort_order?: number
        }
        Update: {
          color_gradient?: string | null
          created_at?: string
          emoji?: string | null
          id?: string
          intro_mn?: string | null
          is_active?: boolean
          is_featured?: boolean
          meta_description?: string | null
          name_en?: string | null
          name_mn?: string
          parent_id?: string | null
          slug?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      discount_card_claims: {
        Row: {
          claimed_at: string
          promo_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string
          promo_id: string
          user_id: string
        }
        Update: {
          claimed_at?: string
          promo_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "discount_card_claims_promo_id_fkey"
            columns: ["promo_id"]
            isOneToOne: false
            referencedRelation: "promotions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discount_card_claims_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback: {
        Row: {
          category: string
          created_at: string
          id: string
          is_handled: boolean
          message: string
          name: string | null
          phone: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          id?: string
          is_handled?: boolean
          message: string
          name?: string | null
          phone?: string | null
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          is_handled?: boolean
          message?: string
          name?: string | null
          phone?: string | null
        }
        Relationships: []
      }
      gift_voucher_uses: {
        Row: {
          amount: number
          created_at: string
          id: string
          order_id: string
          user_id: string | null
          voucher_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          order_id: string
          user_id?: string | null
          voucher_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          order_id?: string
          user_id?: string | null
          voucher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gift_voucher_uses_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gift_voucher_uses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gift_voucher_uses_voucher_id_fkey"
            columns: ["voucher_id"]
            isOneToOne: false
            referencedRelation: "gift_vouchers"
            referencedColumns: ["id"]
          },
        ]
      }
      gift_vouchers: {
        Row: {
          amount: number
          code: string
          created_at: string
          created_by: string | null
          ends_at: string | null
          id: string
          is_active: boolean
          kind: string
          note: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          code: string
          created_at?: string
          created_by?: string | null
          ends_at?: string | null
          id?: string
          is_active?: boolean
          kind?: string
          note?: string | null
          user_id?: string | null
        }
        Update: {
          amount?: number
          code?: string
          created_at?: string
          created_by?: string | null
          ends_at?: string | null
          id?: string
          is_active?: boolean
          kind?: string
          note?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "gift_vouchers_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gift_vouchers_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      loyalty_rewards: {
        Row: {
          amount: number
          created_at: string
          id: string
          kind: string
          order_id: string
          user_id: string
          voucher_id: string | null
        }
        Insert: {
          amount: number
          created_at?: string
          id?: string
          kind: string
          order_id: string
          user_id: string
          voucher_id?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          kind?: string
          order_id?: string
          user_id?: string
          voucher_id?: string | null
        }
        Relationships: []
      }
      order_events: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          event_type: string
          id: string
          order_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          event_type: string
          id?: string
          order_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          event_type?: string
          id?: string
          order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          created_at: string
          id: string
          list_price: number | null
          order_id: string
          product_id: string | null
          product_name: string
          product_sku: string | null
          quantity: number
          sale_campaign: string | null
          subtotal: number
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          list_price?: number | null
          order_id: string
          product_id?: string | null
          product_name: string
          product_sku?: string | null
          quantity: number
          sale_campaign?: string | null
          subtotal: number
          unit_price: number
        }
        Update: {
          created_at?: string
          id?: string
          list_price?: number | null
          order_id?: string
          product_id?: string | null
          product_name?: string
          product_sku?: string | null
          quantity?: number
          sale_campaign?: string | null
          subtotal?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          address_id: string | null
          cancelled_at: string | null
          cancelled_reason: string | null
          contact_phone: string | null
          contact_phone2: string | null
          courier_entered_at: string | null
          courier_entered_by: string | null
          courier_entered_by_name: string | null
          created_at: string
          delivered_at: string | null
          delivery_window: string | null
          discount: number
          driver_notes: string | null
          ebarimt_amount: number | null
          ebarimt_checked_at: string | null
          free_shipping: boolean
          ebarimt_city_tax: number | null
          ebarimt_consumer_no: string | null
          ebarimt_customer_tin: string | null
          ebarimt_date: string | null
          ebarimt_id: string | null
          ebarimt_lottery: string | null
          ebarimt_qr: string | null
          ebarimt_status: string | null
          ebarimt_type: string | null
          ebarimt_vat: number | null
          ga_client_id: string | null
          id: string
          internal_notes: string | null
          invoice_due_at: string | null
          invoice_email: string | null
          invoice_org_name: string | null
          order_number: string
          payment_method: string | null
          payment_ref: string | null
          payment_status: string
          promo_code: string | null
          shipping: number
          status: string
          subtotal: number
          tax: number
          total: number
          updated_at: string
          user_id: string | null
          voucher_amount: number
        }
        ComputedFields: never
        Insert: {
          address_id?: string | null
          cancelled_at?: string | null
          cancelled_reason?: string | null
          contact_phone?: string | null
          contact_phone2?: string | null
          courier_entered_at?: string | null
          courier_entered_by?: string | null
          courier_entered_by_name?: string | null
          created_at?: string
          delivered_at?: string | null
          delivery_window?: string | null
          discount?: number
          driver_notes?: string | null
          ebarimt_amount?: number | null
          ebarimt_checked_at?: string | null
          free_shipping?: boolean
          ebarimt_city_tax?: number | null
          ebarimt_consumer_no?: string | null
          ebarimt_customer_tin?: string | null
          ebarimt_date?: string | null
          ebarimt_id?: string | null
          ebarimt_lottery?: string | null
          ebarimt_qr?: string | null
          ebarimt_status?: string | null
          ebarimt_type?: string | null
          ebarimt_vat?: number | null
          ga_client_id?: string | null
          id?: string
          internal_notes?: string | null
          invoice_due_at?: string | null
          invoice_email?: string | null
          invoice_org_name?: string | null
          order_number?: string
          payment_method?: string | null
          payment_ref?: string | null
          payment_status?: string
          promo_code?: string | null
          shipping?: number
          status?: string
          subtotal?: number
          tax?: number
          total?: number
          updated_at?: string
          user_id?: string | null
          voucher_amount?: number
        }
        Update: {
          address_id?: string | null
          cancelled_at?: string | null
          cancelled_reason?: string | null
          contact_phone?: string | null
          contact_phone2?: string | null
          courier_entered_at?: string | null
          courier_entered_by?: string | null
          courier_entered_by_name?: string | null
          created_at?: string
          delivered_at?: string | null
          delivery_window?: string | null
          discount?: number
          driver_notes?: string | null
          ebarimt_amount?: number | null
          ebarimt_checked_at?: string | null
          free_shipping?: boolean
          ebarimt_city_tax?: number | null
          ebarimt_consumer_no?: string | null
          ebarimt_customer_tin?: string | null
          ebarimt_date?: string | null
          ebarimt_id?: string | null
          ebarimt_lottery?: string | null
          ebarimt_qr?: string | null
          ebarimt_status?: string | null
          ebarimt_type?: string | null
          ebarimt_vat?: number | null
          ga_client_id?: string | null
          id?: string
          internal_notes?: string | null
          invoice_due_at?: string | null
          invoice_email?: string | null
          invoice_org_name?: string | null
          order_number?: string
          payment_method?: string | null
          payment_ref?: string | null
          payment_status?: string
          promo_code?: string | null
          shipping?: number
          status?: string
          subtotal?: number
          tax?: number
          total?: number
          updated_at?: string
          user_id?: string | null
          voucher_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "orders_address_id_fkey"
            columns: ["address_id"]
            isOneToOne: false
            referencedRelation: "addresses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_courier_entered_by_fkey"
            columns: ["courier_entered_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_rewards: {
        Row: {
          given_at: string
          given_by: string | null
          id: string
          month: string
          reward: string
          step: number
          user_id: string
        }
        Insert: {
          given_at?: string
          given_by?: string | null
          id?: string
          month: string
          reward: string
          step: number
          user_id: string
        }
        Update: {
          given_at?: string
          given_by?: string | null
          id?: string
          month?: string
          reward?: string
          step?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "partner_rewards_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["user_id"]
          },
        ]
      }
      partners: {
        Row: {
          address: string
          contact_name: string | null
          created_at: string
          note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          shop_name: string
          source: string
          status: string
          tin: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          address: string
          contact_name?: string | null
          created_at?: string
          note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          shop_name: string
          source?: string
          status?: string
          tin?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          address?: string
          contact_name?: string | null
          created_at?: string
          note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          shop_name?: string
          source?: string
          status?: string
          tin?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "partners_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      product_bundle_items: {
        Row: {
          bundle_id: string
          component_id: string
          quantity: number
          receipt_price: number
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          bundle_id: string
          component_id: string
          quantity: number
          receipt_price: number
          sort_order?: number
        }
        Update: {
          bundle_id?: string
          component_id?: string
          quantity?: number
          receipt_price?: number
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "product_bundle_items_bundle_id_fkey"
            columns: ["bundle_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_bundle_items_component_id_fkey"
            columns: ["component_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_images: {
        Row: {
          alt: string | null
          created_at: string
          id: string
          product_id: string
          sort_order: number
          url: string
        }
        ComputedFields: never
        Insert: {
          alt?: string | null
          created_at?: string
          id?: string
          product_id: string
          sort_order?: number
          url: string
        }
        Update: {
          alt?: string | null
          created_at?: string
          id?: string
          product_id?: string
          sort_order?: number
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_images_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          barcode: string | null
          brand_id: string | null
          category_id: string | null
          classification_code: string | null
          cost_price: number | null
          created_at: string
          description: string | null
          heart_program: boolean
          id: string
          is_active: boolean
          is_bio: boolean
          is_bundle: boolean
          is_featured: boolean
          is_new: boolean
          keep_page: boolean
          meta_description: string | null
          meta_title: string | null
          name_en: string | null
          name_mn: string
          old_price: number | null
          price: number
          sale_campaign: string | null
          search_keywords: string | null
          shelf_life: string | null
          shipping_box: boolean
          short_description: string | null
          sku: string
          slug: string
          stock: number
          stock_source_id: string | null
          stock_threshold: number
          stock_unit_qty: number
          tags: string[] | null
          updated_at: string
          weight_gross_g: number | null
          weight_net_g: number | null
        }
        ComputedFields: never
        Insert: {
          barcode?: string | null
          brand_id?: string | null
          category_id?: string | null
          classification_code?: string | null
          cost_price?: number | null
          created_at?: string
          description?: string | null
          heart_program?: boolean
          id?: string
          is_active?: boolean
          is_bio?: boolean
          is_bundle?: boolean
          is_featured?: boolean
          is_new?: boolean
          keep_page?: boolean
          meta_description?: string | null
          meta_title?: string | null
          name_en?: string | null
          name_mn: string
          old_price?: number | null
          price: number
          sale_campaign?: string | null
          search_keywords?: string | null
          shelf_life?: string | null
          shipping_box?: boolean
          short_description?: string | null
          sku: string
          slug: string
          stock?: number
          stock_source_id?: string | null
          stock_threshold?: number
          stock_unit_qty?: number
          tags?: string[] | null
          updated_at?: string
          weight_gross_g?: number | null
          weight_net_g?: number | null
        }
        Update: {
          barcode?: string | null
          brand_id?: string | null
          category_id?: string | null
          classification_code?: string | null
          cost_price?: number | null
          created_at?: string
          description?: string | null
          heart_program?: boolean
          id?: string
          is_active?: boolean
          is_bio?: boolean
          is_bundle?: boolean
          is_featured?: boolean
          is_new?: boolean
          keep_page?: boolean
          meta_description?: string | null
          meta_title?: string | null
          name_en?: string | null
          name_mn?: string
          old_price?: number | null
          price?: number
          sale_campaign?: string | null
          search_keywords?: string | null
          shelf_life?: string | null
          shipping_box?: boolean
          short_description?: string | null
          sku?: string
          slug?: string
          stock?: number
          stock_source_id?: string | null
          stock_threshold?: number
          stock_unit_qty?: number
          tags?: string[] | null
          updated_at?: string
          weight_gross_g?: number | null
          weight_net_g?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "products_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_stock_source_id_fkey"
            columns: ["stock_source_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          birth_date: string | null
          created_at: string
          email: string | null
          first_name: string | null
          full_name: string | null
          gender: string | null
          id: string
          last_name: string | null
          phone: string | null
          segment: string
          total_orders: number
          total_spent: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          birth_date?: string | null
          created_at?: string
          email?: string | null
          first_name?: string | null
          full_name?: string | null
          gender?: string | null
          id: string
          last_name?: string | null
          phone?: string | null
          segment?: string
          total_orders?: number
          total_spent?: number
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          birth_date?: string | null
          created_at?: string
          email?: string | null
          first_name?: string | null
          full_name?: string | null
          gender?: string | null
          id?: string
          last_name?: string | null
          phone?: string | null
          segment?: string
          total_orders?: number
          total_spent?: number
          updated_at?: string
        }
        Relationships: []
      }
      promo_redemptions: {
        Row: {
          created_at: string
          discount: number
          id: string
          order_id: string
          promo_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          discount?: number
          id?: string
          order_id: string
          promo_id: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          discount?: number
          id?: string
          order_id?: string
          promo_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "promo_redemptions_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "promo_redemptions_promo_id_fkey"
            columns: ["promo_id"]
            isOneToOne: false
            referencedRelation: "promotions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "promo_redemptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      promotions: {
        Row: {
          code: string
          created_at: string
          description: string | null
          ends_at: string | null
          id: string
          is_active: boolean
          kind: string
          max_discount: number | null
          min_order: number | null
          name: string
          segment: string | null
          starts_at: string
          type: string
          usage_count: number
          usage_limit: number | null
          usage_per_user: number | null
          value: number
          visual_style: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          description?: string | null
          ends_at?: string | null
          id?: string
          is_active?: boolean
          kind?: string
          max_discount?: number | null
          min_order?: number | null
          name: string
          segment?: string | null
          starts_at?: string
          type: string
          usage_count?: number
          usage_limit?: number | null
          usage_per_user?: number | null
          value?: number
          visual_style?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          description?: string | null
          ends_at?: string | null
          id?: string
          is_active?: boolean
          kind?: string
          max_discount?: number | null
          min_order?: number | null
          name?: string
          segment?: string | null
          starts_at?: string
          type?: string
          usage_count?: number
          usage_limit?: number | null
          usage_per_user?: number | null
          value?: number
          visual_style?: string | null
        }
        Relationships: []
      }
      qpay_invoices: {
        Row: {
          amount: number
          created_at: string
          id: string
          invoice_id: string
          order_id: string
          paid_at: string | null
          qpay_payment_id: string | null
          qpay_short_url: string | null
          qr_image: string | null
          qr_text: string | null
          status: string
          updated_at: string
          urls: Json | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          invoice_id: string
          order_id: string
          paid_at?: string | null
          qpay_payment_id?: string | null
          qpay_short_url?: string | null
          qr_image?: string | null
          qr_text?: string | null
          status?: string
          updated_at?: string
          urls?: Json | null
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          invoice_id?: string
          order_id?: string
          paid_at?: string | null
          qpay_payment_id?: string | null
          qpay_short_url?: string | null
          qr_image?: string | null
          qr_text?: string | null
          status?: string
          updated_at?: string
          urls?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "qpay_invoices_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      qpay_tokens: {
        Row: {
          access_token: string
          expires_at: string
          id: number
          refresh_token: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_token: string
          expires_at: string
          id?: number
          refresh_token?: string | null
          updated_at?: string
        }
        Update: {
          access_token?: string
          expires_at?: string
          id?: number
          refresh_token?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      raffle_receipts: {
        Row: {
          created_at: string
          ddtd: string | null
          id: string
          image_path: string
          image_sha256: string
          ip_hash: string | null
          note: string | null
          phone: string
          reviewed_at: string | null
          reviewed_by: string | null
          round_id: string
          status: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ddtd?: string | null
          id?: string
          image_path: string
          image_sha256: string
          ip_hash?: string | null
          note?: string | null
          phone: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          round_id: string
          status?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          ddtd?: string | null
          id?: string
          image_path?: string
          image_sha256?: string
          ip_hash?: string | null
          note?: string | null
          phone?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          round_id?: string
          status?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "raffle_receipts_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "raffle_rounds"
            referencedColumns: ["id"]
          },
        ]
      }
      raffle_rounds: {
        Row: {
          created_at: string
          draw_at: string
          ends_at: string
          id: string
          name: string
          prize: string
          starts_at: string
          winners: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          draw_at: string
          ends_at: string
          id: string
          name: string
          prize: string
          starts_at: string
          winners: number
        }
        Update: {
          created_at?: string
          draw_at?: string
          ends_at?: string
          id?: string
          name?: string
          prize?: string
          starts_at?: string
          winners?: number
        }
        Relationships: []
      }
      raffle_winners: {
        Row: {
          decided_at: string | null
          drawn_at: string
          drawn_by: string | null
          id: string
          note: string | null
          phone: string
          place: number
          round_id: string
          status: string
          tickets: number
        }
        ComputedFields: never
        Insert: {
          decided_at?: string | null
          drawn_at?: string
          drawn_by?: string | null
          id?: string
          note?: string | null
          phone: string
          place: number
          round_id: string
          status?: string
          tickets: number
        }
        Update: {
          decided_at?: string | null
          drawn_at?: string
          drawn_by?: string | null
          id?: string
          note?: string | null
          phone?: string
          place?: number
          round_id?: string
          status?: string
          tickets?: number
        }
        Relationships: [
          {
            foreignKeyName: "raffle_winners_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "raffle_rounds"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_codes: {
        Row: {
          code: string
          created_at: string
          user_id: string
        }
        Insert: {
          code: string
          created_at?: string
          user_id: string
        }
        Update: {
          code?: string
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      referrals: {
        Row: {
          created_at: string
          referred_id: string
          referrer_id: string
          reward_order_id: string | null
          rewarded_at: string | null
          voucher_id: string | null
        }
        Insert: {
          created_at?: string
          referred_id: string
          referrer_id: string
          reward_order_id?: string | null
          rewarded_at?: string | null
          voucher_id?: string | null
        }
        Update: {
          created_at?: string
          referred_id?: string
          referrer_id?: string
          reward_order_id?: string | null
          rewarded_at?: string | null
          voucher_id?: string | null
        }
        Relationships: []
      }
      sale_campaign_log: {
        Row: {
          brand_slug: string | null
          code: string
          enabled: boolean
          ends_at: string | null
          id: string
          name: string | null
          percent: number | null
          recorded_at: string
          starts_at: string | null
        }
        ComputedFields: never
        Insert: {
          brand_slug?: string | null
          code: string
          enabled?: boolean
          ends_at?: string | null
          id?: string
          name?: string | null
          percent?: number | null
          recorded_at?: string
          starts_at?: string | null
        }
        Update: {
          brand_slug?: string | null
          code?: string
          enabled?: boolean
          ends_at?: string | null
          id?: string
          name?: string | null
          percent?: number | null
          recorded_at?: string
          starts_at?: string | null
        }
        Relationships: []
      }
      site_settings: {
        Row: {
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      sms_broadcast_log: {
        Row: {
          broadcast_id: string
          created_at: string
          error: string | null
          ok: boolean | null
          phone: string
        }
        ComputedFields: never
        Insert: {
          broadcast_id: string
          created_at?: string
          error?: string | null
          ok?: boolean | null
          phone: string
        }
        Update: {
          broadcast_id?: string
          created_at?: string
          error?: string | null
          ok?: boolean | null
          phone?: string
        }
        Relationships: [
          {
            foreignKeyName: "sms_broadcast_log_broadcast_id_fkey"
            columns: ["broadcast_id"]
            isOneToOne: false
            referencedRelation: "sms_broadcasts"
            referencedColumns: ["id"]
          },
        ]
      }
      sms_broadcasts: {
        Row: {
          audience: string
          created_at: string
          created_by: string | null
          failed: number
          finished_at: string | null
          id: string
          recipients: number | null
          send_at: string
          sent: number
          started_at: string | null
          status: string
          text: string
        }
        ComputedFields: never
        Insert: {
          audience?: string
          created_at?: string
          created_by?: string | null
          failed?: number
          finished_at?: string | null
          id?: string
          recipients?: number | null
          send_at: string
          sent?: number
          started_at?: string | null
          status?: string
          text: string
        }
        Update: {
          audience?: string
          created_at?: string
          created_by?: string | null
          failed?: number
          finished_at?: string | null
          id?: string
          recipients?: number | null
          send_at?: string
          sent?: number
          started_at?: string | null
          status?: string
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "sms_broadcasts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      staff: {
        Row: {
          created_at: string
          email: string
          full_name: string
          id: string
          is_active: boolean
          last_login_at: string | null
          phone: string | null
          role: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          full_name: string
          id: string
          is_active?: boolean
          last_login_at?: string | null
          phone?: string | null
          role?: string
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          is_active?: boolean
          last_login_at?: string | null
          phone?: string | null
          role?: string
        }
        Relationships: []
      }
      staff_activity: {
        Row: {
          action: string
          actor_id: string | null
          actor_name: string | null
          actor_role: string | null
          created_at: string
          entity_id: string | null
          entity_type: string | null
          id: string
          summary: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          actor_name?: string | null
          actor_role?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          summary: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          actor_name?: string | null
          actor_role?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          summary?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_activity_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_movements: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          kind: string
          note: string | null
          occurred_at: string
          order_id: string | null
          product_id: string
          quantity: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          kind: string
          note?: string | null
          occurred_at?: string
          order_id?: string | null
          product_id: string
          quantity: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          note?: string | null
          occurred_at?: string
          order_id?: string | null
          product_id?: string
          quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      apply_partner: {
        Args: {
          p_address: string
          p_contact_name: string
          p_shop_name: string
          p_tin: string
        }
        Returns: string
      }
      calc_order_totals:
        | {
            Args: { p_item_count?: number; p_subtotal: number }
            Returns: {
              shipping: number
              subtotal: number
              tax: number
              total: number
            }[]
          }
        | {
            Args: {
              p_discount?: number
              p_extra_boxes?: number
              p_item_count?: number
              p_subtotal: number
            }
            Returns: {
              discount: number
              shipping: number
              subtotal: number
              tax: number
              total: number
            }[]
          }
      card_discount_for: {
        Args: { p_lock?: boolean; p_subtotal: number; p_user_id: string }
        Returns: {
          discount: number
          ends_at: string
          name: string
          percent: number
          promo_id: string
        }[]
      }
      claim_discount_card: {
        Args: { p_token: string }
        Returns: {
          ends_at: string
          name: string
          percent: number
          status: string
        }[]
      }
      claim_referral: {
        Args: { p_code: string }
        Returns: {
          amount: number
          status: string
        }[]
      }
      gift_voucher_balance: { Args: { p_voucher_id: string }; Returns: number }
      invoice_due_at: { Args: { p_created: string }; Returns: string }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_fruit_staff: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_staff: { Args: Record<PropertyKey, never>; Returns: boolean }
      mark_courier_entered: {
        Args: { p_order_id: string }
        Returns: {
          entered_at: string
          entered_by_name: string
          newly_marked: boolean
          order_number: string
        }[]
      }
      mark_order_paid: {
        Args: {
          p_order_id: string
          p_payment_ref?: string
          p_qpay_payment_id?: string
        }
        Returns: boolean
      }
      mark_order_paid_by_voucher: {
        Args: { p_order_id: string }
        Returns: boolean
      }
      my_discount_card: {
        Args: Record<PropertyKey, never>
        Returns: {
          ends_at: string
          name: string
          percent: number
          promo_id: string
        }[]
      }
      my_fifth_order_progress: {
        Args: Record<PropertyKey, never>
        Returns: {
          active: boolean
          amount: number
          paid_orders: number
          rewarded: boolean
        }[]
      }
      my_gift_voucher: {
        Args: { p_code: string }
        Returns: {
          balance: number
          code: string
          ends_at: string
          error: string
          valid: boolean
        }[]
      }
      my_referral: {
        Args: Record<PropertyKey, never>
        Returns: {
          active: boolean
          amount: number
          code: string | null
          invited: number
          rewarded: number
        }[]
      }
      my_vouchers: {
        Args: Record<PropertyKey, never>
        Returns: {
          amount: number
          balance: number
          code: string
          created_at: string
          ends_at: string
          kind: string
        }[]
      }
      order_has_fruit: { Args: { p_order_id: string }; Returns: boolean }
      order_item_list_price: {
        Args: { p_campaign: string; p_old_price: number; p_unit_price: number }
        Returns: Record<string, unknown>
      }
      place_order: {
        Args: {
          p_address_id: string
          p_driver_notes?: string
          p_items: Json
          p_no_shipping?: boolean
          p_payment_method: string
          p_promo_code?: string
        }
        Returns: {
          order_id: string
          order_number: string
          total: number
        }[]
      }
      promo_used_by: {
        Args: { p_promo_id: string; p_user_id: string }
        Returns: number
      }
      read_net_response: { Args: { p_id: number }; Returns: Json }
      record_stock_in: {
        Args: {
          p_note?: string
          p_occurred_at?: string
          p_product_id: string
          p_qty: number
        }
        Returns: {
          movement_id: string
          new_stock: number
          product_id: string
        }[]
      }
      raffle_tickets: {
        Args: { p_round: string }
        Returns: {
          orders: number
          phone: string
          receipts: number
        }[]
      }
      referral_code_for: { Args: { p_uid: string }; Returns: string | null }
      record_stock_movement: {
        Args: {
          p_kind: string
          p_note?: string
          p_occurred_at?: string
          p_product_id: string
          p_qty: number
        }
        Returns: {
          movement_id: string
          new_stock: number
          product_id: string
        }[]
      }
      release_stale_orders: {
        Args: { p_minutes?: number }
        Returns: {
          released_orders: number
          restored_units: number
        }[]
      }
      set_cron_secret: {
        Args: { p_key: string; p_value: string }
        Returns: undefined
      }
      show_limit: { Args: Record<PropertyKey, never>; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
      sync_sale_campaign: { Args: Record<PropertyKey, never>; Returns: Json }
      touch_staff_login: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      trigger_payment_reminder: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      validate_promo: {
        Args: { p_code: string; p_subtotal: number; p_user_id: string }
        Returns: {
          discount: number
          error: string
          promo_id: string
          valid: boolean
        }[]
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
