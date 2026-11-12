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
      app_settings: {
        Row: {
          description: string
          key: string
          updated_at: string
          value: Json
        }
        Insert: {
          description: string
          key: string
          updated_at?: string
          value: Json
        }
        Update: {
          description?: string
          key?: string
          updated_at?: string
          value?: Json
        }
        Relationships: []
      }
      audit_log: {
        Row: {
          actor_email: string | null
          actor_id: string | null
          actor_role: Database["public"]["Enums"]["user_role"] | null
          audit_id: number
          changed_keys: string[] | null
          new_data: Json | null
          occurred_at: string
          old_data: Json | null
          operation: string
          record_id: string
          table_name: string
        }
        Insert: {
          actor_email?: string | null
          actor_id?: string | null
          actor_role?: Database["public"]["Enums"]["user_role"] | null
          audit_id?: never
          changed_keys?: string[] | null
          new_data?: Json | null
          occurred_at?: string
          old_data?: Json | null
          operation: string
          record_id: string
          table_name: string
        }
        Update: {
          actor_email?: string | null
          actor_id?: string | null
          actor_role?: Database["public"]["Enums"]["user_role"] | null
          audit_id?: never
          changed_keys?: string[] | null
          new_data?: Json | null
          occurred_at?: string
          old_data?: Json | null
          operation?: string
          record_id?: string
          table_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          category_id: number
          created_at: string
          description: string | null
          is_active: boolean
          is_sensitive: boolean
          label: string
        }
        Insert: {
          category_id?: never
          created_at?: string
          description?: string | null
          is_active?: boolean
          is_sensitive?: boolean
          label: string
        }
        Update: {
          category_id?: never
          created_at?: string
          description?: string | null
          is_active?: boolean
          is_sensitive?: boolean
          label?: string
        }
        Relationships: []
      }
      delivery_disputes: {
        Row: {
          dispute_id: number
          object_id: string
          opened_at: string
          opened_by: string
          reason: string
          resolution_note: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: Database["public"]["Enums"]["delivery_dispute_status"]
        }
        Insert: {
          dispute_id?: never
          object_id: string
          opened_at?: string
          opened_by: string
          reason: string
          resolution_note?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: Database["public"]["Enums"]["delivery_dispute_status"]
        }
        Update: {
          dispute_id?: never
          object_id?: string
          opened_at?: string
          opened_by?: string
          reason?: string
          resolution_note?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: Database["public"]["Enums"]["delivery_dispute_status"]
        }
        Relationships: [
          {
            foreignKeyName: "delivery_disputes_object_id_fkey"
            columns: ["object_id"]
            isOneToOne: false
            referencedRelation: "objects"
            referencedColumns: ["object_id"]
          },
          {
            foreignKeyName: "delivery_disputes_object_id_fkey"
            columns: ["object_id"]
            isOneToOne: false
            referencedRelation: "objects_public"
            referencedColumns: ["object_id"]
          },
          {
            foreignKeyName: "delivery_disputes_object_id_fkey"
            columns: ["object_id"]
            isOneToOne: false
            referencedRelation: "objects_returned"
            referencedColumns: ["object_id"]
          },
          {
            foreignKeyName: "delivery_disputes_object_id_fkey"
            columns: ["object_id"]
            isOneToOne: false
            referencedRelation: "recent_returned_objects"
            referencedColumns: ["object_id"]
          },
          {
            foreignKeyName: "delivery_disputes_opened_by_fkey"
            columns: ["opened_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delivery_disputes_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      locations: {
        Row: {
          building: string
          campus: string
          created_at: string
          description: string | null
          floor: string | null
          is_active: boolean
          location_id: number
          room: string | null
        }
        Insert: {
          building: string
          campus: string
          created_at?: string
          description?: string | null
          floor?: string | null
          is_active?: boolean
          location_id?: never
          room?: string | null
        }
        Update: {
          building?: string
          campus?: string
          created_at?: string
          description?: string | null
          floor?: string | null
          is_active?: boolean
          location_id?: never
          room?: string | null
        }
        Relationships: []
      }
      object_photos: {
        Row: {
          created_at: string
          height: number
          object_id: string
          photo_id: string
          purged_at: string | null
          sort_order: number
          storage_path: string
          uploaded_by: string
          width: number
        }
        Insert: {
          created_at?: string
          height: number
          object_id: string
          photo_id?: string
          purged_at?: string | null
          sort_order?: number
          storage_path: string
          uploaded_by: string
          width: number
        }
        Update: {
          created_at?: string
          height?: number
          object_id?: string
          photo_id?: string
          purged_at?: string | null
          sort_order?: number
          storage_path?: string
          uploaded_by?: string
          width?: number
        }
        Relationships: [
          {
            foreignKeyName: "object_photos_object_id_fkey"
            columns: ["object_id"]
            isOneToOne: false
            referencedRelation: "objects"
            referencedColumns: ["object_id"]
          },
          {
            foreignKeyName: "object_photos_object_id_fkey"
            columns: ["object_id"]
            isOneToOne: false
            referencedRelation: "objects_public"
            referencedColumns: ["object_id"]
          },
          {
            foreignKeyName: "object_photos_object_id_fkey"
            columns: ["object_id"]
            isOneToOne: false
            referencedRelation: "objects_returned"
            referencedColumns: ["object_id"]
          },
          {
            foreignKeyName: "object_photos_object_id_fkey"
            columns: ["object_id"]
            isOneToOne: false
            referencedRelation: "recent_returned_objects"
            referencedColumns: ["object_id"]
          },
          {
            foreignKeyName: "object_photos_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      objects: {
        Row: {
          brand: string | null
          category_id: number
          color: string | null
          concluded_at: string | null
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          description: string
          event_date: string
          handover_note: string | null
          found_location: string
          current_location: string
          location_id: number | null
          model: string | null
          object_id: string
          observations: string | null
          reported_by: string
          returned_by: string | null
          returned_to: string | null
          search_vector: unknown
          status: Database["public"]["Enums"]["object_status"]
          title: string
          updated_at: string
        }
        Insert: {
          brand?: string | null
          category_id: number
          color?: string | null
          concluded_at?: string | null
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          description: string
          event_date: string
          handover_note?: string | null
          found_location: string
          current_location: string
          location_id: number | null
          model?: string | null
          object_id?: string
          observations?: string | null
          reported_by: string
          returned_by?: string | null
          returned_to?: string | null
          search_vector?: unknown
          status?: Database["public"]["Enums"]["object_status"]
          title: string
          updated_at?: string
        }
        Update: {
          brand?: string | null
          category_id?: number
          color?: string | null
          concluded_at?: string | null
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string
          event_date?: string
          handover_note?: string | null
          found_location?: string
          current_location?: string
          location_id?: number | null
          model?: string | null
          object_id?: string
          observations?: string | null
          reported_by?: string
          returned_by?: string | null
          returned_to?: string | null
          search_vector?: unknown
          status?: Database["public"]["Enums"]["object_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "objects_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["category_id"]
          },
          {
            foreignKeyName: "objects_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "objects_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "objects_reported_by_fkey"
            columns: ["reported_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "objects_returned_by_fkey"
            columns: ["returned_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ownership_verification_attempts: {
        Row: {
          attempt_id: number
          attempted_by: string
          claimant: string
          claimant_answer: string
          created_at: string
          object_id: string
          result: Database["public"]["Enums"]["verification_result"]
        }
        Insert: {
          attempt_id?: never
          attempted_by: string
          claimant: string
          claimant_answer: string
          created_at?: string
          object_id: string
          result: Database["public"]["Enums"]["verification_result"]
        }
        Update: {
          attempt_id?: never
          attempted_by?: string
          claimant?: string
          claimant_answer?: string
          created_at?: string
          object_id?: string
          result?: Database["public"]["Enums"]["verification_result"]
        }
        Relationships: [
          {
            foreignKeyName: "ownership_verification_attempts_attempted_by_fkey"
            columns: ["attempted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ownership_verification_attempts_object_id_fkey"
            columns: ["object_id"]
            isOneToOne: false
            referencedRelation: "objects"
            referencedColumns: ["object_id"]
          },
          {
            foreignKeyName: "ownership_verification_attempts_object_id_fkey"
            columns: ["object_id"]
            isOneToOne: false
            referencedRelation: "objects_public"
            referencedColumns: ["object_id"]
          },
          {
            foreignKeyName: "ownership_verification_attempts_object_id_fkey"
            columns: ["object_id"]
            isOneToOne: false
            referencedRelation: "objects_returned"
            referencedColumns: ["object_id"]
          },
          {
            foreignKeyName: "ownership_verification_attempts_object_id_fkey"
            columns: ["object_id"]
            isOneToOne: false
            referencedRelation: "recent_returned_objects"
            referencedColumns: ["object_id"]
          },
        ]
      }
      profiles: {
        Row: {
          affiliation: Database["public"]["Enums"]["affiliation"]
          created_at: string
          display_name: string
          email: string
          entra_oid: string | null
          first_name: string | null
          id: string
          last_name: string | null
          role: Database["public"]["Enums"]["user_role"]
          student_id: string | null
          upn: string | null
        }
        Insert: {
          affiliation?: Database["public"]["Enums"]["affiliation"]
          created_at?: string
          display_name: string
          email: string
          entra_oid?: string | null
          first_name?: string | null
          id: string
          last_name?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          student_id?: string | null
          upn?: string | null
        }
        Update: {
          affiliation?: Database["public"]["Enums"]["affiliation"]
          created_at?: string
          display_name?: string
          email?: string
          entra_oid?: string | null
          first_name?: string | null
          id?: string
          last_name?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          student_id?: string | null
          upn?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      object_photos_public: {
        Row: {
          height: number | null
          object_id: string | null
          photo_id: string | null
          sort_order: number | null
          storage_path: string | null
          width: number | null
        }
        Relationships: [
          {
            foreignKeyName: "object_photos_object_id_fkey"
            columns: ["object_id"]
            isOneToOne: false
            referencedRelation: "objects"
            referencedColumns: ["object_id"]
          },
          {
            foreignKeyName: "object_photos_object_id_fkey"
            columns: ["object_id"]
            isOneToOne: false
            referencedRelation: "objects_public"
            referencedColumns: ["object_id"]
          },
          {
            foreignKeyName: "object_photos_object_id_fkey"
            columns: ["object_id"]
            isOneToOne: false
            referencedRelation: "objects_returned"
            referencedColumns: ["object_id"]
          },
          {
            foreignKeyName: "object_photos_object_id_fkey"
            columns: ["object_id"]
            isOneToOne: false
            referencedRelation: "recent_returned_objects"
            referencedColumns: ["object_id"]
          },
        ]
      }
      objects_public: {
        Row: {
          brand: string | null
          building: string | null
          campus: string | null
          category_id: number | null
          category_label: string | null
          color: string | null
          created_at: string | null
          description: string | null
          event_date: string | null
          is_mine: boolean | null
          is_sensitive: boolean | null
          found_location: string | null
          current_location: string | null
          location_id: number | null
          model: string | null
          object_id: string | null
          status: Database["public"]["Enums"]["object_status"] | null
          title: string | null
        }
        Relationships: [
          {
            foreignKeyName: "objects_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["category_id"]
          },
          {
            foreignKeyName: "objects_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["location_id"]
          },
        ]
      }
      objects_returned: {
        Row: {
          brand: string | null
          building: string | null
          campus: string | null
          category_id: number | null
          category_label: string | null
          color: string | null
          concluded_at: string | null
          description: string | null
          event_date: string | null
          handover_note: string | null
          found_location: string | null
          current_location: string | null
          location_id: number | null
          model: string | null
          object_id: string | null
          returned_to: string | null
          title: string | null
        }
        Relationships: [
          {
            foreignKeyName: "objects_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["category_id"]
          },
          {
            foreignKeyName: "objects_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["location_id"]
          },
        ]
      }
      recent_returned_objects: {
        Row: {
          brand: string | null
          building: string | null
          campus: string | null
          can_dispute: boolean | null
          category_id: number | null
          category_label: string | null
          color: string | null
          concluded_at: string | null
          description: string | null
          dispute_deadline: string | null
          event_date: string | null
          is_sensitive: boolean | null
          found_location: string | null
          current_location: string | null
          location_id: number | null
          model: string | null
          object_id: string | null
          title: string | null
        }
        Relationships: [
          {
            foreignKeyName: "objects_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["category_id"]
          },
          {
            foreignKeyName: "objects_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["location_id"]
          },
        ]
      }
    }
    Functions: {
      begin_system_task: { Args: never; Returns: undefined }
      close_stale_reports: { Args: { p_stale_days?: number }; Returns: number }
      current_role_of: {
        Args: never
        Returns: Database["public"]["Enums"]["user_role"]
      }
      get_or_create_profile: {
        Args: never
        Returns: {
          affiliation: Database["public"]["Enums"]["affiliation"]
          created_at: string
          display_name: string
          email: string
          entra_oid: string | null
          first_name: string | null
          id: string
          last_name: string | null
          role: Database["public"]["Enums"]["user_role"]
          student_id: string | null
          upn: string | null
        }
        SetofOptions: {
          from: "*"
          to: "profiles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      is_admin: { Args: never; Returns: boolean }
      is_operator: { Args: never; Returns: boolean }
      is_system_task: { Args: never; Returns: boolean }
      find_potential_matches: {
        Args: { p_limit?: number; p_object_id: string }
        Returns: {
          object_id: string
          title: string
          building: string
          event_date: string
          score: number
        }[]
      }
      mark_object_returned: {
        Args: { p_note: string; p_object_id: string; p_recipient: string }
        Returns: {
          brand: string | null
          category_id: number
          color: string | null
          concluded_at: string | null
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          description: string
          event_date: string
          handover_note: string | null
          found_location: string
          current_location: string
          location_id: number | null
          model: string | null
          object_id: string
          observations: string | null
          reported_by: string
          returned_by: string | null
          returned_to: string | null
          search_vector: unknown
          status: Database["public"]["Enums"]["object_status"]
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "objects"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      open_delivery_dispute: {
        Args: { p_object_id: string; p_reason: string }
        Returns: number
      }
      photos_pending_purge: {
        Args: { p_retention_days?: number }
        Returns: {
          photo_id: string
          storage_path: string
        }[]
      }
      provision_profile: {
        Args: { u: unknown }
        Returns: {
          affiliation: Database["public"]["Enums"]["affiliation"]
          created_at: string
          display_name: string
          email: string
          entra_oid: string | null
          first_name: string | null
          id: string
          last_name: string | null
          role: Database["public"]["Enums"]["user_role"]
          student_id: string | null
          upn: string | null
        }
        SetofOptions: {
          from: "users"
          to: "profiles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      register_ownership_verification: {
        Args: {
          p_claimant: string
          p_claimant_answer: string
          p_object_id: string
          p_result: Database["public"]["Enums"]["verification_result"]
        }
        Returns: number
      }
      resolve_delivery_dispute: {
        Args: { p_dispute_id: number; p_resolution_note: string }
        Returns: undefined
      }
      setting_int: {
        Args: { p_default: number; p_key: string }
        Returns: number
      }
      show_limit: { Args: never; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
      storage_path_object_id: { Args: { path: string }; Returns: string }
    }
    Enums: {
      affiliation: "student" | "employee"
      delivery_dispute_status: "open" | "resolved"
      object_status:
        | "available"
        | "claimed"
        | "awaiting_verification"
        | "returned"
        | "closed"
        | "cancelled"
      user_role: "member" | "operator" | "admin"
      verification_result: "failed" | "passed"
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
    Enums: {
      affiliation: ["student", "employee"],
      delivery_dispute_status: ["open", "resolved"],
      object_status: [
        "available",
        "claimed",
        "awaiting_verification",
        "returned",
        "closed",
        "cancelled",
      ],
      user_role: ["member", "operator", "admin"],
      verification_result: ["failed", "passed"],
    },
  },
} as const
