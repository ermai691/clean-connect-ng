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
    PostgrestVersion: "14.15"
  }
  public: {
    Tables: {
      addresses: {
        Row: {
          city: string | null
          created_at: string
          id: string
          is_default: boolean
          label: string
          state: string | null
          street: string
          updated_at: string
          user_id: string
        }
        Insert: {
          city?: string | null
          created_at?: string
          id?: string
          is_default?: boolean
          label?: string
          state?: string | null
          street: string
          updated_at?: string
          user_id: string
        }
        Update: {
          city?: string | null
          created_at?: string
          id?: string
          is_default?: boolean
          label?: string
          state?: string | null
          street?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bookings: {
        Row: {
          address: string | null
          amount: number
          category: string
          created_at: string
          customer_id: string
          id: string
          notes: string | null
          package: string | null
          provider_id: string | null
          reference: string
          scheduled_for: string
          service: string
          status: string
          updated_at: string
          previous_status: string | null
          cancellation_reason: string | null
          cancellation_penalty: number | null
          cancelled_at: string | null
          cancelled_by: string | null
          penalty_collected_at: string | null
        }
        Insert: {
          address?: string | null
          amount?: number
          category?: string
          created_at?: string
          customer_id: string
          id?: string
          notes?: string | null
          package?: string | null
          provider_id?: string | null
          reference?: string
          scheduled_for: string
          service: string
          status?: string
          updated_at?: string
          previous_status?: string | null
          cancellation_reason?: string | null
          cancellation_penalty?: number | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          penalty_collected_at?: string | null
        }
        Update: {
          address?: string | null
          amount?: number
          category?: string
          created_at?: string
          customer_id?: string
          id?: string
          notes?: string | null
          package?: string | null
          provider_id?: string | null
          reference?: string
          scheduled_for?: string
          service?: string
          status?: string
          updated_at?: string
          previous_status?: string | null
          cancellation_reason?: string | null
          cancellation_penalty?: number | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          penalty_collected_at?: string | null
        }
        Relationships: []
      }
      messages: {
        Row: {
          body: string
          booking_id: string | null
          created_at: string
          id: string
          read: boolean
          recipient_id: string
          sender_id: string
        }
        Insert: {
          body: string
          booking_id?: string | null
          created_at?: string
          id?: string
          read?: boolean
          recipient_id: string
          sender_id: string
        }
        Update: {
          body?: string
          booking_id?: string | null
          created_at?: string
          id?: string
          read?: boolean
          recipient_id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          read: boolean
          title: string
          type: string
          user_id: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          read?: boolean
          title: string
          type?: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          read?: boolean
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      payments: {
        Row: {
          amount: number
          booking_id: string | null
          created_at: string
          customer_id: string
          id: string
          method: string
          status: string
          updated_at: string
        }
        Insert: {
          amount?: number
          booking_id?: string | null
          created_at?: string
          customer_id: string
          id?: string
          method?: string
          status?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          booking_id?: string | null
          created_at?: string
          customer_id?: string
          id?: string
          method?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          address: string | null
          avatar_url: string | null
          city: string | null
          created_at: string
          date_of_birth: string | null
          email: string
          full_name: string
          gender: string | null
          id: string
          language: string
          loyalty_points: number
          notify_bookings: boolean
          notify_email: boolean
          notify_promotions: boolean
          notify_sms: boolean
          phone: string | null
          referral_code: string | null
          referral_count: number
          referral_rewards: number
          state: string | null
          updated_at: string
          wallet_balance: number
        }
        Insert: {
          address?: string | null
          avatar_url?: string | null
          city?: string | null
          created_at?: string
          date_of_birth?: string | null
          email?: string
          full_name?: string
          gender?: string | null
          id: string
          language?: string
          loyalty_points?: number
          notify_bookings?: boolean
          notify_email?: boolean
          notify_promotions?: boolean
          notify_sms?: boolean
          phone?: string | null
          referral_code?: string | null
          referral_count?: number
          referral_rewards?: number
          state?: string | null
          updated_at?: string
          wallet_balance?: number
        }
        Update: {
          address?: string | null
          avatar_url?: string | null
          city?: string | null
          created_at?: string
          date_of_birth?: string | null
          email?: string
          full_name?: string
          gender?: string | null
          id?: string
          language?: string
          loyalty_points?: number
          notify_bookings?: boolean
          notify_email?: boolean
          notify_promotions?: boolean
          notify_sms?: boolean
          phone?: string | null
          referral_code?: string | null
          referral_count?: number
          referral_rewards?: number
          state?: string | null
          updated_at?: string
          wallet_balance?: number
        }
        Relationships: []
      }
      provider_applications: {
        Row: {
          created_at: string
          details: Json
          document_paths: Json
          email: string
          full_name: string
          id: string
          phone: string | null
          review_note: string | null
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          details?: Json
          document_paths?: Json
          email: string
          full_name: string
          id?: string
          phone?: string | null
          review_note?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          details?: Json
          document_paths?: Json
          email?: string
          full_name?: string
          id?: string
          phone?: string | null
          review_note?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      reviews: {
        Row: {
          booking_id: string
          comment: string | null
          created_at: string
          customer_id: string
          id: string
          provider_id: string | null
          rating: number
          service: string
        }
        Insert: {
          booking_id: string
          comment?: string | null
          created_at?: string
          customer_id: string
          id?: string
          provider_id?: string | null
          rating: number
          service?: string
        }
        Update: {
          booking_id?: string
          comment?: string | null
          created_at?: string
          customer_id?: string
          id?: string
          provider_id?: string | null
          rating?: number
          service?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      quotation_attachments: {
        Row: {
          created_at: string
          file_name: string
          file_size: number | null
          id: string
          mime_type: string | null
          request_id: string
          storage_path: string
          uploaded_by: string | null
        }
        Insert: {
          created_at?: string
          file_name: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          request_id: string
          storage_path: string
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          file_name?: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          request_id?: string
          storage_path?: string
          uploaded_by?: string | null
        }
        Relationships: []
      }
      quotation_requests: {
        Row: {
          additional_notes: string | null
          address_city: string | null
          address_state: string | null
          address_street: string | null
          admin_notes: string | null
          created_at: string
          customer_email: string | null
          customer_id: string
          customer_name: string
          customer_phone: string | null
          description: string | null
          details: Json
          full_address: string | null
          id: string
          inspection_at: string | null
          inspection_status: string
          preferred_date: string | null
          preferred_time: string | null
          reference: string
          service_id: string
          service_name: string
          status: Database["public"]["Enums"]["quotation_status"]
          updated_at: string
        }
        Insert: {
          additional_notes?: string | null
          address_city?: string | null
          address_state?: string | null
          address_street?: string | null
          admin_notes?: string | null
          created_at?: string
          customer_email?: string | null
          customer_id: string
          customer_name?: string
          customer_phone?: string | null
          description?: string | null
          details?: Json
          full_address?: string | null
          id?: string
          inspection_at?: string | null
          inspection_status?: string
          preferred_date?: string | null
          preferred_time?: string | null
          reference?: string
          service_id: string
          service_name: string
          status?: Database["public"]["Enums"]["quotation_status"]
          updated_at?: string
        }
        Update: {
          additional_notes?: string | null
          address_city?: string | null
          address_state?: string | null
          address_street?: string | null
          admin_notes?: string | null
          created_at?: string
          customer_email?: string | null
          customer_id?: string
          customer_name?: string
          customer_phone?: string | null
          description?: string | null
          details?: Json
          full_address?: string | null
          id?: string
          inspection_at?: string | null
          inspection_status?: string
          preferred_date?: string | null
          preferred_time?: string | null
          reference?: string
          service_id?: string
          service_name?: string
          status?: Database["public"]["Enums"]["quotation_status"]
          updated_at?: string
        }
        Relationships: []
      }
      quotations: {
        Row: {
          amount: number
          booking_id: string | null
          breakdown: Json
          created_at: string
          description: string | null
          estimated_duration: string | null
          id: string
          is_draft: boolean
          issued_at: string
          issued_by: string | null
          request_id: string
          terms: string | null
          updated_at: string
          valid_until: string | null
        }
        Insert: {
          amount: number
          booking_id?: string | null
          breakdown?: Json
          created_at?: string
          description?: string | null
          estimated_duration?: string | null
          id?: string
          is_draft?: boolean
          issued_at?: string
          issued_by?: string | null
          request_id: string
          terms?: string | null
          updated_at?: string
          valid_until?: string | null
        }
        Update: {
          amount?: number
          booking_id?: string | null
          breakdown?: Json
          created_at?: string
          description?: string | null
          estimated_duration?: string | null
          id?: string
          is_draft?: boolean
          issued_at?: string
          issued_by?: string | null
          request_id?: string
          terms?: string | null
          updated_at?: string
          valid_until?: string | null
        }
        Relationships: []
      }
      quotation_staff_notes: {
        Row: {
          author_id: string | null
          body: string
          created_at: string
          id: string
          request_id: string
        }
        Insert: {
          author_id?: string | null
          body: string
          created_at?: string
          id?: string
          request_id: string
        }
        Update: {
          author_id?: string | null
          body?: string
          created_at?: string
          id?: string
          request_id?: string
        }
        Relationships: []
      }
      wallet_transactions: {
        Row: {
          amount: number
          created_at: string
          description: string
          id: string
          status: string
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          description: string
          id?: string
          status?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          description?: string
          id?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      accept_quotation: {
        Args: { p_request_id: string }
        Returns: string
      }
      decline_quotation: {
        Args: { p_request_id: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "provider" | "customer"
      quotation_status:
        | "pending_review"
        | "under_review"
        | "info_requested"
        | "inspection_requested"
        | "inspection_scheduled"
        | "quotation_preparing"
        | "quotation_sent"
        | "accepted"
        | "declined"
        | "expired"
        | "converted"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "provider", "customer"],
      quotation_status: [
        "pending_review",
        "under_review",
        "info_requested",
        "inspection_requested",
        "inspection_scheduled",
        "quotation_preparing",
        "quotation_sent",
        "accepted",
        "declined",
        "expired",
        "converted",
      ],
    },
  },
} as const
