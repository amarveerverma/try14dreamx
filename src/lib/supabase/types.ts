export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type UserRole = "student" | "mentor" | "admin";
export type CandidateSegment = "student" | "fresh_graduate" | "early_career" | "career_switcher";
export type VerificationStatus = "pending" | "in_review" | "approved" | "rejected";
export type AssessmentStatus = "in_progress" | "passed" | "review_required" | "failed" | "retake_allowed" | "appealed";
export type AdvancementStatus = "pending" | "under_review" | "approved" | "partially_approved" | "rejected";
export type AccountStandingStatus = "active" | "restricted" | "suspended" | "under_review";
export type ServiceCode =
  | "S01"
  | "S02"
  | "S03"
  | "S04"
  | "S05"
  | "S06"
  | "S07"
  | "S08"
  | "S09"
  | "S10"
  | "V01"
  | "A01"
  | "A02"
  | "A03"
  | "A04";
export type BookingStatus = "draft" | "held" | "confirmed" | "in_progress" | "completed" | "cancelled" | "refunded";
export type PaymentStatus = "unpaid" | "authorized" | "captured" | "refunded" | "failed";
export type RefundStatus = "initiated" | "processing" | "completed" | "failed";
export type SettlementStatus = "accrued" | "in_escrow" | "eligible_for_payout" | "processing" | "settled" | "on_hold" | "forfeited";
export type SmartMatchStatus = "pending" | "wave_1" | "wave_2" | "matched" | "timeout_fallback" | "cancelled" | "refunded";
export type DispatchOfferStatus = "dispatched" | "accepted" | "declined" | "missed" | "expired";
export type AttendanceStatus = "joined" | "completed" | "no_show" | "dropped_early";
export type MembershipPlan = "free" | "pro" | "elite";
export type BillingCycle = "monthly" | "yearly";
export type SubscriptionStatus = "active" | "past_due" | "cancelled" | "expired";
export type BundleStatus = "active" | "partially_redeemed" | "fully_redeemed" | "expired" | "cancelled";
export type DisputeStatus = "opened" | "under_review" | "evidence_pending" | "resolved_refund" | "resolved_rejected" | "cancelled";
export type TicketStatus = "open" | "in_progress" | "waiting_on_user" | "resolved" | "closed";
export type TicketPriority = "low" | "normal" | "high" | "urgent";
export type ApprovalStatus = "pending" | "first_approved" | "fully_approved" | "rejected";
export type AdminSubrole = "super_admin" | "ops_agent" | "reviewer" | "finance_controller";

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      advancement_events: {
        Row: {
          actor_id: string | null
          actor_role: string
          application_id: string | null
          created_at: string
          event_type: string
          id: string
          mentor_id: string
          metadata: NonNullable<Json>
          notes: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          actor_role: string
          application_id?: string | null
          created_at?: string
          event_type: string
          id?: string
          mentor_id: string
          metadata?: NonNullable<Json>
          notes?: string | null
        }
        Update: {
          actor_id?: string | null
          actor_role?: string
          application_id?: string | null
          created_at?: string
          event_type?: string
          id?: string
          mentor_id?: string
          metadata?: NonNullable<Json>
          notes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "advancement_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "advancement_events_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "mentor_advancement_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "advancement_events_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      advancement_rules: {
        Row: {
          id: string
          max_price_paise: number
          min_price_paise: number
          required_completed_sessions: number
          required_max_no_show: number
          required_min_avg_rating: number
          required_min_on_time_sla: number
          required_min_reviews: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          max_price_paise?: number
          min_price_paise?: number
          required_completed_sessions?: number
          required_max_no_show?: number
          required_min_avg_rating?: number
          required_min_on_time_sla?: number
          required_min_reviews?: number
          updated_at?: string
        }
        Update: {
          id?: string
          max_price_paise?: number
          min_price_paise?: number
          required_completed_sessions?: number
          required_max_no_show?: number
          required_min_avg_rating?: number
          required_min_on_time_sla?: number
          required_min_reviews?: number
          updated_at?: string
        }
        Relationships: []
      }
      assessment_appeals: {
        Row: {
          assessment_id: string
          created_at: string
          id: string
          mentor_id: string
          reason: string
          reviewed_at: string | null
          reviewer_id: string | null
          reviewer_notes: string | null
          service_code: Database["public"]["Enums"]["service_code"]
          status: string
          supporting_notes: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assessment_id: string
          created_at?: string
          id?: string
          mentor_id: string
          reason: string
          reviewed_at?: string | null
          reviewer_id?: string | null
          reviewer_notes?: string | null
          service_code: Database["public"]["Enums"]["service_code"]
          status?: string
          supporting_notes?: string | null
          updated_at?: string
        }
        Update: {
          assessment_id?: string
          created_at?: string
          id?: string
          mentor_id?: string
          reason?: string
          reviewed_at?: string | null
          reviewer_id?: string | null
          reviewer_notes?: string | null
          service_code?: Database["public"]["Enums"]["service_code"]
          status?: string
          supporting_notes?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "assessment_appeals_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: false
            referencedRelation: "mentor_service_assessments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_appeals_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_appeals_reviewer_id_fkey"
            columns: ["reviewer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      assessment_blueprints: {
        Row: {
          created_at: string
          evaluator_weights: NonNullable<Json>
          id: string
          is_active: boolean
          passing_score: number
          retake_cooldown_days: number
          review_min_score: number
          service_code: Database["public"]["Enums"]["service_code"]
          system_prompt_summary: string | null
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          evaluator_weights?: NonNullable<Json>
          id?: string
          is_active?: boolean
          passing_score?: number
          retake_cooldown_days?: number
          review_min_score?: number
          service_code: Database["public"]["Enums"]["service_code"]
          system_prompt_summary?: string | null
          updated_at?: string
          version?: number
        }
        Update: {
          created_at?: string
          evaluator_weights?: NonNullable<Json>
          id?: string
          is_active?: boolean
          passing_score?: number
          retake_cooldown_days?: number
          review_min_score?: number
          service_code?: Database["public"]["Enums"]["service_code"]
          system_prompt_summary?: string | null
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "assessment_blueprints_service_code_fkey"
            columns: ["service_code"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["code"]
          },
        ]
      }
      assessment_evaluations: {
        Row: {
          alignment_score: number
          assessment_id: string
          challenger_score: number
          coaching_score: number
          competency_scores: NonNullable<Json>
          created_at: string
          critical_gate_passed: boolean
          follow_up_question: string | null
          id: string
          model_name: string | null
          question_key: string
          question_order: number
          raw_model_json: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          alignment_score: number
          assessment_id: string
          challenger_score: number
          coaching_score: number
          competency_scores?: NonNullable<Json>
          created_at?: string
          critical_gate_passed?: boolean
          follow_up_question?: string | null
          id?: string
          model_name?: string | null
          question_key: string
          question_order: number
          raw_model_json?: NonNullable<Json>
        }
        Update: {
          alignment_score?: number
          assessment_id?: string
          challenger_score?: number
          coaching_score?: number
          competency_scores?: NonNullable<Json>
          created_at?: string
          critical_gate_passed?: boolean
          follow_up_question?: string | null
          id?: string
          model_name?: string | null
          question_key?: string
          question_order?: number
          raw_model_json?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "assessment_evaluations_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: false
            referencedRelation: "mentor_service_assessments"
            referencedColumns: ["id"]
          },
        ]
      }
      assessment_questions: {
        Row: {
          blueprint_id: string
          candidate_context: string
          challenge_prompt: string
          created_at: string
          critical_gate_rule: string | null
          expected_key_elements: string[]
          id: string
          is_active: boolean
          question_key: string
          question_order: number
          rubric_dimensions: NonNullable<Json>
          scenario_title: string
          service_code: Database["public"]["Enums"]["service_code"]
        }
        ComputedFields: never
        Insert: {
          blueprint_id: string
          candidate_context: string
          challenge_prompt: string
          created_at?: string
          critical_gate_rule?: string | null
          expected_key_elements?: string[]
          id?: string
          is_active?: boolean
          question_key: string
          question_order: number
          rubric_dimensions?: NonNullable<Json>
          scenario_title: string
          service_code: Database["public"]["Enums"]["service_code"]
        }
        Update: {
          blueprint_id?: string
          candidate_context?: string
          challenge_prompt?: string
          created_at?: string
          critical_gate_rule?: string | null
          expected_key_elements?: string[]
          id?: string
          is_active?: boolean
          question_key?: string
          question_order?: number
          rubric_dimensions?: NonNullable<Json>
          scenario_title?: string
          service_code?: Database["public"]["Enums"]["service_code"]
        }
        Relationships: [
          {
            foreignKeyName: "assessment_questions_blueprint_id_fkey"
            columns: ["blueprint_id"]
            isOneToOne: false
            referencedRelation: "assessment_blueprints"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_questions_service_code_fkey"
            columns: ["service_code"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["code"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          id: string
          ip_address: string | null
          metadata: Json | null
          reason_code: string | null
          target_id: string
          target_type: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          reason_code?: string | null
          target_id: string
          target_type: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          reason_code?: string | null
          target_id?: string
          target_type?: string
        }
        Relationships: []
      }
      bookings: {
        Row: {
          amount_paise: number
          booking_ref: string
          candidate_resume_url: string | null
          created_at: string
          duration_minutes: number
          hold_expires_at: string | null
          id: string
          meeting_url: string | null
          mentor_id: string
          payment_reference: string | null
          payment_status: Database["public"]["Enums"]["payment_status"]
          pre_session_notes: string | null
          service_code: Database["public"]["Enums"]["service_code"]
          session_end: string
          session_start: string
          slot_id: string | null
          status: Database["public"]["Enums"]["booking_status"]
          student_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_paise: number
          booking_ref: string
          candidate_resume_url?: string | null
          created_at?: string
          duration_minutes?: number
          hold_expires_at?: string | null
          id?: string
          meeting_url?: string | null
          mentor_id: string
          payment_reference?: string | null
          payment_status?: Database["public"]["Enums"]["payment_status"]
          pre_session_notes?: string | null
          service_code: Database["public"]["Enums"]["service_code"]
          session_end: string
          session_start: string
          slot_id?: string | null
          status?: Database["public"]["Enums"]["booking_status"]
          student_id: string
          updated_at?: string
        }
        Update: {
          amount_paise?: number
          booking_ref?: string
          candidate_resume_url?: string | null
          created_at?: string
          duration_minutes?: number
          hold_expires_at?: string | null
          id?: string
          meeting_url?: string | null
          mentor_id?: string
          payment_reference?: string | null
          payment_status?: Database["public"]["Enums"]["payment_status"]
          pre_session_notes?: string | null
          service_code?: Database["public"]["Enums"]["service_code"]
          session_end?: string
          session_start?: string
          slot_id?: string | null
          status?: Database["public"]["Enums"]["booking_status"]
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bookings_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_slot_id_fkey"
            columns: ["slot_id"]
            isOneToOne: false
            referencedRelation: "mentor_availability_slots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      bundle_items: {
        Row: {
          booking_id: string | null
          bundle_id: string
          created_at: string
          id: string
          is_redeemed: boolean
          redeemed_at: string | null
          service_code: Database["public"]["Enums"]["service_code"]
        }
        ComputedFields: never
        Insert: {
          booking_id?: string | null
          bundle_id: string
          created_at?: string
          id?: string
          is_redeemed?: boolean
          redeemed_at?: string | null
          service_code: Database["public"]["Enums"]["service_code"]
        }
        Update: {
          booking_id?: string | null
          bundle_id?: string
          created_at?: string
          id?: string
          is_redeemed?: boolean
          redeemed_at?: string | null
          service_code?: Database["public"]["Enums"]["service_code"]
        }
        Relationships: [
          {
            foreignKeyName: "bundle_items_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bundle_items_bundle_id_fkey"
            columns: ["bundle_id"]
            isOneToOne: false
            referencedRelation: "service_bundles"
            referencedColumns: ["id"]
          },
        ]
      }
      career_journey_events: {
        Row: {
          category: string
          created_at: string
          description: string
          id: string
          metadata: Json | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          description: string
          id?: string
          metadata?: Json | null
          title: string
          user_id: string
        }
        Update: {
          category?: string
          created_at?: string
          description?: string
          id?: string
          metadata?: Json | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "career_journey_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      career_journey_tasks: {
        Row: {
          accepted_at: string | null
          category: string
          completed_at: string | null
          created_at: string
          description: string | null
          due_date: string | null
          id: string
          metadata: NonNullable<Json>
          priority: string
          service_code: Database["public"]["Enums"]["service_code"] | null
          source_booking_id: string | null
          source_report_id: string | null
          source_type: string
          status: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          category?: string
          completed_at?: string | null
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          metadata?: NonNullable<Json>
          priority?: string
          service_code?: Database["public"]["Enums"]["service_code"] | null
          source_booking_id?: string | null
          source_report_id?: string | null
          source_type?: string
          status?: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          accepted_at?: string | null
          category?: string
          completed_at?: string | null
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          metadata?: NonNullable<Json>
          priority?: string
          service_code?: Database["public"]["Enums"]["service_code"] | null
          source_booking_id?: string | null
          source_report_id?: string | null
          source_type?: string
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "career_journey_tasks_source_booking_id_fkey"
            columns: ["source_booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "career_journey_tasks_source_report_id_fkey"
            columns: ["source_report_id"]
            isOneToOne: false
            referencedRelation: "session_reports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "career_journey_tasks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      company_domains: {
        Row: {
          company_name: string
          created_at: string
          domain: string
          is_auto_verify_eligible: boolean
          is_blocked_free_email: boolean
          tier: string
        }
        ComputedFields: never
        Insert: {
          company_name: string
          created_at?: string
          domain: string
          is_auto_verify_eligible?: boolean
          is_blocked_free_email?: boolean
          tier?: string
        }
        Update: {
          company_name?: string
          created_at?: string
          domain?: string
          is_auto_verify_eligible?: boolean
          is_blocked_free_email?: boolean
          tier?: string
        }
        Relationships: []
      }
      disputes: {
        Row: {
          booking_id: string
          complaint_text: string
          created_at: string
          dispute_ref: string
          id: string
          mentor_id: string
          reason_code: string
          refund_amount_paise: number | null
          refund_id: string | null
          resolution_notes: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: Database["public"]["Enums"]["dispute_status"]
          student_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          complaint_text: string
          created_at?: string
          dispute_ref: string
          id?: string
          mentor_id: string
          reason_code: string
          refund_amount_paise?: number | null
          refund_id?: string | null
          resolution_notes?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: Database["public"]["Enums"]["dispute_status"]
          student_id: string
          updated_at?: string
        }
        Update: {
          booking_id?: string
          complaint_text?: string
          created_at?: string
          dispute_ref?: string
          id?: string
          mentor_id?: string
          reason_code?: string
          refund_amount_paise?: number | null
          refund_id?: string | null
          resolution_notes?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: Database["public"]["Enums"]["dispute_status"]
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "disputes_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "disputes_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "disputes_refund_id_fkey"
            columns: ["refund_id"]
            isOneToOne: false
            referencedRelation: "refunds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "disputes_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "disputes_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_approvals: {
        Row: {
          action_type: string
          amount_paise: number
          created_at: string
          first_approved_at: string | null
          first_approver: string | null
          id: string
          reason: string
          rejected_at: string | null
          rejected_by: string | null
          rejection_reason: string | null
          requested_by: string
          second_approved_at: string | null
          second_approver: string | null
          status: Database["public"]["Enums"]["approval_status"]
          target_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action_type: string
          amount_paise: number
          created_at?: string
          first_approved_at?: string | null
          first_approver?: string | null
          id?: string
          reason: string
          rejected_at?: string | null
          rejected_by?: string | null
          rejection_reason?: string | null
          requested_by: string
          second_approved_at?: string | null
          second_approver?: string | null
          status?: Database["public"]["Enums"]["approval_status"]
          target_id: string
          updated_at?: string
        }
        Update: {
          action_type?: string
          amount_paise?: number
          created_at?: string
          first_approved_at?: string | null
          first_approver?: string | null
          id?: string
          reason?: string
          rejected_at?: string | null
          rejected_by?: string | null
          rejection_reason?: string | null
          requested_by?: string
          second_approved_at?: string | null
          second_approver?: string | null
          status?: Database["public"]["Enums"]["approval_status"]
          target_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_approvals_first_approver_fkey"
            columns: ["first_approver"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_approvals_rejected_by_fkey"
            columns: ["rejected_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_approvals_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_approvals_second_approver_fkey"
            columns: ["second_approver"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      mentor_account_actions: {
        Row: {
          action_type: string
          actor_id: string | null
          appeal_text: string | null
          created_at: string
          id: string
          mentor_id: string
          new_status: string
          previous_status: string | null
          reason: string
          resolved_at: string | null
        }
        ComputedFields: never
        Insert: {
          action_type: string
          actor_id?: string | null
          appeal_text?: string | null
          created_at?: string
          id?: string
          mentor_id: string
          new_status: string
          previous_status?: string | null
          reason: string
          resolved_at?: string | null
        }
        Update: {
          action_type?: string
          actor_id?: string | null
          appeal_text?: string | null
          created_at?: string
          id?: string
          mentor_id?: string
          new_status?: string
          previous_status?: string | null
          reason?: string
          resolved_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mentor_account_actions_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mentor_account_actions_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      mentor_advancement_applications: {
        Row: {
          admin_notes: string | null
          approved_pricing: NonNullable<Json>
          approved_services: NonNullable<Json>
          average_rating: number
          completed_sessions_count: number
          created_at: string
          eligible_reviews_count: number
          id: string
          justification_notes: string | null
          mentor_id: string
          proposed_custom_services: NonNullable<Json>
          report_delivery_rate: number
          requested_pricing: NonNullable<Json>
          reviewed_at: string | null
          reviewed_by: string | null
          reviewer_notes: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          approved_pricing?: NonNullable<Json>
          approved_services?: NonNullable<Json>
          average_rating?: number
          completed_sessions_count?: number
          created_at?: string
          eligible_reviews_count?: number
          id?: string
          justification_notes?: string | null
          mentor_id: string
          proposed_custom_services?: NonNullable<Json>
          report_delivery_rate?: number
          requested_pricing?: NonNullable<Json>
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_notes?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          admin_notes?: string | null
          approved_pricing?: NonNullable<Json>
          approved_services?: NonNullable<Json>
          average_rating?: number
          completed_sessions_count?: number
          created_at?: string
          eligible_reviews_count?: number
          id?: string
          justification_notes?: string | null
          mentor_id?: string
          proposed_custom_services?: NonNullable<Json>
          report_delivery_rate?: number
          requested_pricing?: NonNullable<Json>
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_notes?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mentor_advancement_applications_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mentor_advancement_applications_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      mentor_advancement_progress: {
        Row: {
          average_rating: number
          completed_sessions_count: number
          eligible: boolean
          last_evaluated_at: string
          mentor_id: string
          no_show_rate: number
          on_time_sla_rate: number
          review_count: number
        }
        ComputedFields: never
        Insert: {
          average_rating?: number
          completed_sessions_count?: number
          eligible?: boolean
          last_evaluated_at?: string
          mentor_id: string
          no_show_rate?: number
          on_time_sla_rate?: number
          review_count?: number
        }
        Update: {
          average_rating?: number
          completed_sessions_count?: number
          eligible?: boolean
          last_evaluated_at?: string
          mentor_id?: string
          no_show_rate?: number
          on_time_sla_rate?: number
          review_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "mentor_advancement_progress_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      mentor_applications: {
        Row: {
          bio: string | null
          created_at: string
          current_employer: string
          domains: string[]
          email: string
          employment_type: string | null
          full_name: string
          headline: string | null
          id: string
          id_document_masked: string | null
          id_document_type: string | null
          internal_notes: string | null
          job_title: string
          linkedin_url: string | null
          more_info_requested_message: string | null
          payout_method: string | null
          phone: string | null
          rejection_reason: string | null
          requested_services: Database["public"]["Enums"]["service_code"][]
          reviewed_at: string | null
          reviewed_by: string | null
          reviewer_notes: string | null
          status: Database["public"]["Enums"]["verification_status"]
          submitted_at: string | null
          updated_at: string
          user_id: string
          weekly_availability_hours: number
          work_email: string | null
          work_email_verified: boolean
          work_proof_file_name: string | null
          work_proof_file_url: string | null
          years_of_experience: number
        }
        ComputedFields: never
        Insert: {
          bio?: string | null
          created_at?: string
          current_employer: string
          domains?: string[]
          email: string
          employment_type?: string | null
          full_name: string
          headline?: string | null
          id?: string
          id_document_masked?: string | null
          id_document_type?: string | null
          internal_notes?: string | null
          job_title: string
          linkedin_url?: string | null
          more_info_requested_message?: string | null
          payout_method?: string | null
          phone?: string | null
          rejection_reason?: string | null
          requested_services?: Database["public"]["Enums"]["service_code"][]
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_notes?: string | null
          status?: Database["public"]["Enums"]["verification_status"]
          submitted_at?: string | null
          updated_at?: string
          user_id: string
          weekly_availability_hours?: number
          work_email?: string | null
          work_email_verified?: boolean
          work_proof_file_name?: string | null
          work_proof_file_url?: string | null
          years_of_experience: number
        }
        Update: {
          bio?: string | null
          created_at?: string
          current_employer?: string
          domains?: string[]
          email?: string
          employment_type?: string | null
          full_name?: string
          headline?: string | null
          id?: string
          id_document_masked?: string | null
          id_document_type?: string | null
          internal_notes?: string | null
          job_title?: string
          linkedin_url?: string | null
          more_info_requested_message?: string | null
          payout_method?: string | null
          phone?: string | null
          rejection_reason?: string | null
          requested_services?: Database["public"]["Enums"]["service_code"][]
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_notes?: string | null
          status?: Database["public"]["Enums"]["verification_status"]
          submitted_at?: string | null
          updated_at?: string
          user_id?: string
          weekly_availability_hours?: number
          work_email?: string | null
          work_email_verified?: boolean
          work_proof_file_name?: string | null
          work_proof_file_url?: string | null
          years_of_experience?: number
        }
        Relationships: []
      }
      mentor_availability_exceptions: {
        Row: {
          created_at: string
          end_time: string | null
          exception_date: string
          exception_type: string
          id: string
          mentor_id: string
          reason: string | null
          start_time: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          end_time?: string | null
          exception_date: string
          exception_type: string
          id?: string
          mentor_id: string
          reason?: string | null
          start_time?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          end_time?: string | null
          exception_date?: string
          exception_type?: string
          id?: string
          mentor_id?: string
          reason?: string | null
          start_time?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mentor_availability_exceptions_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      mentor_availability_slots: {
        Row: {
          buffer_minutes: number
          created_at: string
          day_of_week: number
          end_time: string
          id: string
          is_active: boolean
          mentor_id: string
          min_notice_hours: number
          start_time: string
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          buffer_minutes?: number
          created_at?: string
          day_of_week: number
          end_time: string
          id?: string
          is_active?: boolean
          mentor_id: string
          min_notice_hours?: number
          start_time: string
          timezone?: string
          updated_at?: string
        }
        Update: {
          buffer_minutes?: number
          created_at?: string
          day_of_week?: number
          end_time?: string
          id?: string
          is_active?: boolean
          mentor_id?: string
          min_notice_hours?: number
          start_time?: string
          timezone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mentor_availability_slots_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      mentor_custom_pricing: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          custom_price_paise: number
          id: string
          is_active: boolean
          mentor_id: string
          service_code: Database["public"]["Enums"]["service_code"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          custom_price_paise: number
          id?: string
          is_active?: boolean
          mentor_id: string
          service_code: Database["public"]["Enums"]["service_code"]
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          custom_price_paise?: number
          id?: string
          is_active?: boolean
          mentor_id?: string
          service_code?: Database["public"]["Enums"]["service_code"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mentor_custom_pricing_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mentor_custom_pricing_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mentor_custom_pricing_service_code_fkey"
            columns: ["service_code"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["code"]
          },
        ]
      }
      mentor_custom_service_proposals: {
        Row: {
          application_id: string
          approved_price_paise: number | null
          category: string
          created_at: string
          deliverable_spec: string
          duration_minutes: number
          id: string
          mentor_id: string
          proposed_price_paise: number
          reviewed_at: string | null
          reviewed_by: string | null
          reviewer_notes: string | null
          rubric_outline: NonNullable<Json>
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          application_id: string
          approved_price_paise?: number | null
          category: string
          created_at?: string
          deliverable_spec: string
          duration_minutes: number
          id?: string
          mentor_id: string
          proposed_price_paise: number
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_notes?: string | null
          rubric_outline?: NonNullable<Json>
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          application_id?: string
          approved_price_paise?: number | null
          category?: string
          created_at?: string
          deliverable_spec?: string
          duration_minutes?: number
          id?: string
          mentor_id?: string
          proposed_price_paise?: number
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_notes?: string | null
          rubric_outline?: NonNullable<Json>
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mentor_custom_service_proposals_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "mentor_advancement_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mentor_custom_service_proposals_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mentor_custom_service_proposals_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      mentor_custom_services: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          category: string
          created_at: string
          deliverable_spec: string
          duration_minutes: number
          id: string
          is_active: boolean
          mentor_id: string
          price_paise: number
          proposal_id: string | null
          slug: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          category: string
          created_at?: string
          deliverable_spec: string
          duration_minutes: number
          id?: string
          is_active?: boolean
          mentor_id: string
          price_paise: number
          proposal_id?: string | null
          slug: string
          title: string
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          category?: string
          created_at?: string
          deliverable_spec?: string
          duration_minutes?: number
          id?: string
          is_active?: boolean
          mentor_id?: string
          price_paise?: number
          proposal_id?: string | null
          slug?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mentor_custom_services_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mentor_custom_services_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mentor_custom_services_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: false
            referencedRelation: "mentor_custom_service_proposals"
            referencedColumns: ["id"]
          },
        ]
      }
      mentor_education: {
        Row: {
          created_at: string
          degree: string
          field_of_study: string | null
          graduation_year: number | null
          id: string
          institution_name: string
          mentor_id: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          degree: string
          field_of_study?: string | null
          graduation_year?: number | null
          id?: string
          institution_name: string
          mentor_id: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          degree?: string
          field_of_study?: string | null
          graduation_year?: number | null
          id?: string
          institution_name?: string
          mentor_id?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mentor_education_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      mentor_onboarding_drafts: {
        Row: {
          completed_steps: number[]
          created_at: string
          current_step: number
          draft_payload: NonNullable<Json>
          last_saved_at: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_steps?: number[]
          created_at?: string
          current_step?: number
          draft_payload?: NonNullable<Json>
          last_saved_at?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_steps?: number[]
          created_at?: string
          current_step?: number
          draft_payload?: NonNullable<Json>
          last_saved_at?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mentor_onboarding_drafts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      mentor_pricing_requests: {
        Row: {
          application_id: string
          approved_price_paise: number | null
          created_at: string
          id: string
          justification: string | null
          mentor_id: string
          requested_price_paise: number
          reviewed_at: string | null
          reviewed_by: string | null
          reviewer_notes: string | null
          service_code: Database["public"]["Enums"]["service_code"]
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          application_id: string
          approved_price_paise?: number | null
          created_at?: string
          id?: string
          justification?: string | null
          mentor_id: string
          requested_price_paise: number
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_notes?: string | null
          service_code: Database["public"]["Enums"]["service_code"]
          status?: string
          updated_at?: string
        }
        Update: {
          application_id?: string
          approved_price_paise?: number | null
          created_at?: string
          id?: string
          justification?: string | null
          mentor_id?: string
          requested_price_paise?: number
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_notes?: string | null
          service_code?: Database["public"]["Enums"]["service_code"]
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mentor_pricing_requests_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "mentor_advancement_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mentor_pricing_requests_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mentor_pricing_requests_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      mentor_profiles: {
        Row: {
          account_status: string
          advancement_status: string
          advancement_unlocked_at: string | null
          approved_services: Database["public"]["Enums"]["service_code"][]
          bank_account_number: string | null
          bank_ifsc: string | null
          bio: string | null
          cancellation_count: number
          career_goals: string[]
          completed_sessions_count: number
          created_at: string
          current_employer: string
          domains: string[]
          employment_type: string | null
          expertise_summary: string | null
          headline: string | null
          hourly_rate_inr: number | null
          id: string
          is_accepting_direct_bookings: boolean
          is_accepting_smart_match: boolean
          is_published: boolean
          is_verified_featured: boolean
          job_title: string
          languages: string[]
          linkedin_url: string | null
          location: string | null
          no_show_count: number
          notification_preferences: NonNullable<Json>
          onboarding_step: number
          payout_method: string | null
          portfolio_url: string | null
          rating: number | null
          response_sla_minutes: number | null
          reviews_count: number | null
          skills: string[]
          sla_compliance_rate: number | null
          slug: string | null
          specialization: string | null
          target_audience: string[]
          updated_at: string
          upi_id: string | null
          verification_method: string | null
          verification_status: Database["public"]["Enums"]["verification_status"]
          verified_company: string | null
          verified_domain: string | null
          work_email: string | null
          work_email_verified: boolean | null
          years_of_experience: number
        }
        ComputedFields: never
        Insert: {
          account_status?: string
          advancement_status?: string
          advancement_unlocked_at?: string | null
          approved_services?: Database["public"]["Enums"]["service_code"][]
          bank_account_number?: string | null
          bank_ifsc?: string | null
          bio?: string | null
          cancellation_count?: number
          career_goals?: string[]
          completed_sessions_count?: number
          created_at?: string
          current_employer: string
          domains?: string[]
          employment_type?: string | null
          expertise_summary?: string | null
          headline?: string | null
          hourly_rate_inr?: number | null
          id: string
          is_accepting_direct_bookings?: boolean
          is_accepting_smart_match?: boolean
          is_published?: boolean
          is_verified_featured?: boolean
          job_title: string
          languages?: string[]
          linkedin_url?: string | null
          location?: string | null
          no_show_count?: number
          notification_preferences?: NonNullable<Json>
          onboarding_step?: number
          payout_method?: string | null
          portfolio_url?: string | null
          rating?: number | null
          response_sla_minutes?: number | null
          reviews_count?: number | null
          skills?: string[]
          sla_compliance_rate?: number | null
          slug?: string | null
          specialization?: string | null
          target_audience?: string[]
          updated_at?: string
          upi_id?: string | null
          verification_method?: string | null
          verification_status?: Database["public"]["Enums"]["verification_status"]
          verified_company?: string | null
          verified_domain?: string | null
          work_email?: string | null
          work_email_verified?: boolean | null
          years_of_experience?: number
        }
        Update: {
          account_status?: string
          advancement_status?: string
          advancement_unlocked_at?: string | null
          approved_services?: Database["public"]["Enums"]["service_code"][]
          bank_account_number?: string | null
          bank_ifsc?: string | null
          bio?: string | null
          cancellation_count?: number
          career_goals?: string[]
          completed_sessions_count?: number
          created_at?: string
          current_employer?: string
          domains?: string[]
          employment_type?: string | null
          expertise_summary?: string | null
          headline?: string | null
          hourly_rate_inr?: number | null
          id?: string
          is_accepting_direct_bookings?: boolean
          is_accepting_smart_match?: boolean
          is_published?: boolean
          is_verified_featured?: boolean
          job_title?: string
          languages?: string[]
          linkedin_url?: string | null
          location?: string | null
          no_show_count?: number
          notification_preferences?: NonNullable<Json>
          onboarding_step?: number
          payout_method?: string | null
          portfolio_url?: string | null
          rating?: number | null
          response_sla_minutes?: number | null
          reviews_count?: number | null
          skills?: string[]
          sla_compliance_rate?: number | null
          slug?: string | null
          specialization?: string | null
          target_audience?: string[]
          updated_at?: string
          upi_id?: string | null
          verification_method?: string | null
          verification_status?: Database["public"]["Enums"]["verification_status"]
          verified_company?: string | null
          verified_domain?: string | null
          work_email?: string | null
          work_email_verified?: boolean | null
          years_of_experience?: number
        }
        Relationships: [
          {
            foreignKeyName: "mentor_profiles_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      mentor_service_approvals: {
        Row: {
          active_for_bookings: boolean
          approved_at: string | null
          approved_by: string | null
          assessment_id: string | null
          created_at: string
          direct_booking_enabled: boolean
          id: string
          mentor_id: string
          rejection_reason: string | null
          reviewed_at: string | null
          reviewer_notes: string | null
          service_code: Database["public"]["Enums"]["service_code"]
          smart_match_enabled: boolean
          status: Database["public"]["Enums"]["verification_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active_for_bookings?: boolean
          approved_at?: string | null
          approved_by?: string | null
          assessment_id?: string | null
          created_at?: string
          direct_booking_enabled?: boolean
          id?: string
          mentor_id: string
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewer_notes?: string | null
          service_code: Database["public"]["Enums"]["service_code"]
          smart_match_enabled?: boolean
          status?: Database["public"]["Enums"]["verification_status"]
          updated_at?: string
        }
        Update: {
          active_for_bookings?: boolean
          approved_at?: string | null
          approved_by?: string | null
          assessment_id?: string | null
          created_at?: string
          direct_booking_enabled?: boolean
          id?: string
          mentor_id?: string
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewer_notes?: string | null
          service_code?: Database["public"]["Enums"]["service_code"]
          smart_match_enabled?: boolean
          status?: Database["public"]["Enums"]["verification_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mentor_service_approvals_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      mentor_service_assessments: {
        Row: {
          alignment_score: number | null
          attempt_number: number
          blueprint_version: number
          challenger_score: number | null
          coaching_score: number | null
          completed_at: string | null
          created_at: string
          critical_gates_passed: boolean
          evaluation_source: string
          evaluator_feedback: NonNullable<Json>
          follow_up_prompts: NonNullable<Json>
          id: string
          mentor_id: string
          next_eligible_retake_at: string | null
          question_transcripts: NonNullable<Json>
          reviewed_at: string | null
          reviewed_by: string | null
          reviewer_notes: string | null
          service_code: Database["public"]["Enums"]["service_code"]
          started_at: string
          status: string
          total_score: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alignment_score?: number | null
          attempt_number?: number
          blueprint_version?: number
          challenger_score?: number | null
          coaching_score?: number | null
          completed_at?: string | null
          created_at?: string
          critical_gates_passed?: boolean
          evaluation_source?: string
          evaluator_feedback?: NonNullable<Json>
          follow_up_prompts?: NonNullable<Json>
          id?: string
          mentor_id: string
          next_eligible_retake_at?: string | null
          question_transcripts?: NonNullable<Json>
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_notes?: string | null
          service_code: Database["public"]["Enums"]["service_code"]
          started_at?: string
          status?: string
          total_score?: number | null
          updated_at?: string
        }
        Update: {
          alignment_score?: number | null
          attempt_number?: number
          blueprint_version?: number
          challenger_score?: number | null
          coaching_score?: number | null
          completed_at?: string | null
          created_at?: string
          critical_gates_passed?: boolean
          evaluation_source?: string
          evaluator_feedback?: NonNullable<Json>
          follow_up_prompts?: NonNullable<Json>
          id?: string
          mentor_id?: string
          next_eligible_retake_at?: string | null
          question_transcripts?: NonNullable<Json>
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_notes?: string | null
          service_code?: Database["public"]["Enums"]["service_code"]
          started_at?: string
          status?: string
          total_score?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mentor_service_assessments_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mentor_service_assessments_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mentor_service_assessments_service_code_fkey"
            columns: ["service_code"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["code"]
          },
        ]
      }
      mentor_settlements: {
        Row: {
          booking_id: string
          created_at: string
          gross_amount_paise: number
          id: string
          mentor_id: string
          net_payout_paise: number
          payout_batch_id: string | null
          payout_status: Database["public"]["Enums"]["settlement_status"]
          payout_utr: string | null
          platform_fee_paise: number
          settled_at: string | null
          tds_deduction_paise: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          created_at?: string
          gross_amount_paise: number
          id?: string
          mentor_id: string
          net_payout_paise: number
          payout_batch_id?: string | null
          payout_status?: Database["public"]["Enums"]["settlement_status"]
          payout_utr?: string | null
          platform_fee_paise?: number
          settled_at?: string | null
          tds_deduction_paise?: number
          updated_at?: string
        }
        Update: {
          booking_id?: string
          created_at?: string
          gross_amount_paise?: number
          id?: string
          mentor_id?: string
          net_payout_paise?: number
          payout_batch_id?: string | null
          payout_status?: Database["public"]["Enums"]["settlement_status"]
          payout_utr?: string | null
          platform_fee_paise?: number
          settled_at?: string | null
          tds_deduction_paise?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mentor_settlements_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mentor_settlements_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      mentor_verification_documents: {
        Row: {
          created_at: string
          document_category: string
          document_type: string
          file_size_bytes: number
          id: string
          masked_identifier: string | null
          mentor_id: string
          mime_type: string
          original_file_name: string
          reviewed_at: string | null
          reviewer_id: string | null
          reviewer_notes: string | null
          sha256_hash: string
          status: string
          storage_bucket: string
          storage_path: string
          updated_at: string
          uploaded_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          document_category: string
          document_type: string
          file_size_bytes: number
          id?: string
          masked_identifier?: string | null
          mentor_id: string
          mime_type: string
          original_file_name: string
          reviewed_at?: string | null
          reviewer_id?: string | null
          reviewer_notes?: string | null
          sha256_hash: string
          status?: string
          storage_bucket?: string
          storage_path: string
          updated_at?: string
          uploaded_at?: string
        }
        Update: {
          created_at?: string
          document_category?: string
          document_type?: string
          file_size_bytes?: number
          id?: string
          masked_identifier?: string | null
          mentor_id?: string
          mime_type?: string
          original_file_name?: string
          reviewed_at?: string | null
          reviewer_id?: string | null
          reviewer_notes?: string | null
          sha256_hash?: string
          status?: string
          storage_bucket?: string
          storage_path?: string
          updated_at?: string
          uploaded_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mentor_verification_documents_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mentor_verification_documents_reviewer_id_fkey"
            columns: ["reviewer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      mentor_verification_events: {
        Row: {
          actor_id: string | null
          actor_role: string
          created_at: string
          event_type: string
          id: string
          is_internal: boolean
          mentor_id: string
          metadata: NonNullable<Json>
          new_status: string | null
          notes: string | null
          previous_status: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          actor_role: string
          created_at?: string
          event_type: string
          id?: string
          is_internal?: boolean
          mentor_id: string
          metadata?: NonNullable<Json>
          new_status?: string | null
          notes?: string | null
          previous_status?: string | null
        }
        Update: {
          actor_id?: string | null
          actor_role?: string
          created_at?: string
          event_type?: string
          id?: string
          is_internal?: boolean
          mentor_id?: string
          metadata?: NonNullable<Json>
          new_status?: string | null
          notes?: string | null
          previous_status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mentor_verification_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mentor_verification_events_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      mentor_work_experiences: {
        Row: {
          company_name: string
          created_at: string
          description: string | null
          employment_type: string
          end_month: number | null
          end_year: number | null
          id: string
          is_current: boolean
          mentor_id: string
          role_title: string
          sort_order: number
          start_month: number | null
          start_year: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_name: string
          created_at?: string
          description?: string | null
          employment_type?: string
          end_month?: number | null
          end_year?: number | null
          id?: string
          is_current?: boolean
          mentor_id: string
          role_title: string
          sort_order?: number
          start_month?: number | null
          start_year?: number | null
          updated_at?: string
        }
        Update: {
          company_name?: string
          created_at?: string
          description?: string | null
          employment_type?: string
          end_month?: number | null
          end_year?: number | null
          id?: string
          is_current?: boolean
          mentor_id?: string
          role_title?: string
          sort_order?: number
          start_month?: number | null
          start_year?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mentor_work_experiences_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          id: string
          idempotency_key: string | null
          read: boolean
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          idempotency_key?: string | null
          read?: boolean
          title: string
          type: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          idempotency_key?: string | null
          read?: boolean
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_transactions: {
        Row: {
          amount_paise: number
          booking_id: string
          created_at: string
          currency: string
          id: string
          idempotency_key: string
          provider: string
          provider_order_id: string
          provider_payment_id: string | null
          raw_payload: Json | null
          status: string
          updated_at: string
          webhook_signature: string | null
        }
        ComputedFields: never
        Insert: {
          amount_paise: number
          booking_id: string
          created_at?: string
          currency?: string
          id?: string
          idempotency_key: string
          provider: string
          provider_order_id: string
          provider_payment_id?: string | null
          raw_payload?: Json | null
          status?: string
          updated_at?: string
          webhook_signature?: string | null
        }
        Update: {
          amount_paise?: number
          booking_id?: string
          created_at?: string
          currency?: string
          id?: string
          idempotency_key?: string
          provider?: string
          provider_order_id?: string
          provider_payment_id?: string | null
          raw_payload?: Json | null
          status?: string
          updated_at?: string
          webhook_signature?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_transactions_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      privacy_purge_requests: {
        Row: {
          completed_at: string | null
          created_at: string
          id: string
          notes: string | null
          request_type: string
          requested_by: string
          scheduled_purge_date: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          request_type: string
          requested_by: string
          scheduled_purge_date?: string | null
          status: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          request_type?: string
          requested_by?: string
          scheduled_purge_date?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "privacy_purge_requests_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "privacy_purge_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          account_status: string
          admin_subrole: Database["public"]["Enums"]["admin_subrole"] | null
          avatar_url: string | null
          bio: string | null
          created_at: string
          email: string
          experience_years: number | null
          full_name: string
          github_url: string | null
          id: string
          linkedin_url: string | null
          onboarding_completed: boolean | null
          phone: string | null
          role: Database["public"]["Enums"]["user_role"]
          segment: Database["public"]["Enums"]["candidate_segment"] | null
          status_reason: string | null
          target_company_tier: string | null
          target_role: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_status?: string
          admin_subrole?: Database["public"]["Enums"]["admin_subrole"] | null
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          email: string
          experience_years?: number | null
          full_name: string
          github_url?: string | null
          id: string
          linkedin_url?: string | null
          onboarding_completed?: boolean | null
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          segment?: Database["public"]["Enums"]["candidate_segment"] | null
          status_reason?: string | null
          target_company_tier?: string | null
          target_role?: string | null
          updated_at?: string
        }
        Update: {
          account_status?: string
          admin_subrole?: Database["public"]["Enums"]["admin_subrole"] | null
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          email?: string
          experience_years?: number | null
          full_name?: string
          github_url?: string | null
          id?: string
          linkedin_url?: string | null
          onboarding_completed?: boolean | null
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          segment?: Database["public"]["Enums"]["candidate_segment"] | null
          status_reason?: string | null
          target_company_tier?: string | null
          target_role?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      readiness_assessments: {
        Row: {
          assessor_id: string | null
          created_at: string
          dimension_scores: NonNullable<Json>
          evidence_coverage: number
          id: string
          is_private: boolean
          overall_score: number
          rubric_version: string
          segment: Database["public"]["Enums"]["candidate_segment"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assessor_id?: string | null
          created_at?: string
          dimension_scores: NonNullable<Json>
          evidence_coverage: number
          id?: string
          is_private?: boolean
          overall_score: number
          rubric_version?: string
          segment: Database["public"]["Enums"]["candidate_segment"]
          user_id: string
        }
        Update: {
          assessor_id?: string | null
          created_at?: string
          dimension_scores?: NonNullable<Json>
          evidence_coverage?: number
          id?: string
          is_private?: boolean
          overall_score?: number
          rubric_version?: string
          segment?: Database["public"]["Enums"]["candidate_segment"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "readiness_assessments_assessor_id_fkey"
            columns: ["assessor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "readiness_assessments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      refunds: {
        Row: {
          amount_paise: number
          booking_id: string | null
          created_at: string
          id: string
          idempotency_key: string
          payment_transaction_id: string | null
          provider_refund_id: string | null
          reason: string
          refund_arn: string | null
          request_id: string | null
          status: Database["public"]["Enums"]["refund_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_paise: number
          booking_id?: string | null
          created_at?: string
          id?: string
          idempotency_key: string
          payment_transaction_id?: string | null
          provider_refund_id?: string | null
          reason: string
          refund_arn?: string | null
          request_id?: string | null
          status?: Database["public"]["Enums"]["refund_status"]
          updated_at?: string
        }
        Update: {
          amount_paise?: number
          booking_id?: string | null
          created_at?: string
          id?: string
          idempotency_key?: string
          payment_transaction_id?: string | null
          provider_refund_id?: string | null
          reason?: string
          refund_arn?: string | null
          request_id?: string | null
          status?: Database["public"]["Enums"]["refund_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "refunds_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "refunds_payment_transaction_id_fkey"
            columns: ["payment_transaction_id"]
            isOneToOne: false
            referencedRelation: "payment_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "refunds_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "smart_match_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      service_approval_events: {
        Row: {
          actor_id: string | null
          actor_role: string
          created_at: string
          id: string
          mentor_id: string
          metadata: NonNullable<Json>
          new_status: string
          previous_status: string | null
          reason: string | null
          service_code: Database["public"]["Enums"]["service_code"]
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          actor_role: string
          created_at?: string
          id?: string
          mentor_id: string
          metadata?: NonNullable<Json>
          new_status: string
          previous_status?: string | null
          reason?: string | null
          service_code: Database["public"]["Enums"]["service_code"]
        }
        Update: {
          actor_id?: string | null
          actor_role?: string
          created_at?: string
          id?: string
          mentor_id?: string
          metadata?: NonNullable<Json>
          new_status?: string
          previous_status?: string | null
          reason?: string | null
          service_code?: Database["public"]["Enums"]["service_code"]
        }
        Relationships: [
          {
            foreignKeyName: "service_approval_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_approval_events_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      service_bundles: {
        Row: {
          bundle_ref: string
          created_at: string
          discount_paise: number
          discount_percentage: number
          expires_at: string
          id: string
          original_amount_paise: number
          paid_amount_paise: number
          payment_reference: string | null
          redeemed_services: number
          status: Database["public"]["Enums"]["bundle_status"]
          student_id: string
          total_services: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bundle_ref: string
          created_at?: string
          discount_paise: number
          discount_percentage: number
          expires_at: string
          id?: string
          original_amount_paise: number
          paid_amount_paise: number
          payment_reference?: string | null
          redeemed_services?: number
          status?: Database["public"]["Enums"]["bundle_status"]
          student_id: string
          total_services?: number
          updated_at?: string
        }
        Update: {
          bundle_ref?: string
          created_at?: string
          discount_paise?: number
          discount_percentage?: number
          expires_at?: string
          id?: string
          original_amount_paise?: number
          paid_amount_paise?: number
          payment_reference?: string | null
          redeemed_services?: number
          status?: Database["public"]["Enums"]["bundle_status"]
          student_id?: string
          total_services?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_bundles_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      services: {
        Row: {
          category: string
          code: Database["public"]["Enums"]["service_code"]
          created_at: string
          deliverable: string
          duration_minutes: number
          format: string
          full_description: string
          id: string
          is_mvp_active: boolean
          is_selectable_for_mentors: boolean
          list_paise: number
          mvp_display_title: string | null
          popular: boolean | null
          prerequisites: string[] | null
          rubric_criteria: string[] | null
          short_description: string
          sla_hours: number
          slug: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: string
          code: Database["public"]["Enums"]["service_code"]
          created_at?: string
          deliverable: string
          duration_minutes: number
          format: string
          full_description: string
          id: string
          is_mvp_active?: boolean
          is_selectable_for_mentors?: boolean
          list_paise: number
          mvp_display_title?: string | null
          popular?: boolean | null
          prerequisites?: string[] | null
          rubric_criteria?: string[] | null
          short_description: string
          sla_hours?: number
          slug: string
          title: string
          updated_at?: string
        }
        Update: {
          category?: string
          code?: Database["public"]["Enums"]["service_code"]
          created_at?: string
          deliverable?: string
          duration_minutes?: number
          format?: string
          full_description?: string
          id?: string
          is_mvp_active?: boolean
          is_selectable_for_mentors?: boolean
          list_paise?: number
          mvp_display_title?: string | null
          popular?: boolean | null
          prerequisites?: string[] | null
          rubric_criteria?: string[] | null
          short_description?: string
          sla_hours?: number
          slug?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      session_attendance: {
        Row: {
          booking_id: string
          created_at: string
          duration_seconds: number | null
          id: string
          joined_at: string
          left_at: string | null
          metadata: Json | null
          role: Database["public"]["Enums"]["user_role"]
          status: Database["public"]["Enums"]["attendance_status"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          created_at?: string
          duration_seconds?: number | null
          id?: string
          joined_at?: string
          left_at?: string | null
          metadata?: Json | null
          role: Database["public"]["Enums"]["user_role"]
          status?: Database["public"]["Enums"]["attendance_status"]
          user_id: string
        }
        Update: {
          booking_id?: string
          created_at?: string
          duration_seconds?: number | null
          id?: string
          joined_at?: string
          left_at?: string | null
          metadata?: Json | null
          role?: Database["public"]["Enums"]["user_role"]
          status?: Database["public"]["Enums"]["attendance_status"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_attendance_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_attendance_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      session_feedback: {
        Row: {
          booking_id: string
          created_at: string
          feedback_text: string | null
          id: string
          is_self_reported: boolean
          mentor_id: string
          rating: number
          recommend_to_peers: boolean
          student_id: string
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          created_at?: string
          feedback_text?: string | null
          id?: string
          is_self_reported?: boolean
          mentor_id: string
          rating: number
          recommend_to_peers?: boolean
          student_id: string
        }
        Update: {
          booking_id?: string
          created_at?: string
          feedback_text?: string | null
          id?: string
          is_self_reported?: boolean
          mentor_id?: string
          rating?: number
          recommend_to_peers?: boolean
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_feedback_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_feedback_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_feedback_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      session_reports: {
        Row: {
          action_items: Json | null
          booking_id: string
          created_at: string
          deliverable_pdf_url: string | null
          deliverable_sha256: string | null
          draft_saved_at: string | null
          growth_areas: string[] | null
          id: string
          is_late: boolean
          is_latest: boolean
          mentor_id: string
          report_status: string
          rubric_scores: NonNullable<Json>
          service_code: Database["public"]["Enums"]["service_code"]
          sla_deadline_at: string
          strengths: string[] | null
          structured_sections: Json | null
          student_id: string
          submitted_at: string
          summary_notes: string
          template_key: string | null
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          action_items?: Json | null
          booking_id: string
          created_at?: string
          deliverable_pdf_url?: string | null
          deliverable_sha256?: string | null
          draft_saved_at?: string | null
          growth_areas?: string[] | null
          id?: string
          is_late?: boolean
          is_latest?: boolean
          mentor_id: string
          report_status?: string
          rubric_scores?: NonNullable<Json>
          service_code: Database["public"]["Enums"]["service_code"]
          sla_deadline_at: string
          strengths?: string[] | null
          structured_sections?: Json | null
          student_id: string
          submitted_at?: string
          summary_notes: string
          template_key?: string | null
          updated_at?: string
          version?: number
        }
        Update: {
          action_items?: Json | null
          booking_id?: string
          created_at?: string
          deliverable_pdf_url?: string | null
          deliverable_sha256?: string | null
          draft_saved_at?: string | null
          growth_areas?: string[] | null
          id?: string
          is_late?: boolean
          is_latest?: boolean
          mentor_id?: string
          report_status?: string
          rubric_scores?: NonNullable<Json>
          service_code?: Database["public"]["Enums"]["service_code"]
          sla_deadline_at?: string
          strengths?: string[] | null
          structured_sections?: Json | null
          student_id?: string
          submitted_at?: string
          summary_notes?: string
          template_key?: string | null
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "session_reports_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_reports_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_reports_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      smart_match_dispatches: {
        Row: {
          created_at: string
          id: string
          match_score: number
          mentor_id: string
          request_id: string
          responded_at: string | null
          status: Database["public"]["Enums"]["dispatch_offer_status"]
          updated_at: string
          wave: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          match_score?: number
          mentor_id: string
          request_id: string
          responded_at?: string | null
          status?: Database["public"]["Enums"]["dispatch_offer_status"]
          updated_at?: string
          wave: number
        }
        Update: {
          created_at?: string
          id?: string
          match_score?: number
          mentor_id?: string
          request_id?: string
          responded_at?: string | null
          status?: Database["public"]["Enums"]["dispatch_offer_status"]
          updated_at?: string
          wave?: number
        }
        Relationships: [
          {
            foreignKeyName: "smart_match_dispatches_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "smart_match_dispatches_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "smart_match_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      smart_match_requests: {
        Row: {
          amount_paise: number
          created_at: string
          current_wave: number
          id: string
          match_reasons: Json | null
          matched_booking_id: string | null
          matched_mentor_id: string | null
          pre_session_notes: string | null
          preferred_windows: NonNullable<Json>
          request_ref: string
          resume_url: string | null
          service_code: Database["public"]["Enums"]["service_code"]
          status: Database["public"]["Enums"]["smart_match_status"]
          student_id: string
          target_role: string | null
          timeout_at: string
          updated_at: string
          wave_1_dispatched_at: string
          wave_2_dispatched_at: string | null
        }
        ComputedFields: never
        Insert: {
          amount_paise: number
          created_at?: string
          current_wave?: number
          id?: string
          match_reasons?: Json | null
          matched_booking_id?: string | null
          matched_mentor_id?: string | null
          pre_session_notes?: string | null
          preferred_windows?: NonNullable<Json>
          request_ref: string
          resume_url?: string | null
          service_code: Database["public"]["Enums"]["service_code"]
          status?: Database["public"]["Enums"]["smart_match_status"]
          student_id: string
          target_role?: string | null
          timeout_at?: string
          updated_at?: string
          wave_1_dispatched_at?: string
          wave_2_dispatched_at?: string | null
        }
        Update: {
          amount_paise?: number
          created_at?: string
          current_wave?: number
          id?: string
          match_reasons?: Json | null
          matched_booking_id?: string | null
          matched_mentor_id?: string | null
          pre_session_notes?: string | null
          preferred_windows?: NonNullable<Json>
          request_ref?: string
          resume_url?: string | null
          service_code?: Database["public"]["Enums"]["service_code"]
          status?: Database["public"]["Enums"]["smart_match_status"]
          student_id?: string
          target_role?: string | null
          timeout_at?: string
          updated_at?: string
          wave_1_dispatched_at?: string
          wave_2_dispatched_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "smart_match_requests_matched_booking_id_fkey"
            columns: ["matched_booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "smart_match_requests_matched_mentor_id_fkey"
            columns: ["matched_mentor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "smart_match_requests_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      student_profiles: {
        Row: {
          career_goals: string[]
          career_stage: string | null
          college_or_company: string | null
          completed_steps: number[]
          education: NonNullable<Json>
          github_url: string | null
          id: string
          interests: string[]
          linkedin_url: string | null
          location: string | null
          notification_preferences: NonNullable<Json>
          onboarding_draft: NonNullable<Json>
          onboarding_step: number
          portfolio_not_applicable: boolean
          portfolio_url: string | null
          primary_challenge: string | null
          privacy_settings: NonNullable<Json>
          resume_file_name: string | null
          resume_url: string | null
          skills: string[]
          target_company_tier: string | null
          target_ctc_lakhs: number | null
          target_domain: string | null
          target_role: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          career_goals?: string[]
          career_stage?: string | null
          college_or_company?: string | null
          completed_steps?: number[]
          education?: NonNullable<Json>
          github_url?: string | null
          id: string
          interests?: string[]
          linkedin_url?: string | null
          location?: string | null
          notification_preferences?: NonNullable<Json>
          onboarding_draft?: NonNullable<Json>
          onboarding_step?: number
          portfolio_not_applicable?: boolean
          portfolio_url?: string | null
          primary_challenge?: string | null
          privacy_settings?: NonNullable<Json>
          resume_file_name?: string | null
          resume_url?: string | null
          skills?: string[]
          target_company_tier?: string | null
          target_ctc_lakhs?: number | null
          target_domain?: string | null
          target_role?: string | null
          updated_at?: string
        }
        Update: {
          career_goals?: string[]
          career_stage?: string | null
          college_or_company?: string | null
          completed_steps?: number[]
          education?: NonNullable<Json>
          github_url?: string | null
          id?: string
          interests?: string[]
          linkedin_url?: string | null
          location?: string | null
          notification_preferences?: NonNullable<Json>
          onboarding_draft?: NonNullable<Json>
          onboarding_step?: number
          portfolio_not_applicable?: boolean
          portfolio_url?: string | null
          primary_challenge?: string | null
          privacy_settings?: NonNullable<Json>
          resume_file_name?: string | null
          resume_url?: string | null
          skills?: string[]
          target_company_tier?: string | null
          target_ctc_lakhs?: number | null
          target_domain?: string | null
          target_role?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_profiles_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      support_messages: {
        Row: {
          created_at: string
          id: string
          is_internal: boolean
          message: string
          sender_id: string
          ticket_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_internal?: boolean
          message: string
          sender_id: string
          ticket_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_internal?: boolean
          message?: string
          sender_id?: string
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_messages_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      support_tickets: {
        Row: {
          assigned_to: string | null
          category: string
          created_at: string
          description: string
          id: string
          priority: Database["public"]["Enums"]["ticket_priority"]
          resolved_at: string | null
          sla_target_response: string
          status: Database["public"]["Enums"]["ticket_status"]
          subject: string
          ticket_ref: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          category?: string
          created_at?: string
          description: string
          id?: string
          priority?: Database["public"]["Enums"]["ticket_priority"]
          resolved_at?: string | null
          sla_target_response?: string
          status?: Database["public"]["Enums"]["ticket_status"]
          subject: string
          ticket_ref: string
          updated_at?: string
          user_id: string
        }
        Update: {
          assigned_to?: string | null
          category?: string
          created_at?: string
          description?: string
          id?: string
          priority?: Database["public"]["Enums"]["ticket_priority"]
          resolved_at?: string | null
          sla_target_response?: string
          status?: Database["public"]["Enums"]["ticket_status"]
          subject?: string
          ticket_ref?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_tickets_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_tickets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_subscriptions: {
        Row: {
          amount_paise: number
          billing_cycle: Database["public"]["Enums"]["billing_cycle"]
          cancel_at_period_end: boolean
          cancelled_at: string | null
          created_at: string
          current_period_end: string
          current_period_start: string
          id: string
          metadata: Json | null
          payment_reference: string | null
          plan: Database["public"]["Enums"]["membership_plan"]
          provider_subscription_id: string | null
          status: Database["public"]["Enums"]["subscription_status"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_paise?: number
          billing_cycle?: Database["public"]["Enums"]["billing_cycle"]
          cancel_at_period_end?: boolean
          cancelled_at?: string | null
          created_at?: string
          current_period_end: string
          current_period_start?: string
          id?: string
          metadata?: Json | null
          payment_reference?: string | null
          plan?: Database["public"]["Enums"]["membership_plan"]
          provider_subscription_id?: string | null
          status?: Database["public"]["Enums"]["subscription_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_paise?: number
          billing_cycle?: Database["public"]["Enums"]["billing_cycle"]
          cancel_at_period_end?: boolean
          cancelled_at?: string | null
          created_at?: string
          current_period_end?: string
          current_period_start?: string
          id?: string
          metadata?: Json | null
          payment_reference?: string | null
          plan?: Database["public"]["Enums"]["membership_plan"]
          provider_subscription_id?: string | null
          status?: Database["public"]["Enums"]["subscription_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      work_email_otp_challenges: {
        Row: {
          attempts: number
          created_at: string
          domain: string
          expires_at: string
          id: string
          is_domain_recognized: boolean
          last_sent_at: string
          max_attempts: number
          otp_hash: string
          user_id: string
          verified_at: string | null
          work_email: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          domain: string
          expires_at: string
          id?: string
          is_domain_recognized?: boolean
          last_sent_at?: string
          max_attempts?: number
          otp_hash: string
          user_id: string
          verified_at?: string | null
          work_email: string
        }
        Update: {
          attempts?: number
          created_at?: string
          domain?: string
          expires_at?: string
          id?: string
          is_domain_recognized?: boolean
          last_sent_at?: string
          max_attempts?: number
          otp_hash?: string
          user_id?: string
          verified_at?: string | null
          work_email?: string
        }
        Relationships: [
          {
            foreignKeyName: "work_email_otp_challenges_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_smart_match_dispatch: {
        Args: {
          p_dispatch_id: string
          p_mentor_id: string
          p_proposed_slot?: string
        }
        Returns: Json
      }
      accept_smart_match_offer: {
        Args: {
          p_mentor_id: string
          p_request_id: string
          p_session_end?: string
          p_session_start?: string
        }
        Returns: Json
      }
      add_support_ticket_message: {
        Args: {
          p_is_internal?: boolean
          p_message: string
          p_sender_id: string
          p_ticket_id: string
        }
        Returns: Json
      }
      admin_review_advancement_application: {
        Args: {
          p_admin_notes?: string
          p_application_id: string
          p_overall_status?: string
          p_pricing_decisions?: Json
          p_proposal_decisions?: Json
        }
        Returns: Json
      }
      admin_review_mentor_verification: {
        Args: {
          p_action: string
          p_internal_notes?: string
          p_mentor_id: string
          p_reviewer_notes?: string
        }
        Returns: Json
      }
      admin_review_service_qualification: {
        Args: {
          p_assessment_id?: string
          p_decision: string
          p_mentor_id: string
          p_reviewer_notes?: string
          p_service_code: Database["public"]["Enums"]["service_code"]
        }
        Returns: Json
      }
      apply_booking_cancellation_policy: {
        Args: {
          p_booking_id: string
          p_cancelling_user_id: string
          p_reason?: string
        }
        Returns: Json
      }
      calculate_mentor_service_checkout_price: {
        Args: {
          p_bundle_service_codes?: Database["public"]["Enums"]["service_code"][]
          p_is_bundle?: boolean
          p_mentor_id?: string
          p_service_code?: Database["public"]["Enums"]["service_code"]
          p_student_id: string
        }
        Returns: Json
      }
      calculate_service_checkout_price: {
        Args: {
          p_bundle_service_codes?: Database["public"]["Enums"]["service_code"][]
          p_is_bundle?: boolean
          p_service_code?: Database["public"]["Enums"]["service_code"]
          p_student_id: string
        }
        Returns: Json
      }
      cancel_membership_subscription: {
        Args: { p_user_id: string }
        Returns: Json
      }
      claim_booking_slot: {
        Args: {
          p_amount_paise: number
          p_mentor_id: string
          p_pre_session_notes?: string
          p_resume_url?: string
          p_service_code: Database["public"]["Enums"]["service_code"]
          p_session_end: string
          p_session_start: string
          p_slot_id: string
          p_student_id: string
        }
        Returns: Json
      }
      co_sign_financial_approval_p12: {
        Args: {
          p_admin_id: string
          p_approval_id: string
          p_approve: boolean
          p_notes?: string
        }
        Returns: Json
      }
      complete_booking_refund: {
        Args: {
          p_provider_refund_id: string
          p_refund_arn?: string
          p_refund_id: string
        }
        Returns: Json
      }
      compute_authoritative_mentor_settlement: {
        Args: {
          p_mentor_id: string
          p_paid_paise: number
          p_service_code: Database["public"]["Enums"]["service_code"]
        }
        Returns: Json
      }
      confirm_booking_payment: {
        Args: {
          p_booking_id: string
          p_meeting_url?: string
          p_payment_reference: string
        }
        Returns: Json
      }
      create_smart_match_request: {
        Args: {
          p_amount_paise: number
          p_pre_session_notes?: string
          p_preferred_windows?: Json
          p_resume_url?: string
          p_service_code: Database["public"]["Enums"]["service_code"]
          p_student_id: string
          p_target_role?: string
        }
        Returns: Json
      }
      create_support_ticket: {
        Args: {
          p_category: string
          p_description: string
          p_priority?: Database["public"]["Enums"]["ticket_priority"]
          p_subject: string
          p_user_id: string
        }
        Returns: Json
      }
      create_system_notification: {
        Args: {
          p_body: string
          p_idempotency_key?: string
          p_title: string
          p_type?: string
          p_user_id: string
        }
        Returns: undefined
      }
      create_test_booking_p10: {
        Args: {
          p_amount_paise: number
          p_booking_id: string
          p_mentor_id: string
          p_service_code: Database["public"]["Enums"]["service_code"]
          p_student_id: string
        }
        Returns: Json
      }
      debug_discount_test: { Args: { p_user_id: string }; Returns: Json }
      escalate_smart_match_wave: {
        Args: { p_request_id: string }
        Returns: Json
      }
      execute_financial_co_signature: {
        Args: {
          p_approval_id: string
          p_approve: boolean
          p_notes?: string
          p_second_approver_id: string
        }
        Returns: Json
      }
      execute_privacy_soft_delete: {
        Args: {
          p_admin_id: string
          p_reason?: string
          p_target_user_id: string
        }
        Returns: Json
      }
      execute_scheduled_retention_purge: {
        Args: { p_admin_id?: string }
        Returns: Json
      }
      execute_student_cancellation_choice: {
        Args: { p_booking_id: string; p_choice: string; p_student_id: string }
        Returns: Json
      }
      get_admin_ops_queues: { Args: { p_admin_id: string }; Returns: Json }
      get_booking_counterpart_profiles: {
        Args: { p_booking_ids?: string[] }
        Returns: {
          avatar_url: string
          booking_id: string
          counterpart_id: string
          counterpart_role: string
          employer: string
          full_name: string
          headline: string
          job_title: string
          slug: string
          verification_status: Database["public"]["Enums"]["verification_status"]
        }[]
      }
      get_dispute_evidence: { Args: { p_booking_id: string }; Returns: Json }
      get_late_reports_operations_queue: {
        Args: Record<PropertyKey, never>
        Returns: {
          booking_id: string
          booking_ref: string
          hours_overdue: number
          mentor_id: string
          mentor_name: string
          report_status: string
          service_code: Database["public"]["Enums"]["service_code"]
          session_end: string
          sla_deadline: string
          student_id: string
          student_name: string
        }[]
      }
      get_launch_gates_readiness_audit: {
        Args: { p_admin_id: string }
        Returns: Json
      }
      get_marketplace_analytics: {
        Args: { p_admin_id: string; p_days_interval?: number }
        Returns: Json
      }
      get_pilot_acceptance_review: {
        Args: { p_admin_id: string }
        Returns: Json
      }
      get_public_mentor_directory: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_public_mentor_profile: {
        Args: { p_identifier: string }
        Returns: Json
      }
      get_test_booking_p11: { Args: { p_booking_id: string }; Returns: Json }
      get_test_refund_p11: { Args: { p_refund_id: string }; Returns: Json }
      get_test_settlement_p10: { Args: { p_booking_id: string }; Returns: Json }
      get_test_settlement_p11: { Args: { p_booking_id: string }; Returns: Json }
      get_user_bundles: { Args: { p_student_id: string }; Returns: Json }
      get_user_membership: { Args: { p_user_id: string }; Returns: Json }
      initiate_booking_refund: {
        Args: {
          p_amount_paise: number
          p_booking_id: string
          p_idempotency_key: string
          p_reason: string
        }
        Returns: Json
      }
      is_admin_user: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_approved_mentor_profile: { Args: { p_uid: string }; Returns: boolean }
      is_mentor_or_admin_user: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      issue_work_email_otp_challenge: {
        Args: {
          p_domain: string
          p_otp_hash: string
          p_ttl_minutes?: number
          p_user_id: string
          p_work_email: string
        }
        Returns: Json
      }
      log_identity_evidence_access: {
        Args: {
          p_evidence_type: string
          p_reason_code?: string
          p_target_id: string
        }
        Returns: string
      }
      process_payment_webhook:
        | {
            Args: {
              p_amount_paise: number
              p_booking_id: string
              p_idempotency_key: string
              p_provider: string
              p_provider_order_id: string
              p_provider_payment_id: string
              p_raw_payload?: Json
              p_signature: string
              p_status: Database["public"]["Enums"]["payment_status"]
            }
            Returns: Json
          }
        | {
            Args: {
              p_amount_paise: number
              p_booking_id: string
              p_idempotency_key: string
              p_provider: string
              p_provider_order_id: string
              p_provider_payment_id: string
              p_raw_payload: Json
              p_signature: string
              p_status: string
            }
            Returns: Json
          }
      purchase_service_bundle: {
        Args: {
          p_payment_reference?: string
          p_service_codes: Database["public"]["Enums"]["service_code"][]
          p_student_id: string
        }
        Returns: Json
      }
      query_admin_audit_logs: {
        Args: { p_admin_id: string; p_limit?: number; p_target_type?: string }
        Returns: Json
      }
      raise_booking_dispute: {
        Args: {
          p_booking_id: string
          p_complaint_text: string
          p_reason_code: string
          p_student_id: string
        }
        Returns: Json
      }
      reconcile_daily_payments: {
        Args: { p_date: string }
        Returns: {
          total_gross_paise: number
          total_mentor_net_paise: number
          total_platform_fees_paise: number
          total_refunded_paise: number
          total_refunds_count: number
          total_transactions: number
        }[]
      }
      record_pilot_decision: {
        Args: { p_admin_id: string; p_decision: string; p_notes?: string }
        Returns: Json
      }
      record_service_assessment_result: {
        Args: {
          p_alignment_score: number
          p_challenger_score: number
          p_coaching_score: number
          p_critical_gates_passed: boolean
          p_evaluation_source?: string
          p_evaluator_feedback: Json
          p_follow_up_prompts: Json
          p_mentor_id: string
          p_per_question_evals?: Json
          p_question_transcripts: Json
          p_service_code: Database["public"]["Enums"]["service_code"]
          p_status: string
          p_total_score: number
        }
        Returns: Json
      }
      redeem_bundle_service: {
        Args: {
          p_booking_id: string
          p_bundle_id: string
          p_service_code: Database["public"]["Enums"]["service_code"]
        }
        Returns: Json
      }
      report_mentor_no_show: {
        Args: { p_booking_id: string; p_student_id: string }
        Returns: Json
      }
      request_user_data_export: {
        Args: { p_admin_id: string; p_target_user_id: string }
        Returns: Json
      }
      resolve_booking_dispute: {
        Args: {
          p_admin_id: string
          p_custom_refund_paise?: number
          p_dispute_id: string
          p_ruling_notes: string
          p_substantiated: boolean
        }
        Returns: Json
      }
      resolve_smart_match_timeout: {
        Args: { p_choice: string; p_request_id: string; p_student_id: string }
        Returns: Json
      }
      set_initial_oauth_role: { Args: { p_role: string }; Returns: Json }
      setup_test_booking_p11: {
        Args: {
          p_amount_paise: number
          p_booking_id: string
          p_mentor_id: string
          p_payment_status?: Database["public"]["Enums"]["payment_status"]
          p_payout_status?: Database["public"]["Enums"]["settlement_status"]
          p_service_code: Database["public"]["Enums"]["service_code"]
          p_session_start_offset_minutes: number
          p_status?: Database["public"]["Enums"]["booking_status"]
          p_student_id: string
        }
        Returns: Json
      }
      submit_mentor_advancement_application: {
        Args: {
          p_justification_notes?: string
          p_mentor_id: string
          p_proposed_custom_services?: Json
          p_requested_pricing?: Json
        }
        Returns: Json
      }
      submit_mentor_onboarding: {
        Args: {
          p_account_number: string
          p_bio: string
          p_current_employer: string
          p_email: string
          p_email_otp_verified: boolean
          p_full_name: string
          p_headline: string
          p_id_document_masked: string
          p_id_document_type: string
          p_ifsc_code: string
          p_job_title: string
          p_linkedin_url: string
          p_payout_method: string
          p_phone: string
          p_selected_domains: string[]
          p_selected_services: string[]
          p_upi_id: string
          p_user_id: string
          p_verification_track: string
          p_weekly_hours: number
          p_work_email: string
          p_work_proof_file_name: string
          p_work_proof_file_url: string
          p_years_of_experience: number
        }
        Returns: Json
      }
      submit_session_feedback: {
        Args: {
          p_booking_id: string
          p_feedback_text?: string
          p_rating: number
          p_recommend_to_peers?: boolean
          p_student_id: string
        }
        Returns: Json
      }
      submit_session_report: {
        Args: {
          p_action_items?: Json
          p_booking_id: string
          p_deliverable_pdf_url?: string
          p_deliverable_sha256?: string
          p_growth_areas?: string[]
          p_mentor_id: string
          p_rubric_scores: Json
          p_strengths?: string[]
          p_summary_notes: string
        }
        Returns: Json
      }
      submit_structured_session_report: {
        Args: {
          p_action_items?: Json
          p_booking_id: string
          p_deliverable_pdf_url?: string
          p_deliverable_sha256?: string
          p_growth_areas?: string[]
          p_mentor_id: string
          p_rubric_scores: Json
          p_strengths?: string[]
          p_structured_sections?: Json
          p_summary_notes: string
          p_template_key?: string
        }
        Returns: Json
      }
      submit_student_onboarding: {
        Args: {
          p_dimension_scores: Json
          p_github_url: string
          p_linkedin_url: string
          p_overall_score: number
          p_segment: string
          p_target_company_tier: string
          p_target_ctc: number
          p_target_role: string
          p_user_id: string
        }
        Returns: Json
      }
      submit_student_profile_onboarding: {
        Args: {
          p_career_goals?: string[]
          p_college_or_company?: string
          p_dimension_scores?: Json
          p_education?: Json
          p_full_name?: string
          p_github_url?: string
          p_interests?: string[]
          p_linkedin_url?: string
          p_location?: string
          p_overall_score?: number
          p_phone?: string
          p_portfolio_url?: string
          p_primary_challenge?: string
          p_resume_file_name?: string
          p_resume_url?: string
          p_segment: string
          p_skills?: string[]
          p_target_company_tier: string
          p_target_ctc?: number
          p_target_domain?: string
          p_target_role: string
          p_user_id: string
        }
        Returns: Json
      }
      subscribe_membership_plan: {
        Args: {
          p_billing_cycle?: Database["public"]["Enums"]["billing_cycle"]
          p_payment_reference?: string
          p_plan: Database["public"]["Enums"]["membership_plan"]
          p_user_id: string
        }
        Returns: Json
      }
      verify_database_recovery_drill: {
        Args: { p_admin_id: string; p_drill_type?: string }
        Returns: Json
      }
      verify_work_email_otp_challenge: {
        Args: { p_otp_hash: string; p_user_id: string; p_work_email: string }
        Returns: Json
      }
    }
    Enums: {
      admin_subrole:
        | "super_admin"
        | "ops_agent"
        | "reviewer"
        | "finance_controller"
      approval_status:
        | "pending"
        | "first_approved"
        | "fully_approved"
        | "rejected"
      attendance_status: "joined" | "completed" | "no_show" | "dropped_early"
      billing_cycle: "monthly" | "yearly"
      booking_status:
        | "draft"
        | "held"
        | "confirmed"
        | "in_progress"
        | "completed"
        | "cancelled"
        | "refunded"
      bundle_status:
        | "active"
        | "partially_redeemed"
        | "fully_redeemed"
        | "expired"
        | "cancelled"
      candidate_segment:
        | "student"
        | "fresh_graduate"
        | "early_career"
        | "career_switcher"
      dispatch_offer_status:
        | "dispatched"
        | "accepted"
        | "declined"
        | "missed"
        | "expired"
      dispute_status:
        | "opened"
        | "under_review"
        | "evidence_pending"
        | "resolved_refund"
        | "resolved_rejected"
        | "cancelled"
      membership_plan: "free" | "pro" | "elite"
      payment_status:
        | "unpaid"
        | "authorized"
        | "captured"
        | "refunded"
        | "failed"
      refund_status: "initiated" | "processing" | "completed" | "failed"
      service_code:
        | "S01"
        | "S02"
        | "S03"
        | "S04"
        | "S05"
        | "S06"
        | "S07"
        | "S08"
        | "S09"
        | "S10"
        | "V01"
        | "A01"
        | "A02"
        | "A03"
        | "A04"
      settlement_status:
        | "accrued"
        | "in_escrow"
        | "eligible_for_payout"
        | "processing"
        | "settled"
        | "on_hold"
        | "forfeited"
      smart_match_status:
        | "pending"
        | "wave_1"
        | "wave_2"
        | "matched"
        | "timeout_fallback"
        | "cancelled"
        | "refunded"
      subscription_status: "active" | "past_due" | "cancelled" | "expired"
      ticket_priority: "low" | "normal" | "high" | "urgent"
      ticket_status:
        | "open"
        | "in_progress"
        | "waiting_on_user"
        | "resolved"
        | "closed"
      user_role: "student" | "mentor" | "admin"
      verification_status: "pending" | "in_review" | "approved" | "rejected"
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
      admin_subrole: [
        "super_admin",
        "ops_agent",
        "reviewer",
        "finance_controller",
      ],
      approval_status: [
        "pending",
        "first_approved",
        "fully_approved",
        "rejected",
      ],
      attendance_status: ["joined", "completed", "no_show", "dropped_early"],
      billing_cycle: ["monthly", "yearly"],
      booking_status: [
        "draft",
        "held",
        "confirmed",
        "in_progress",
        "completed",
        "cancelled",
        "refunded",
      ],
      bundle_status: [
        "active",
        "partially_redeemed",
        "fully_redeemed",
        "expired",
        "cancelled",
      ],
      candidate_segment: [
        "student",
        "fresh_graduate",
        "early_career",
        "career_switcher",
      ],
      dispatch_offer_status: [
        "dispatched",
        "accepted",
        "declined",
        "missed",
        "expired",
      ],
      dispute_status: [
        "opened",
        "under_review",
        "evidence_pending",
        "resolved_refund",
        "resolved_rejected",
        "cancelled",
      ],
      membership_plan: ["free", "pro", "elite"],
      payment_status: [
        "unpaid",
        "authorized",
        "captured",
        "refunded",
        "failed",
      ],
      refund_status: ["initiated", "processing", "completed", "failed"],
      service_code: [
        "S01",
        "S02",
        "S03",
        "S04",
        "S05",
        "S06",
        "S07",
        "S08",
        "S09",
        "S10",
        "V01",
        "A01",
        "A02",
        "A03",
        "A04",
      ],
      settlement_status: [
        "accrued",
        "in_escrow",
        "eligible_for_payout",
        "processing",
        "settled",
        "on_hold",
        "forfeited",
      ],
      smart_match_status: [
        "pending",
        "wave_1",
        "wave_2",
        "matched",
        "timeout_fallback",
        "cancelled",
        "refunded",
      ],
      subscription_status: ["active", "past_due", "cancelled", "expired"],
      ticket_priority: ["low", "normal", "high", "urgent"],
      ticket_status: [
        "open",
        "in_progress",
        "waiting_on_user",
        "resolved",
        "closed",
      ],
      user_role: ["student", "mentor", "admin"],
      verification_status: ["pending", "in_review", "approved", "rejected"],
    },
  },
} as const
