// Hand-written stub matching the shape `supabase gen types typescript` produces.
// Once the Supabase project exists, regenerate this file for real and delete this note:
//   npx supabase gen types typescript --project-id <ref> > types/database.types.ts

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      organizations: {
        Row: {
          id: string;
          name: string;
          slug: string;
          location: string | null;
          country: string | null;
          contact_email: string | null;
          applicant_data_retention_days: number | null;
          legal_controller_name: string | null;
          legal_controller_address: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          location?: string | null;
          country?: string | null;
          contact_email?: string | null;
          applicant_data_retention_days?: number | null;
          legal_controller_name?: string | null;
          legal_controller_address?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["organizations"]["Insert"]>;
        Relationships: [];
      };
      org_members: {
        Row: {
          id: string;
          org_id: string;
          user_id: string | null;
          email: string | null;
          invited_email: string | null;
          invite_token: string | null;
          role: "owner" | "admin" | "staff";
          status: "pending" | "active" | "removed";
          full_name: string | null;
          phone: string | null;
          nationality: string | null;
          dietary_restrictions: string | null;
          allergies: string | null;
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          user_id?: string | null;
          email?: string | null;
          invited_email?: string | null;
          invite_token?: string | null;
          role: "owner" | "admin" | "staff";
          status?: "pending" | "active" | "removed";
          full_name?: string | null;
          phone?: string | null;
          nationality?: string | null;
          dietary_restrictions?: string | null;
          allergies?: string | null;
          notes?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["org_members"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "org_members_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      exchanges: {
        Row: {
          id: string;
          org_id: string;
          name: string;
          location: string | null;
          country: string | null;
          start_date: string;
          end_date: string;
          timezone: string;
          status: "draft" | "active" | "completed" | "archived";
          settings: Json;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          name: string;
          location?: string | null;
          country?: string | null;
          start_date: string;
          end_date: string;
          timezone?: string;
          status?: "draft" | "active" | "completed" | "archived";
          settings?: Json;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["exchanges"]["Insert"]>;
        Relationships: [];
      };
      participants: {
        Row: {
          id: string;
          org_id: string;
          exchange_id: string;
          full_name: string;
          country: string | null;
          email: string | null;
          phone: string | null;
          role: "participant" | "group_leader" | "staff_observer";
          arrival_at: string | null;
          departure_at: string | null;
          notes: string | null;
          staff_notes: string | null;
          custom_fields: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          exchange_id: string;
          full_name: string;
          country?: string | null;
          email?: string | null;
          phone?: string | null;
          role?: "participant" | "group_leader" | "staff_observer";
          arrival_at?: string | null;
          departure_at?: string | null;
          notes?: string | null;
          staff_notes?: string | null;
          custom_fields?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["participants"]["Insert"]>;
        Relationships: [];
      };
      rooms: {
        Row: {
          id: string;
          org_id: string;
          exchange_id: string;
          name: string;
          capacity: number | null;
          notes: string | null;
          sort_order: number;
          floor_label: string;
          pos_x: number;
          pos_y: number;
          width: number;
          height: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          exchange_id: string;
          name: string;
          capacity?: number | null;
          notes?: string | null;
          sort_order?: number;
          floor_label?: string;
          pos_x?: number;
          pos_y?: number;
          width?: number;
          height?: number;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["rooms"]["Insert"]>;
        Relationships: [];
      };
      room_assignments: {
        Row: {
          id: string;
          org_id: string;
          exchange_id: string;
          room_id: string;
          participant_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          exchange_id: string;
          room_id: string;
          participant_id: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["room_assignments"]["Insert"]>;
        Relationships: [];
      };
      days: {
        Row: {
          id: string;
          org_id: string;
          exchange_id: string;
          date: string;
          day_number: number;
          label: string | null;
        };
        Insert: {
          id?: string;
          org_id: string;
          exchange_id: string;
          date: string;
          day_number: number;
          label?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["days"]["Insert"]>;
        Relationships: [];
      };
      activities: {
        Row: {
          id: string;
          org_id: string;
          exchange_id: string;
          day_id: string;
          title: string;
          description: string | null;
          location: string | null;
          start_time: string;
          end_time: string | null;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          exchange_id: string;
          day_id: string;
          title: string;
          description?: string | null;
          location?: string | null;
          start_time: string;
          end_time?: string | null;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["activities"]["Insert"]>;
        Relationships: [];
      };
      activity_staff: {
        Row: {
          id: string;
          org_id: string;
          exchange_id: string;
          activity_id: string;
          org_member_id: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          exchange_id: string;
          activity_id: string;
          org_member_id: string;
        };
        Update: Partial<Database["public"]["Tables"]["activity_staff"]["Insert"]>;
        Relationships: [];
      };
      exchange_staff: {
        Row: {
          id: string;
          org_id: string;
          exchange_id: string;
          org_member_id: string;
          role: "team_leader" | "facilitator" | "logistics" | "support" | "other";
          created_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          exchange_id: string;
          org_member_id: string;
          role?: "team_leader" | "facilitator" | "logistics" | "support" | "other";
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["exchange_staff"]["Insert"]>;
        Relationships: [];
      };
      files: {
        Row: {
          id: string;
          org_id: string;
          exchange_id: string;
          day_id: string | null;
          activity_id: string | null;
          storage_path: string;
          file_name: string;
          mime_type: string | null;
          size_bytes: number | null;
          uploaded_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          exchange_id: string;
          day_id?: string | null;
          activity_id?: string | null;
          storage_path: string;
          file_name: string;
          mime_type?: string | null;
          size_bytes?: number | null;
          uploaded_by?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["files"]["Insert"]>;
        Relationships: [];
      };
      live_sessions: {
        Row: {
          id: string;
          org_id: string;
          exchange_id: string | null;
          code: string;
          title: string;
          slides: Json;
          current_slide_index: number;
          accepting_answers: boolean;
          anonymous: boolean;
          status: "draft" | "active" | "ended";
          slide_started_at: string;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          exchange_id?: string | null;
          code: string;
          title?: string;
          slides?: Json;
          current_slide_index?: number;
          accepting_answers?: boolean;
          anonymous?: boolean;
          status?: "draft" | "active" | "ended";
          slide_started_at?: string;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["live_sessions"]["Insert"]>;
        Relationships: [];
      };
      live_responses: {
        Row: {
          id: string;
          session_id: string;
          slide_index: number;
          participant_name: string;
          participant_token: string;
          value: Json;
          question: string | null;
          points: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          session_id: string;
          slide_index: number;
          participant_name: string;
          participant_token: string;
          value: Json;
          question?: string | null;
          points?: number | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["live_responses"]["Insert"]>;
        Relationships: [];
      };
      live_session_templates: {
        Row: {
          id: string;
          org_id: string;
          name: string;
          slides: Json;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          name: string;
          slides?: Json;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["live_session_templates"]["Insert"]>;
        Relationships: [];
      };
      tool_instances: {
        Row: {
          id: string;
          org_id: string;
          exchange_id: string | null;
          tool_type: "table_tennis" | "parameter_picker" | "bingo" | "music_quiz" | "nicknames";
          title: string;
          data: Json;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          exchange_id?: string | null;
          tool_type: "table_tennis" | "parameter_picker" | "bingo" | "music_quiz" | "nicknames";
          title?: string;
          data?: Json;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["tool_instances"]["Insert"]>;
        Relationships: [];
      };
      application_forms: {
        Row: {
          id: string;
          org_id: string;
          exchange_id: string;
          title: string;
          intro_text: string | null;
          questions: Json;
          is_open: boolean;
          closes_at: string | null;
          kind: "application" | "generic";
          requires_guardian_consent_under_age: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          exchange_id: string;
          title?: string;
          intro_text?: string | null;
          questions?: Json;
          is_open?: boolean;
          closes_at?: string | null;
          kind?: "application" | "generic";
          requires_guardian_consent_under_age?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["application_forms"]["Insert"]>;
        Relationships: [];
      };
      form_templates: {
        Row: {
          id: string;
          org_id: string;
          name: string;
          kind: "application" | "generic";
          title: string;
          intro_text: string | null;
          questions: Json;
          requires_guardian_consent_under_age: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          name: string;
          kind: "application" | "generic";
          title: string;
          intro_text?: string | null;
          questions?: Json;
          requires_guardian_consent_under_age?: number;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["form_templates"]["Insert"]>;
        Relationships: [];
      };
      applications: {
        Row: {
          id: string;
          org_id: string;
          exchange_id: string;
          application_form_id: string;
          status: "pending_guardian_confirmation" | "submitted" | "accepted" | "rejected";
          answers: Json;
          applicant_name: string | null;
          applicant_email: string | null;
          applicant_dob: string | null;
          is_minor: boolean;
          status_token: string;
          guardian_name: string | null;
          guardian_email: string | null;
          guardian_relationship: string | null;
          guardian_consent_token: string | null;
          guardian_consent_confirmed_at: string | null;
          reviewed_by: string | null;
          reviewed_at: string | null;
          decision_notes: string | null;
          flagged: boolean;
          submitted_at: string;
          deleted_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          exchange_id: string;
          application_form_id: string;
          status?: "pending_guardian_confirmation" | "submitted" | "accepted" | "rejected";
          answers?: Json;
          applicant_name?: string | null;
          applicant_email?: string | null;
          applicant_dob?: string | null;
          is_minor?: boolean;
          status_token?: string;
          guardian_name?: string | null;
          guardian_email?: string | null;
          guardian_relationship?: string | null;
          guardian_consent_token?: string | null;
          guardian_consent_confirmed_at?: string | null;
          reviewed_by?: string | null;
          reviewed_at?: string | null;
          decision_notes?: string | null;
          flagged?: boolean;
          submitted_at?: string;
          deleted_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["applications"]["Insert"]>;
        Relationships: [];
      };
      application_sensitive_data: {
        Row: {
          application_id: string;
          org_id: string;
          dietary_info: string | null;
          health_accessibility: string | null;
          created_at: string;
        };
        Insert: {
          application_id: string;
          org_id: string;
          dietary_info?: string | null;
          health_accessibility?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["application_sensitive_data"]["Insert"]>;
        Relationships: [];
      };
      application_documents: {
        Row: {
          id: string;
          application_id: string;
          org_id: string;
          question_id: string | null;
          document_type: "passport" | "id_card" | "other";
          storage_path: string;
          file_name: string;
          mime_type: string | null;
          size_bytes: number | null;
          created_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          application_id: string;
          org_id: string;
          question_id?: string | null;
          document_type?: "passport" | "id_card" | "other";
          storage_path: string;
          file_name: string;
          mime_type?: string | null;
          size_bytes?: number | null;
          created_at?: string;
          deleted_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["application_documents"]["Insert"]>;
        Relationships: [];
      };
      participant_upload_links: {
        Row: {
          id: string;
          org_id: string;
          exchange_id: string;
          participant_id: string;
          token: string;
          expires_at: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          exchange_id: string;
          participant_id: string;
          token?: string;
          expires_at: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["participant_upload_links"]["Insert"]>;
        Relationships: [];
      };
      participant_documents: {
        Row: {
          id: string;
          org_id: string;
          exchange_id: string;
          participant_id: string;
          document_type: "invoice_receipt" | "boarding_pass" | "other";
          storage_path: string;
          file_name: string;
          mime_type: string | null;
          size_bytes: number | null;
          created_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          org_id: string;
          exchange_id: string;
          participant_id: string;
          document_type?: "invoice_receipt" | "boarding_pass" | "other";
          storage_path: string;
          file_name: string;
          mime_type?: string | null;
          size_bytes?: number | null;
          created_at?: string;
          deleted_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["participant_documents"]["Insert"]>;
        Relationships: [];
      };
      application_access_log: {
        Row: {
          id: string;
          application_id: string;
          org_id: string;
          actor_user_id: string;
          action: "viewed_sensitive" | "downloaded_document" | "exported" | "decision_made" | "erased";
          created_at: string;
        };
        Insert: {
          id?: string;
          application_id: string;
          org_id: string;
          actor_user_id: string;
          action: "viewed_sensitive" | "downloaded_document" | "exported" | "decision_made" | "erased";
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["application_access_log"]["Insert"]>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      is_org_member: {
        Args: { p_org_id: string };
        Returns: boolean;
      };
      has_org_role: {
        Args: { p_org_id: string; roles: string[] };
        Returns: boolean;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
