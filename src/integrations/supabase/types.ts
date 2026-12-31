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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      availability: {
        Row: {
          band_id: string
          day: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          band_id: string
          day: string
          status: string
          updated_at?: string
          user_id: string
        }
        Update: {
          band_id?: string
          day?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "availability_band_id_fkey"
            columns: ["band_id"]
            isOneToOne: false
            referencedRelation: "bands"
            referencedColumns: ["id"]
          },
        ]
      }
      band_events: {
        Row: {
          band_id: string
          created_at: string
          created_by: string
          day: string
          id: string
          kind: string
          start_time: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          band_id: string
          created_at?: string
          created_by?: string
          day: string
          id?: string
          kind: string
          start_time?: string | null
          title: string
        }
        Update: {
          band_id?: string
          created_at?: string
          created_by?: string
          day?: string
          id?: string
          kind?: string
          start_time?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "band_events_band_id_fkey"
            columns: ["band_id"]
            isOneToOne: false
            referencedRelation: "bands"
            referencedColumns: ["id"]
          },
        ]
      }
      band_ledger: {
        Row: {
          amount_cents: number
          band_id: string
          category: string
          created_at: string
          created_by: string
          entry_date: string
          id: string
          kind: string
          note: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          band_id: string
          category: string
          created_at?: string
          created_by?: string
          entry_date?: string
          id?: string
          kind: string
          note?: string | null
        }
        Update: {
          amount_cents?: number
          band_id?: string
          category?: string
          created_at?: string
          created_by?: string
          entry_date?: string
          id?: string
          kind?: string
          note?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "band_ledger_band_id_fkey"
            columns: ["band_id"]
            isOneToOne: false
            referencedRelation: "bands"
            referencedColumns: ["id"]
          },
        ]
      }
      band_members: {
        Row: {
          band_id: string
          display_name: string
          joined_at: string
          remind_day_before: boolean
          remind_day_before_minutes: number
          remind_practices: boolean
          remind_same_day: boolean
          remind_same_day_minutes: number
          remind_shows: boolean
          selected_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          band_id: string
          display_name: string
          joined_at?: string
          remind_day_before?: boolean
          remind_day_before_minutes?: number
          remind_practices?: boolean
          remind_same_day?: boolean
          remind_same_day_minutes?: number
          remind_shows?: boolean
          selected_at?: string
          user_id: string
        }
        Update: {
          band_id?: string
          display_name?: string
          joined_at?: string
          remind_day_before?: boolean
          remind_day_before_minutes?: number
          remind_practices?: boolean
          remind_same_day?: boolean
          remind_same_day_minutes?: number
          remind_shows?: boolean
          selected_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "band_members_band_id_fkey"
            columns: ["band_id"]
            isOneToOne: false
            referencedRelation: "bands"
            referencedColumns: ["id"]
          },
        ]
      }
      band_payouts: {
        Row: {
          band_id: string
          checked_at: string | null
          created_at: string
          ready: boolean
          started_by: string
          stripe_account_id: string
          time_zone: string
        }
        ComputedFields: never
        Insert: {
          band_id: string
          checked_at?: string | null
          created_at?: string
          ready?: boolean
          started_by: string
          stripe_account_id: string
          time_zone?: string
        }
        Update: {
          band_id?: string
          checked_at?: string | null
          created_at?: string
          ready?: boolean
          started_by?: string
          stripe_account_id?: string
          time_zone?: string
        }
        Relationships: [
          {
            foreignKeyName: "band_payouts_band_id_fkey"
            columns: ["band_id"]
            isOneToOne: true
            referencedRelation: "bands"
            referencedColumns: ["id"]
          },
        ]
      }
      band_tip_pages: {
        Row: {
          amounts_cents: number[]
          band_id: string
          created_at: string
          links: NonNullable<Json>
          slug: string
          thank_you: string | null
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          amounts_cents?: number[]
          band_id: string
          created_at?: string
          links?: NonNullable<Json>
          slug: string
          thank_you?: string | null
          updated_at?: string
          updated_by?: string
        }
        Update: {
          amounts_cents?: number[]
          band_id?: string
          created_at?: string
          links?: NonNullable<Json>
          slug?: string
          thank_you?: string | null
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "band_tip_pages_band_id_fkey"
            columns: ["band_id"]
            isOneToOne: true
            referencedRelation: "bands"
            referencedColumns: ["id"]
          },
        ]
      }
      band_tips: {
        Row: {
          amount_cents: number
          band_id: string
          created_at: string
          paid_at: string
          stripe_session_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          band_id: string
          created_at?: string
          paid_at: string
          stripe_session_id: string
        }
        Update: {
          amount_cents?: number
          band_id?: string
          created_at?: string
          paid_at?: string
          stripe_session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "band_tips_band_id_fkey"
            columns: ["band_id"]
            isOneToOne: false
            referencedRelation: "bands"
            referencedColumns: ["id"]
          },
        ]
      }
      bands: {
        Row: {
          created_at: string
          created_by: string
          id: string
          invite_code: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          invite_code: string
          name: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          invite_code?: string
          name?: string
        }
        Relationships: []
      }
      day_notes: {
        Row: {
          band_id: string
          body: string
          created_at: string
          day: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          band_id: string
          body: string
          created_at?: string
          day: string
          id?: string
          user_id?: string
        }
        Update: {
          band_id?: string
          body?: string
          created_at?: string
          day?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "day_notes_band_id_fkey"
            columns: ["band_id"]
            isOneToOne: false
            referencedRelation: "bands"
            referencedColumns: ["id"]
          },
        ]
      }
      media_items: {
        Row: {
          band_id: string
          body: string | null
          created_at: string
          created_by: string
          file_path: string | null
          id: string
          kind: string
          mime: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          band_id: string
          body?: string | null
          created_at?: string
          created_by?: string
          file_path?: string | null
          id?: string
          kind: string
          mime?: string | null
          title: string
        }
        Update: {
          band_id?: string
          body?: string | null
          created_at?: string
          created_by?: string
          file_path?: string | null
          id?: string
          kind?: string
          mime?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "media_items_band_id_fkey"
            columns: ["band_id"]
            isOneToOne: false
            referencedRelation: "bands"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          time_zone: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          time_zone: string
          updated_at?: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          time_zone?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      reminder_sends: {
        Row: {
          event_id: string
          moment: string
          sent_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          event_id: string
          moment: string
          sent_at?: string
          user_id: string
        }
        Update: {
          event_id?: string
          moment?: string
          sent_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reminder_sends_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "band_events"
            referencedColumns: ["id"]
          },
        ]
      }
      song_demos: {
        Row: {
          band_id: string
          created_at: string
          created_by: string
          file_path: string
          id: string
          mime: string
          song_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          band_id: string
          created_at?: string
          created_by?: string
          file_path: string
          id?: string
          mime: string
          song_id: string
          title: string
        }
        Update: {
          band_id?: string
          created_at?: string
          created_by?: string
          file_path?: string
          id?: string
          mime?: string
          song_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "song_demos_band_id_fkey"
            columns: ["band_id"]
            isOneToOne: false
            referencedRelation: "bands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "song_demos_song_id_fkey"
            columns: ["song_id"]
            isOneToOne: false
            referencedRelation: "songs"
            referencedColumns: ["id"]
          },
        ]
      }
      song_splits: {
        Row: {
          band_id: string
          created_at: string
          finished_at: string | null
          id: string
          song_id: string | null
          started_by: string
          status: string
        }
        ComputedFields: never
        Insert: {
          band_id: string
          created_at?: string
          finished_at?: string | null
          id?: string
          song_id?: string | null
          started_by: string
          status?: string
        }
        Update: {
          band_id?: string
          created_at?: string
          finished_at?: string | null
          id?: string
          song_id?: string | null
          started_by?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "song_splits_band_id_fkey"
            columns: ["band_id"]
            isOneToOne: false
            referencedRelation: "bands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "song_splits_song_id_fkey"
            columns: ["song_id"]
            isOneToOne: false
            referencedRelation: "songs"
            referencedColumns: ["id"]
          },
        ]
      }
      songs: {
        Row: {
          analyzed_at: string | null
          arrangement_notes: string | null
          band_id: string
          bpm: number | null
          capo: number | null
          click_path: string | null
          created_at: string
          duration_seconds: number | null
          file_path: string
          id: string
          key_changes: NonNullable<Json>
          lyrics: string | null
          mime: string
          song_key: string | null
          stem_error: string | null
          stem_job_id: string | null
          stem_status: string
          stems_ready_at: string | null
          tempo_map: NonNullable<Json>
          time_signature: string | null
          title: string
          tuning: string | null
          uploaded_by: string
        }
        ComputedFields: never
        Insert: {
          analyzed_at?: string | null
          arrangement_notes?: string | null
          band_id: string
          bpm?: number | null
          capo?: number | null
          click_path?: string | null
          created_at?: string
          duration_seconds?: number | null
          file_path: string
          id?: string
          key_changes?: NonNullable<Json>
          lyrics?: string | null
          mime: string
          song_key?: string | null
          stem_error?: string | null
          stem_job_id?: string | null
          stem_status?: string
          stems_ready_at?: string | null
          tempo_map?: NonNullable<Json>
          time_signature?: string | null
          title: string
          tuning?: string | null
          uploaded_by?: string
        }
        Update: {
          analyzed_at?: string | null
          arrangement_notes?: string | null
          band_id?: string
          bpm?: number | null
          capo?: number | null
          click_path?: string | null
          created_at?: string
          duration_seconds?: number | null
          file_path?: string
          id?: string
          key_changes?: NonNullable<Json>
          lyrics?: string | null
          mime?: string
          song_key?: string | null
          stem_error?: string | null
          stem_job_id?: string | null
          stem_status?: string
          stems_ready_at?: string | null
          tempo_map?: NonNullable<Json>
          time_signature?: string | null
          title?: string
          tuning?: string | null
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "songs_band_id_fkey"
            columns: ["band_id"]
            isOneToOne: false
            referencedRelation: "bands"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      create_band: {
        Args: { band_name: string; member_name: string }
        Returns: string
      }
      join_band: {
        Args: { code: string; member_name: string }
        Returns: string
      }
      ledger_totals: {
        Args: { _band: string; _from: string; _to: string }
        Returns: Json
      }
      public_tip_page: { Args: { _slug: string }; Returns: Json }
      record_tip: {
        Args: {
          _amount: number
          _band: string
          _paid: string
          _session: string
        }
        Returns: boolean
      }
      split_allowance: {
        Args: { _band: string }
        Returns: {
          all_limit: number
          all_used: number
          band_limit: number
          band_used: number
        }[]
      }
      start_song_split: { Args: { _song: string }; Returns: Json }
      user_band_ids: { Args: Record<PropertyKey, never>; Returns: string[] }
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
