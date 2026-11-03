export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.17";
  };
  public: {
    Tables: {
      ai_gateway_access_state: {
        Row: {
          blocked_at: string;
          message: string;
          model: string;
        };
        Insert: {
          blocked_at?: string;
          message: string;
          model: string;
        };
        Update: {
          blocked_at?: string;
          message?: string;
          model?: string;
        };
        Relationships: [];
      };
      alert_deliveries: {
        Row: {
          asset_key: string;
          attempted_at: string | null;
          attempts: number;
          channel: string;
          created_at: string;
          delivered_at: string | null;
          eol_date: string;
          error: string | null;
          id: string;
          owner_id: string;
          product: string;
          status: string;
          subscription_id: string;
          threshold_hit: number;
          version: string;
        };
        Insert: {
          asset_key: string;
          attempted_at?: string | null;
          attempts?: number;
          channel: string;
          created_at?: string;
          delivered_at?: string | null;
          eol_date: string;
          error?: string | null;
          id?: string;
          owner_id: string;
          product: string;
          status?: string;
          subscription_id: string;
          threshold_hit: number;
          version: string;
        };
        Update: {
          asset_key?: string;
          attempted_at?: string | null;
          attempts?: number;
          channel?: string;
          created_at?: string;
          delivered_at?: string | null;
          eol_date?: string;
          error?: string | null;
          id?: string;
          owner_id?: string;
          product?: string;
          status?: string;
          subscription_id?: string;
          threshold_hit?: number;
          version?: string;
        };
        Relationships: [
          {
            foreignKeyName: "alert_deliveries_subscription_id_fkey";
            columns: ["subscription_id"];
            isOneToOne: false;
            referencedRelation: "alert_subscriptions";
            referencedColumns: ["id"];
          },
        ];
      };
      alert_subscriptions: {
        Row: {
          assets: Json;
          channel: string;
          id: string;
          is_active: boolean;
          last_test_at: string | null;
          owner_id: string;
          thresholds: number[];
          updated_at: string;
          webhook_ciphertext: string;
          webhook_host: string;
        };
        Insert: {
          assets?: Json;
          channel?: string;
          id?: string;
          is_active?: boolean;
          last_test_at?: string | null;
          owner_id?: string;
          thresholds?: number[];
          updated_at?: string;
          webhook_ciphertext: string;
          webhook_host: string;
        };
        Update: {
          assets?: Json;
          channel?: string;
          id?: string;
          is_active?: boolean;
          last_test_at?: string | null;
          owner_id?: string;
          thresholds?: number[];
          updated_at?: string;
          webhook_ciphertext?: string;
          webhook_host?: string;
        };
        Relationships: [];
      };
      backup_20261005_products: {
        Row: {
          category: string | null;
          created_at: string | null;
          description: string | null;
          homepage_url: string | null;
          id: number | null;
          name: string | null;
          slug: string | null;
          source_id: number | null;
          updated_at: string | null;
          vendor: string | null;
        };
        Insert: {
          category?: string | null;
          created_at?: string | null;
          description?: string | null;
          homepage_url?: string | null;
          id?: number | null;
          name?: string | null;
          slug?: string | null;
          source_id?: number | null;
          updated_at?: string | null;
          vendor?: string | null;
        };
        Update: {
          category?: string | null;
          created_at?: string | null;
          description?: string | null;
          homepage_url?: string | null;
          id?: number | null;
          name?: string | null;
          slug?: string | null;
          source_id?: number | null;
          updated_at?: string | null;
          vendor?: string | null;
        };
        Relationships: [];
      };
      backup_20261005_provenance_records: {
        Row: {
          confidence_score: number | null;
          entity_id: number | null;
          entity_type: string | null;
          fetched_at: string | null;
          id: number | null;
          license: string | null;
          notes: string | null;
          source_name: string | null;
          source_url: string | null;
        };
        Insert: {
          confidence_score?: number | null;
          entity_id?: number | null;
          entity_type?: string | null;
          fetched_at?: string | null;
          id?: number | null;
          license?: string | null;
          notes?: string | null;
          source_name?: string | null;
          source_url?: string | null;
        };
        Update: {
          confidence_score?: number | null;
          entity_id?: number | null;
          entity_type?: string | null;
          fetched_at?: string | null;
          id?: number | null;
          license?: string | null;
          notes?: string | null;
          source_name?: string | null;
          source_url?: string | null;
        };
        Relationships: [];
      };
      backup_20261005_release_cycles: {
        Row: {
          created_at: string | null;
          cycle: string | null;
          eol_date: string | null;
          id: number | null;
          latest_release_date: string | null;
          latest_version: string | null;
          product_id: number | null;
          release_date: string | null;
          status: Database["public"]["Enums"]["lifecycle_status"] | null;
          support_end: string | null;
        };
        Insert: {
          created_at?: string | null;
          cycle?: string | null;
          eol_date?: string | null;
          id?: number | null;
          latest_release_date?: string | null;
          latest_version?: string | null;
          product_id?: number | null;
          release_date?: string | null;
          status?: Database["public"]["Enums"]["lifecycle_status"] | null;
          support_end?: string | null;
        };
        Update: {
          created_at?: string | null;
          cycle?: string | null;
          eol_date?: string | null;
          id?: number | null;
          latest_release_date?: string | null;
          latest_version?: string | null;
          product_id?: number | null;
          release_date?: string | null;
          status?: Database["public"]["Enums"]["lifecycle_status"] | null;
          support_end?: string | null;
        };
        Relationships: [];
      };
      data_sources: {
        Row: {
          category: string;
          created_at: string;
          description: string;
          id: number;
          last_synced_at: string | null;
          license: string | null;
          name: string;
          source_url: string | null;
        };
        Insert: {
          category: string;
          created_at?: string;
          description?: string;
          id?: number;
          last_synced_at?: string | null;
          license?: string | null;
          name: string;
          source_url?: string | null;
        };
        Update: {
          category?: string;
          created_at?: string;
          description?: string;
          id?: number;
          last_synced_at?: string | null;
          license?: string | null;
          name?: string;
          source_url?: string | null;
        };
        Relationships: [];
      };
      environment_inventories: {
        Row: {
          business_owner: string | null;
          created_at: string;
          environment: string;
          eol_date: string | null;
          id: number;
          installed_version: string;
          migration_status: string;
          owner_id: string;
          product_name: string;
          risk_status: Database["public"]["Enums"]["lifecycle_status"];
          updated_at: string;
        };
        Insert: {
          business_owner?: string | null;
          created_at?: string;
          environment: string;
          eol_date?: string | null;
          id?: number;
          installed_version: string;
          migration_status?: string;
          owner_id: string;
          product_name: string;
          risk_status?: Database["public"]["Enums"]["lifecycle_status"];
          updated_at?: string;
        };
        Update: {
          business_owner?: string | null;
          created_at?: string;
          environment?: string;
          eol_date?: string | null;
          id?: number;
          installed_version?: string;
          migration_status?: string;
          owner_id?: string;
          product_name?: string;
          risk_status?: Database["public"]["Enums"]["lifecycle_status"];
          updated_at?: string;
        };
        Relationships: [];
      };
      fleets: {
        Row: {
          created_at: string;
          description: string;
          environment_tag: "production" | "staging" | "development" | "core" | "custom";
          environments: Json;
          id: string;
          name: string;
          owner_id: string;
          source_type: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          description?: string;
          environment_tag?: "production" | "staging" | "development" | "core" | "custom";
          environments?: Json;
          id?: string;
          name: string;
          owner_id?: string;
          source_type?: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          description?: string;
          environment_tag?: "production" | "staging" | "development" | "core" | "custom";
          environments?: Json;
          id?: string;
          name?: string;
          owner_id?: string;
          source_type?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      inventory_action_status: {
        Row: {
          asset_key: string;
          owner_id: string;
          status: string;
          updated_at: string;
        };
        Insert: {
          asset_key: string;
          owner_id?: string;
          status?: string;
          updated_at?: string;
        };
        Update: {
          asset_key?: string;
          owner_id?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      products: {
        Row: {
          category: string;
          created_at: string;
          description: string;
          homepage_url: string | null;
          id: number;
          name: string;
          slug: string;
          source_id: number | null;
          updated_at: string;
          vendor: string;
        };
        Insert: {
          category?: string;
          created_at?: string;
          description?: string;
          homepage_url?: string | null;
          id?: number;
          name: string;
          slug: string;
          source_id?: number | null;
          updated_at?: string;
          vendor?: string;
        };
        Update: {
          category?: string;
          created_at?: string;
          description?: string;
          homepage_url?: string | null;
          id?: number;
          name?: string;
          slug?: string;
          source_id?: number | null;
          updated_at?: string;
          vendor?: string;
        };
        Relationships: [
          {
            foreignKeyName: "products_source_id_fkey";
            columns: ["source_id"];
            isOneToOne: false;
            referencedRelation: "data_sources";
            referencedColumns: ["id"];
          },
        ];
      };
      provenance_records: {
        Row: {
          confidence_score: number;
          entity_id: number;
          entity_type: string;
          fetched_at: string;
          id: number;
          license: string | null;
          notes: string;
          source_name: string;
          source_url: string | null;
        };
        Insert: {
          confidence_score?: number;
          entity_id: number;
          entity_type: string;
          fetched_at?: string;
          id?: number;
          license?: string | null;
          notes?: string;
          source_name: string;
          source_url?: string | null;
        };
        Update: {
          confidence_score?: number;
          entity_id?: number;
          entity_type?: string;
          fetched_at?: string;
          id?: number;
          license?: string | null;
          notes?: string;
          source_name?: string;
          source_url?: string | null;
        };
        Relationships: [];
      };
      release_cycles: {
        Row: {
          created_at: string;
          cycle: string;
          eol_date: string | null;
          id: number;
          latest_release_date: string | null;
          latest_version: string | null;
          product_id: number;
          release_date: string | null;
          status: Database["public"]["Enums"]["lifecycle_status"];
          support_end: string | null;
        };
        Insert: {
          created_at?: string;
          cycle: string;
          eol_date?: string | null;
          id?: number;
          latest_release_date?: string | null;
          latest_version?: string | null;
          product_id: number;
          release_date?: string | null;
          status?: Database["public"]["Enums"]["lifecycle_status"];
          support_end?: string | null;
        };
        Update: {
          created_at?: string;
          cycle?: string;
          eol_date?: string | null;
          id?: number;
          latest_release_date?: string | null;
          latest_version?: string | null;
          product_id?: number;
          release_date?: string | null;
          status?: Database["public"]["Enums"]["lifecycle_status"];
          support_end?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "release_cycles_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      user_roles: {
        Row: {
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Insert: {
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Update: {
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      claim_alert_test: { Args: never; Returns: boolean };
      claim_eol_alerts: {
        Args: never;
        Returns: {
          channel: string;
          delivery_id: string;
          eol_date: string;
          product: string;
          version: string;
          webhook_ciphertext: string;
        }[];
      };
      get_provenance_sources: {
        Args: never;
        Returns: {
          count: number;
          source_name: string;
        }[];
      };
      has_role:
        | {
            Args: {
              _role: Database["public"]["Enums"]["app_role"];
              _user_id: string;
            };
            Returns: boolean;
          }
        | { Args: { _role: string; _user_id: string }; Returns: boolean };
    };
    Enums: {
      app_role: "admin" | "user";
      lifecycle_status: "supported" | "approaching_eol" | "end_of_life";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user"],
      lifecycle_status: ["supported", "approaching_eol", "end_of_life"],
    },
  },
} as const;
