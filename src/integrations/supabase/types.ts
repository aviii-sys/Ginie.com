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
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      client_errors: {
        Row: {
          created_at: string
          id: string
          message: string
          path: string | null
          release: string | null
          stack: string | null
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          message?: string
          path?: string | null
          release?: string | null
          stack?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          path?: string | null
          release?: string | null
          stack?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          email_attempts: number
          email_claimed_at: string | null
          email_error: string | null
          email_next_attempt_at: string | null
          email_state: string
          emailed_at: string | null
          id: string
          job_id: string | null
          kind: string
          link: string | null
          read_at: string | null
          title: string
          user_id: string
        }
        Insert: {
          body?: string
          created_at?: string
          id?: string
          job_id?: string | null
          kind?: string
          link?: string | null
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          job_id?: string | null
          kind?: string
          link?: string | null
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      reports: {
        Row: {
          admin_notes: string
          created_at: string
          details: string
          id: string
          reason: string
          reporter_id: string
          resolved_at: string | null
          resolved_by: string | null
          snapshot: string
          status: string
          target_id: string
          target_owner_id: string | null
          target_type: string
        }
        Insert: {
          admin_notes?: string
          created_at?: string
          details?: string
          id?: string
          reason?: string
          reporter_id?: string
          resolved_at?: string | null
          resolved_by?: string | null
          snapshot?: string
          status?: string
          target_id?: string
          target_owner_id?: string | null
          target_type?: string
        }
        Update: {
          admin_notes?: string
          created_at?: string
          details?: string
          id?: string
          reason?: string
          reporter_id?: string
          resolved_at?: string | null
          resolved_by?: string | null
          snapshot?: string
          status?: string
          target_id?: string
          target_owner_id?: string | null
          target_type?: string
        }
        Relationships: []
      }
      admin_logs: {
        Row: {
          action: string
          admin_id: string
          created_at: string
          details: string | null
          id: string
          target_id: string | null
          target_type: string
        }
        Insert: {
          action: string
          admin_id: string
          created_at?: string
          details?: string | null
          id?: string
          target_id?: string | null
          target_type: string
        }
        Update: {
          action?: string
          admin_id?: string
          created_at?: string
          details?: string | null
          id?: string
          target_id?: string | null
          target_type?: string
        }
        Relationships: []
      }
      bids: {
        Row: {
          created_at: string
          helper_id: string
          id: string
          job_id: string
          message: string
          status: string
          suggested_credits: number | null
          timeline: string | null
        }
        Insert: {
          created_at?: string
          helper_id: string
          id?: string
          job_id: string
          message?: string
          status?: string
          suggested_credits?: number | null
          timeline?: string | null
        }
        Update: {
          created_at?: string
          helper_id?: string
          id?: string
          job_id?: string
          message?: string
          status?: string
          suggested_credits?: number | null
          timeline?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bids_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      escrow: {
        Row: {
          amount: number
          created_at: string
          id: string
          job_id: string
          payer_id: string
          status: string
          updated_at: string
        }
        Insert: {
          amount: number
          created_at?: string
          id?: string
          job_id: string
          payer_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          job_id?: string
          payer_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "escrow_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      jobs: {
        Row: {
          cancelled_at: string | null
          category: string
          completed_at: string | null
          created_at: string
          credit_reward: number
          date_time: string | null
          description: string
          helper_marked_done_at: string | null
          id: string
          images: string[] | null
          location_lat: number | null
          location_lng: number | null
          location_text: string | null
          poster_id: string
          selected_helper_id: string | null
          status: string
          subcategory: string
          title: string
          updated_at: string
          urgency: string
        }
        Insert: {
          cancelled_at?: string | null
          completed_at?: string | null
          helper_marked_done_at?: string | null
          category: string
          created_at?: string
          credit_reward: number
          date_time?: string | null
          description?: string
          id?: string
          images?: string[] | null
          location_lat?: number | null
          location_lng?: number | null
          location_text?: string | null
          poster_id: string
          selected_helper_id?: string | null
          status?: string
          subcategory?: string
          title: string
          updated_at?: string
          urgency?: string
        }
        Update: {
          cancelled_at?: string | null
          completed_at?: string | null
          helper_marked_done_at?: string | null
          category?: string
          created_at?: string
          credit_reward?: number
          date_time?: string | null
          description?: string
          id?: string
          images?: string[] | null
          location_lat?: number | null
          location_lng?: number | null
          location_text?: string | null
          poster_id?: string
          selected_helper_id?: string | null
          status?: string
          subcategory?: string
          title?: string
          updated_at?: string
          urgency?: string
        }
        Relationships: []
      }
      messages: {
        Row: {
          content: string
          created_at: string
          id: string
          image_url: string | null
          is_delivery: boolean
          job_id: string
          sender_id: string
        }
        Insert: {
          content?: string
          created_at?: string
          id?: string
          image_url?: string | null
          is_delivery?: boolean
          job_id: string
          sender_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          image_url?: string | null
          is_delivery?: boolean
          job_id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          categories: string[] | null
          completed_jobs: number
          created_at: string
          credits_balance: number
          deleted_at: string | null
          email_notifications: boolean
          experience_level: string | null
          full_name: string
          id: string
          is_available: boolean
          is_deleted: boolean
          location: string | null
          location_lat: number | null
          location_lng: number | null
          portfolio_images: string[] | null
          qualifications: string[] | null
          rating: number
          skills: string[] | null
          updated_at: string
          user_id: string
          work_radius_km: number
        }
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          categories?: string[] | null
          completed_jobs?: number
          created_at?: string
          credits_balance?: number
          deleted_at?: string | null
          email_notifications?: boolean
          experience_level?: string | null
          full_name?: string
          id?: string
          is_available?: boolean
          is_deleted?: boolean
          location?: string | null
          location_lat?: number | null
          location_lng?: number | null
          portfolio_images?: string[] | null
          qualifications?: string[] | null
          rating?: number
          skills?: string[] | null
          updated_at?: string
          user_id: string
          work_radius_km?: number
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          categories?: string[] | null
          completed_jobs?: number
          created_at?: string
          credits_balance?: number
          deleted_at?: string | null
          email_notifications?: boolean
          experience_level?: string | null
          full_name?: string
          id?: string
          is_available?: boolean
          is_deleted?: boolean
          location?: string | null
          location_lat?: number | null
          location_lng?: number | null
          portfolio_images?: string[] | null
          qualifications?: string[] | null
          rating?: number
          skills?: string[] | null
          updated_at?: string
          user_id?: string
          work_radius_km?: number
        }
        Relationships: []
      }
      ratings: {
        Row: {
          created_at: string
          id: string
          job_id: string
          rated_id: string
          rater_id: string
          review: string | null
          stars: number
        }
        Insert: {
          created_at?: string
          id?: string
          job_id: string
          rated_id: string
          rater_id: string
          review?: string | null
          stars: number
        }
        Update: {
          created_at?: string
          id?: string
          job_id?: string
          rated_id?: string
          rater_id?: string
          review?: string | null
          stars?: number
        }
        Relationships: [
          {
            foreignKeyName: "ratings_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      transactions: {
        Row: {
          amount: number
          balance_after: number
          created_at: string
          description: string | null
          id: string
          job_id: string | null
          type: string
          user_id: string
        }
        Insert: {
          amount: number
          balance_after: number
          created_at?: string
          description?: string | null
          id?: string
          job_id?: string | null
          type: string
          user_id: string
        }
        Update: {
          amount?: number
          balance_after?: number
          created_at?: string
          description?: string | null
          id?: string
          job_id?: string | null
          type?: string
          user_id?: string
        }
        Relationships: []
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
      verifications: {
        Row: {
          aadhaar_name: string
          aadhaar_number_masked: string
          admin_notes: string | null
          back_image_url: string
          created_at: string
          front_image_url: string
          id: string
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          aadhaar_name?: string
          aadhaar_number_masked?: string
          admin_notes?: string | null
          back_image_url?: string
          created_at?: string
          front_image_url?: string
          id?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          aadhaar_name?: string
          aadhaar_number_masked?: string
          admin_notes?: string | null
          back_image_url?: string
          created_at?: string
          front_image_url?: string
          id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      public_jobs: {
        Row: {
          approx_lat: number | null
          approx_lng: number | null
          bid_count: number
          category: string
          created_at: string
          credit_reward: number
          date_time: string | null
          description: string
          id: string
          images: string[] | null
          location_text: string | null
          poster_avatar_url: string | null
          poster_id: string
          poster_name: string
          poster_rating: number
          poster_verified: boolean
          status: string
          subcategory: string
          title: string
          updated_at: string
          urgency: string
        }
        Relationships: []
      }
      public_profiles: {
        Row: {
          approx_lat: number | null
          approx_lng: number | null
          avatar_url: string | null
          bio: string | null
          categories: string[] | null
          completed_jobs: number
          created_at: string
          experience_level: string | null
          full_name: string
          is_available: boolean
          is_verified: boolean
          neighbourhood: string | null
          portfolio_images: string[] | null
          qualifications: string[] | null
          rating: number
          rating_count: number
          skills: string[] | null
          user_id: string
          work_radius_km: number
        }
        Relationships: []
      }
    }
    Functions: {
      admin_ledger_report: {
        Args: never
        Returns: { balance: number; difference: number; full_name: string; ledger_total: number; user_id: string }[]
      }
      admin_reconcile_ledger: { Args: never; Returns: number }
      admin_resolve_report: {
        Args: { _notes?: string; _report_id: string; _status: string }
        Returns: undefined
      }
      delete_my_account: { Args: never; Returns: Json }
      log_client_error: {
        Args: { _message: string; _path?: string | null; _release?: string | null; _stack?: string | null; _user_agent?: string | null }
        Returns: undefined
      }
      mark_notifications_read: { Args: { _ids?: string[] | null }; Returns: number }
      submit_report: {
        Args: { _details?: string; _reason: string; _target_id: string; _target_type: string }
        Returns: string
      }
      admin_grant_credits: {
        Args: { _amount: number; _reason: string; _user_id: string }
        Returns: number
      }
      admin_refund_escrow: { Args: { _escrow_id: string }; Returns: number }
      admin_release_escrow: { Args: { _escrow_id: string }; Returns: number }
      admin_remove_job: { Args: { _job_id: string }; Returns: number }
      admin_review_verification: {
        Args: { _notes?: string; _status: string; _verification_id: string }
        Returns: undefined
      }
      admin_set_user_suspended: {
        Args: { _suspended: boolean; _user_id: string }
        Returns: undefined
      }
      cancel_job: { Args: { _job_id: string; _reason?: string }; Returns: number }
      complete_job: { Args: { _job_id: string }; Returns: undefined }
      confirm_completion: { Args: { _job_id: string }; Returns: number }
      get_community_stats: { Args: never; Returns: Json }
      is_admin: { Args: never; Returns: boolean }
      mark_job_done: { Args: { _job_id: string }; Returns: undefined }
      place_bid: {
        Args: {
          _job_id: string
          _message: string
          _suggested_credits?: number | null
          _timeline?: string | null
        }
        Returns: string
      }
      post_job: {
        Args: {
          _approx_lat?: number | null
          _approx_lng?: number | null
          _category: string
          _credit_reward: number
          _date_time?: string | null
          _description: string
          _images?: string[]
          _location_text?: string
          _subcategory?: string
          _title: string
          _urgency?: string
        }
        Returns: string
      }
      select_helper: { Args: { _bid_id: string; _job_id: string }; Returns: undefined }
      submit_rating: {
        Args: { _job_id: string; _review?: string; _stars: number }
        Returns: undefined
      }
      submit_verification: {
        Args: {
          _aadhaar_last4: string
          _aadhaar_name: string
          _back_path: string
          _front_path: string
        }
        Returns: undefined
      }
      get_user_role: {
        Args: { _user_id: string }
        Returns: Database["public"]["Enums"]["app_role"]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "help_seeker" | "helper"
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
      app_role: ["admin", "help_seeker", "helper"],
    },
  },
} as const
