
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "ai_concepts": {
                  Row: {
                    "created_at": string,"id": string,"position": number,"resource_done_at": string | null,"resource_title": string,"resource_url": string,"review_on": string | null,"stage": number,"started_on": string | null,"status": Database["public"]['Enums']["concept_status"],"title": string,"tried_at": string | null,"try_this": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"position": number,"resource_done_at"?: string | null,"resource_title"?: string,"resource_url"?: string,"review_on"?: string | null,"stage": number,"started_on"?: string | null,"status"?: Database["public"]['Enums']["concept_status"],"title": string,"tried_at"?: string | null,"try_this"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"position"?: number,"resource_done_at"?: string | null,"resource_title"?: string,"resource_url"?: string,"review_on"?: string | null,"stage"?: number,"started_on"?: string | null,"status"?: Database["public"]['Enums']["concept_status"],"title"?: string,"tried_at"?: string | null,"try_this"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"ai_explanations": {
                  Row: {
                    "concept_id": string,"created_at": string,"date": string,"id": string,"result": Database["public"]['Enums']["explanation_result"] | null,"text": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "concept_id": string,"created_at"?: string,"date": string,"id"?: string,"result"?: Database["public"]['Enums']["explanation_result"] | null,"text"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "concept_id"?: string,"created_at"?: string,"date"?: string,"id"?: string,"result"?: Database["public"]['Enums']["explanation_result"] | null,"text"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_explanations_concept_id_user_id_fkey"
      columns: ["concept_id","user_id"]
isOneToOne: false
      referencedRelation: "ai_concepts"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"ai_projects": {
                  Row: {
                    "broke": string,"built": string,"created_at": string,"finished_on": string | null,"goal": string,"id": string,"latest_note": string,"learned": string,"monthly": boolean,"started_on": string,"status": Database["public"]['Enums']["project_status"],"title": string,"updated_at": string,"url": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "broke"?: string,"built"?: string,"created_at"?: string,"finished_on"?: string | null,"goal"?: string,"id"?: string,"latest_note"?: string,"learned"?: string,"monthly"?: boolean,"started_on"?: string,"status"?: Database["public"]['Enums']["project_status"],"title": string,"updated_at"?: string,"url"?: string | null,"user_id"?: string
                  }
                  Update: {
                    "broke"?: string,"built"?: string,"created_at"?: string,"finished_on"?: string | null,"goal"?: string,"id"?: string,"latest_note"?: string,"learned"?: string,"monthly"?: boolean,"started_on"?: string,"status"?: Database["public"]['Enums']["project_status"],"title"?: string,"updated_at"?: string,"url"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"assignment_steps": {
                  Row: {
                    "assignment_id": string,"created_at": string,"done_at": string | null,"done_with_assignment": boolean,"id": string,"minutes": number,"moved_by_hand": boolean,"planned_date": string | null,"position": number,"title": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assignment_id": string,"created_at"?: string,"done_at"?: string | null,"done_with_assignment"?: boolean,"id"?: string,"minutes": number,"moved_by_hand"?: boolean,"planned_date"?: string | null,"position": number,"title": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "assignment_id"?: string,"created_at"?: string,"done_at"?: string | null,"done_with_assignment"?: boolean,"id"?: string,"minutes"?: number,"moved_by_hand"?: boolean,"planned_date"?: string | null,"position"?: number,"title"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "assignment_steps_assignment_id_user_id_fkey"
      columns: ["assignment_id","user_id"]
isOneToOne: false
      referencedRelation: "assignments"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"assignments": {
                  Row: {
                    "ask_again_on": string | null,"course": string,"created_at": string,"description": string,"done_at": string | null,"due_date": string,"feed_uid": string | null,"id": string,"last_seen_at": string | null,"title": string,"updated_at": string,"url": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ask_again_on"?: string | null,"course"?: string,"created_at"?: string,"description"?: string,"done_at"?: string | null,"due_date": string,"feed_uid"?: string | null,"id"?: string,"last_seen_at"?: string | null,"title": string,"updated_at"?: string,"url"?: string | null,"user_id"?: string
                  }
                  Update: {
                    "ask_again_on"?: string | null,"course"?: string,"created_at"?: string,"description"?: string,"done_at"?: string | null,"due_date"?: string,"feed_uid"?: string | null,"id"?: string,"last_seen_at"?: string | null,"title"?: string,"updated_at"?: string,"url"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"body_weights": {
                  Row: {
                    "created_at": string,"date": string,"id": string,"updated_at": string,"user_id": string,"weight": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"date": string,"id"?: string,"updated_at"?: string,"user_id"?: string,"weight": number
                  }
                  Update: {
                    "created_at"?: string,"date"?: string,"id"?: string,"updated_at"?: string,"user_id"?: string,"weight"?: number
                  }
                  Relationships: [
                    
                  ]
                },"book_responses": {
                  Row: {
                    "argument": string,"best_reply": string,"book_id": string,"claim": string,"created_at": string,"finished_at": string | null,"id": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "argument"?: string,"best_reply"?: string,"book_id": string,"claim"?: string,"created_at"?: string,"finished_at"?: string | null,"id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "argument"?: string,"best_reply"?: string,"book_id"?: string,"claim"?: string,"created_at"?: string,"finished_at"?: string | null,"id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "book_responses_book_id_user_id_fkey"
      columns: ["book_id","user_id"]
isOneToOne: false
      referencedRelation: "books"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"books": {
                  Row: {
                    "author": string,"created_at": string,"finished_on": string | null,"id": string,"position": number,"started_on": string | null,"status": Database["public"]['Enums']["book_status"],"title": string,"total_pages": number | null,"updated_at": string,"url": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author"?: string,"created_at"?: string,"finished_on"?: string | null,"id"?: string,"position"?: number,"started_on"?: string | null,"status"?: Database["public"]['Enums']["book_status"],"title": string,"total_pages"?: number | null,"updated_at"?: string,"url"?: string | null,"user_id"?: string
                  }
                  Update: {
                    "author"?: string,"created_at"?: string,"finished_on"?: string | null,"id"?: string,"position"?: number,"started_on"?: string | null,"status"?: Database["public"]['Enums']["book_status"],"title"?: string,"total_pages"?: number | null,"updated_at"?: string,"url"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"check_ins": {
                  Row: {
                    "created_at": string,"decided_at": string | null,"decision": Database["public"]['Enums']["check_in_decision"] | null,"energy": number | null,"hunger": number | null,"id": string,"notes": string,"pain": boolean,"period_end": string,"period_start": string,"reason": string,"sleep": number | null,"suggestion": Json | null,"updated_at": string,"user_id": string,"waist_in": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"decided_at"?: string | null,"decision"?: Database["public"]['Enums']["check_in_decision"] | null,"energy"?: number | null,"hunger"?: number | null,"id"?: string,"notes"?: string,"pain"?: boolean,"period_end": string,"period_start": string,"reason"?: string,"sleep"?: number | null,"suggestion"?: Json | null,"updated_at"?: string,"user_id"?: string,"waist_in"?: number | null
                  }
                  Update: {
                    "created_at"?: string,"decided_at"?: string | null,"decision"?: Database["public"]['Enums']["check_in_decision"] | null,"energy"?: number | null,"hunger"?: number | null,"id"?: string,"notes"?: string,"pain"?: boolean,"period_end"?: string,"period_start"?: string,"reason"?: string,"sleep"?: number | null,"suggestion"?: Json | null,"updated_at"?: string,"user_id"?: string,"waist_in"?: number | null
                  }
                  Relationships: [
                    
                  ]
                },"club_events": {
                  Row: {
                    "budget": number | null,"created_at": string,"date": string,"id": string,"notes": string,"spent": number,"title": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "budget"?: number | null,"created_at"?: string,"date": string,"id"?: string,"notes"?: string,"spent"?: number,"title": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "budget"?: number | null,"created_at"?: string,"date"?: string,"id"?: string,"notes"?: string,"spent"?: number,"title"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"club_goals": {
                  Row: {
                    "created_at": string,"current_number": number,"done_at": string | null,"id": string,"measured": boolean,"position": number,"snoozed_until": string | null,"target_number": number | null,"term": string,"title": string,"unit": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"current_number"?: number,"done_at"?: string | null,"id"?: string,"measured"?: boolean,"position"?: number,"snoozed_until"?: string | null,"target_number"?: number | null,"term"?: string,"title": string,"unit"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"current_number"?: number,"done_at"?: string | null,"id"?: string,"measured"?: boolean,"position"?: number,"snoozed_until"?: string | null,"target_number"?: number | null,"term"?: string,"title"?: string,"unit"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"club_handover_notes": {
                  Row: {
                    "change": string,"created_at": string,"details": string,"event_id": string | null,"id": string,"title": string,"updated_at": string,"user_id": string,"worked": string
                  }
                  ComputedFields: never
                  Insert: {
                    "change"?: string,"created_at"?: string,"details"?: string,"event_id"?: string | null,"id"?: string,"title": string,"updated_at"?: string,"user_id"?: string,"worked"?: string
                  }
                  Update: {
                    "change"?: string,"created_at"?: string,"details"?: string,"event_id"?: string | null,"id"?: string,"title"?: string,"updated_at"?: string,"user_id"?: string,"worked"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "club_handover_notes_event_id_user_id_fkey"
      columns: ["event_id","user_id"]
isOneToOne: false
      referencedRelation: "club_events"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"club_meetings": {
                  Row: {
                    "agenda": string,"created_at": string,"date": string,"id": string,"notes": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agenda"?: string,"created_at"?: string,"date": string,"id"?: string,"notes"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "agenda"?: string,"created_at"?: string,"date"?: string,"id"?: string,"notes"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"club_people": {
                  Row: {
                    "active": boolean,"created_at": string,"id": string,"lead_id": string | null,"name": string,"position": number,"role": Database["public"]['Enums']["club_role"],"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"lead_id"?: string | null,"name"?: string,"position"?: number,"role": Database["public"]['Enums']["club_role"],"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"lead_id"?: string | null,"name"?: string,"position"?: number,"role"?: Database["public"]['Enums']["club_role"],"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "club_people_lead_id_user_id_fkey"
      columns: ["lead_id","user_id"]
isOneToOne: false
      referencedRelation: "club_people"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"club_reviews": {
                  Row: {
                    "created_at": string,"hand_off": string,"id": string,"moved": string,"reviewed_on": string,"stuck": string,"updated_at": string,"user_id": string,"week_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"hand_off"?: string,"id"?: string,"moved"?: string,"reviewed_on": string,"stuck"?: string,"updated_at"?: string,"user_id"?: string,"week_start": string
                  }
                  Update: {
                    "created_at"?: string,"hand_off"?: string,"id"?: string,"moved"?: string,"reviewed_on"?: string,"stuck"?: string,"updated_at"?: string,"user_id"?: string,"week_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"club_tasks": {
                  Row: {
                    "created_at": string,"done_at": string | null,"due_date": string | null,"event_id": string | null,"goal_id": string | null,"id": string,"keep_until": string | null,"meeting_id": string | null,"owner_kind": Database["public"]['Enums']["club_owner_kind"],"person_id": string | null,"position": number,"title": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"done_at"?: string | null,"due_date"?: string | null,"event_id"?: string | null,"goal_id"?: string | null,"id"?: string,"keep_until"?: string | null,"meeting_id"?: string | null,"owner_kind"?: Database["public"]['Enums']["club_owner_kind"],"person_id"?: string | null,"position"?: number,"title": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"done_at"?: string | null,"due_date"?: string | null,"event_id"?: string | null,"goal_id"?: string | null,"id"?: string,"keep_until"?: string | null,"meeting_id"?: string | null,"owner_kind"?: Database["public"]['Enums']["club_owner_kind"],"person_id"?: string | null,"position"?: number,"title"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "club_tasks_event_id_user_id_fkey"
      columns: ["event_id","user_id"]
isOneToOne: false
      referencedRelation: "club_events"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "club_tasks_goal_id_user_id_fkey"
      columns: ["goal_id","user_id"]
isOneToOne: false
      referencedRelation: "club_goals"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "club_tasks_meeting_id_user_id_fkey"
      columns: ["meeting_id","user_id"]
isOneToOne: false
      referencedRelation: "club_meetings"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "club_tasks_person_id_user_id_fkey"
      columns: ["person_id","user_id"]
isOneToOne: false
      referencedRelation: "club_people"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"exercises": {
                  Row: {
                    "equipment": string,"id": string,"name": string,"primary_muscles": (string)[],"secondary_muscles": (string)[],"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "equipment"?: string,"id"?: string,"name": string,"primary_muscles"?: (string)[],"secondary_muscles"?: (string)[],"slug": string
                  }
                  Update: {
                    "equipment"?: string,"id"?: string,"name"?: string,"primary_muscles"?: (string)[],"secondary_muscles"?: (string)[],"slug"?: string
                  }
                  Relationships: [
                    
                  ]
                },"food_logs": {
                  Row: {
                    "carbs": number,"created_at": string,"date": string,"entry_method": Database["public"]['Enums']["food_entry_method"],"fat": number,"food_id": string | null,"food_name": string,"grams": number,"id": string,"kcal": number,"meal": Database["public"]['Enums']["meal"],"protein": number,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "carbs": number,"created_at"?: string,"date": string,"entry_method"?: Database["public"]['Enums']["food_entry_method"],"fat": number,"food_id"?: string | null,"food_name": string,"grams": number,"id"?: string,"kcal": number,"meal": Database["public"]['Enums']["meal"],"protein": number,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "carbs"?: number,"created_at"?: string,"date"?: string,"entry_method"?: Database["public"]['Enums']["food_entry_method"],"fat"?: number,"food_id"?: string | null,"food_name"?: string,"grams"?: number,"id"?: string,"kcal"?: number,"meal"?: Database["public"]['Enums']["meal"],"protein"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "food_logs_food_id_fkey"
      columns: ["food_id"]
isOneToOne: false
      referencedRelation: "foods"
      referencedColumns: ["id"]
    }
                  ]
                },"foods": {
                  Row: {
                    "barcode": string | null,"carbs": number,"created_at": string,"fat": number,"id": string,"kcal": number,"name": string,"owner_id": string | null,"protein": number,"source": string,"unit": string,"unit_grams": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "barcode"?: string | null,"carbs": number,"created_at"?: string,"fat": number,"id"?: string,"kcal": number,"name": string,"owner_id"?: string | null,"protein": number,"source"?: string,"unit": string,"unit_grams": number,"updated_at"?: string
                  }
                  Update: {
                    "barcode"?: string | null,"carbs"?: number,"created_at"?: string,"fat"?: number,"id"?: string,"kcal"?: number,"name"?: string,"owner_id"?: string | null,"protein"?: number,"source"?: string,"unit"?: string,"unit_grams"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"goal_settings": {
                  Row: {
                    "ai_minutes": number,"club_minutes": number,"created_at": string,"heavy_daily_minutes": number,"id": string,"pages_per_day": number,"philosophy_minutes": number,"updated_at": string,"user_id": string,"weekly_budget_minutes": number
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_minutes"?: number,"club_minutes"?: number,"created_at"?: string,"heavy_daily_minutes"?: number,"id"?: string,"pages_per_day"?: number,"philosophy_minutes"?: number,"updated_at"?: string,"user_id"?: string,"weekly_budget_minutes"?: number
                  }
                  Update: {
                    "ai_minutes"?: number,"club_minutes"?: number,"created_at"?: string,"heavy_daily_minutes"?: number,"id"?: string,"pages_per_day"?: number,"philosophy_minutes"?: number,"updated_at"?: string,"user_id"?: string,"weekly_budget_minutes"?: number
                  }
                  Relationships: [
                    
                  ]
                },"idea_cards": {
                  Row: {
                    "book_id": string | null,"created_at": string,"id": string,"meaning": string,"page": number | null,"quote": string,"stance": Database["public"]['Enums']["stance"],"updated_at": string,"user_id": string,"why": string
                  }
                  ComputedFields: never
                  Insert: {
                    "book_id"?: string | null,"created_at"?: string,"id"?: string,"meaning"?: string,"page"?: number | null,"quote"?: string,"stance"?: Database["public"]['Enums']["stance"],"updated_at"?: string,"user_id"?: string,"why"?: string
                  }
                  Update: {
                    "book_id"?: string | null,"created_at"?: string,"id"?: string,"meaning"?: string,"page"?: number | null,"quote"?: string,"stance"?: Database["public"]['Enums']["stance"],"updated_at"?: string,"user_id"?: string,"why"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "idea_cards_book_id_user_id_fkey"
      columns: ["book_id","user_id"]
isOneToOne: false
      referencedRelation: "books"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"practices": {
                  Row: {
                    "closed_at": string | null,"created_at": string,"days_done": (string)[],"id": string,"idea_card_id": string,"reflection": string,"start_date": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "closed_at"?: string | null,"created_at"?: string,"days_done"?: (string)[],"id"?: string,"idea_card_id": string,"reflection"?: string,"start_date": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "closed_at"?: string | null,"created_at"?: string,"days_done"?: (string)[],"id"?: string,"idea_card_id"?: string,"reflection"?: string,"start_date"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "practices_idea_card_id_user_id_fkey"
      columns: ["idea_card_id","user_id"]
isOneToOne: false
      referencedRelation: "idea_cards"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"profile": {
                  Row: {
                    "birth_year": number | null,"created_at": string,"height_in": number | null,"id": string,"timezone": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "birth_year"?: number | null,"created_at"?: string,"height_in"?: number | null,"id"?: string,"timezone"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "birth_year"?: number | null,"created_at"?: string,"height_in"?: number | null,"id"?: string,"timezone"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"progress_photos": {
                  Row: {
                    "angle": Database["public"]['Enums']["photo_angle"],"check_in_id": string,"created_at": string,"id": string,"storage_path": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "angle": Database["public"]['Enums']["photo_angle"],"check_in_id": string,"created_at"?: string,"id"?: string,"storage_path": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "angle"?: Database["public"]['Enums']["photo_angle"],"check_in_id"?: string,"created_at"?: string,"id"?: string,"storage_path"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "progress_photos_check_in_id_user_id_fkey"
      columns: ["check_in_id","user_id"]
isOneToOne: false
      referencedRelation: "check_ins"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"reading_logs": {
                  Row: {
                    "book_id": string,"created_at": string,"date": string,"from_page": number,"id": string,"minutes": number | null,"to_page": number,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "book_id": string,"created_at"?: string,"date": string,"from_page": number,"id"?: string,"minutes"?: number | null,"to_page": number,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "book_id"?: string,"created_at"?: string,"date"?: string,"from_page"?: number,"id"?: string,"minutes"?: number | null,"to_page"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reading_logs_book_id_user_id_fkey"
      columns: ["book_id","user_id"]
isOneToOne: false
      referencedRelation: "books"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"saved_meal_items": {
                  Row: {
                    "created_at": string,"food_id": string,"grams": number,"id": string,"saved_meal_id": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"food_id": string,"grams": number,"id"?: string,"saved_meal_id": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"food_id"?: string,"grams"?: number,"id"?: string,"saved_meal_id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "saved_meal_items_food_id_fkey"
      columns: ["food_id"]
isOneToOne: false
      referencedRelation: "foods"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "saved_meal_items_saved_meal_id_user_id_fkey"
      columns: ["saved_meal_id","user_id"]
isOneToOne: false
      referencedRelation: "saved_meals"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"saved_meals": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"sleep_goals": {
                  Row: {
                    "bedtime": string,"created_at": string,"id": string,"start_date": string,"updated_at": string,"user_id": string,"wake_time": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bedtime": string,"created_at"?: string,"id"?: string,"start_date": string,"updated_at"?: string,"user_id"?: string,"wake_time": string
                  }
                  Update: {
                    "bedtime"?: string,"created_at"?: string,"id"?: string,"start_date"?: string,"updated_at"?: string,"user_id"?: string,"wake_time"?: string
                  }
                  Relationships: [
                    
                  ]
                },"sleep_logs": {
                  Row: {
                    "asleep_at": string,"awake_at": string,"created_at": string,"id": string,"updated_at": string,"user_id": string,"wake_date": string
                  }
                  ComputedFields: never
                  Insert: {
                    "asleep_at": string,"awake_at": string,"created_at"?: string,"id"?: string,"updated_at"?: string,"user_id"?: string,"wake_date": string
                  }
                  Update: {
                    "asleep_at"?: string,"awake_at"?: string,"created_at"?: string,"id"?: string,"updated_at"?: string,"user_id"?: string,"wake_date"?: string
                  }
                  Relationships: [
                    
                  ]
                },"study_settings": {
                  Row: {
                    "created_at": string,"daily_cap_minutes": number,"id": string,"last_spread_on": string | null,"last_sync_failed_at": string | null,"last_synced_at": string | null,"stop_time": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"daily_cap_minutes"?: number,"id"?: string,"last_spread_on"?: string | null,"last_sync_failed_at"?: string | null,"last_synced_at"?: string | null,"stop_time"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"daily_cap_minutes"?: number,"id"?: string,"last_spread_on"?: string | null,"last_sync_failed_at"?: string | null,"last_synced_at"?: string | null,"stop_time"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"targets": {
                  Row: {
                    "calories": number,"carbs_g": number,"created_at": string,"fat_g": number,"id": string,"phase": string,"protein_g": number,"reason": string,"start_date": string,"updated_at": string,"user_id": string,"water_oz": number
                  }
                  ComputedFields: never
                  Insert: {
                    "calories": number,"carbs_g": number,"created_at"?: string,"fat_g": number,"id"?: string,"phase"?: string,"protein_g": number,"reason"?: string,"start_date": string,"updated_at"?: string,"user_id"?: string,"water_oz": number
                  }
                  Update: {
                    "calories"?: number,"carbs_g"?: number,"created_at"?: string,"fat_g"?: number,"id"?: string,"phase"?: string,"protein_g"?: number,"reason"?: string,"start_date"?: string,"updated_at"?: string,"user_id"?: string,"water_oz"?: number
                  }
                  Relationships: [
                    
                  ]
                },"template_items": {
                  Row: {
                    "created_at": string,"exercise_id": string,"id": string,"position": number,"reps_max": number,"reps_min": number,"rest_seconds": number,"sets": number,"template_id": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"exercise_id": string,"id"?: string,"position": number,"reps_max"?: number,"reps_min"?: number,"rest_seconds"?: number,"sets"?: number,"template_id": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"exercise_id"?: string,"id"?: string,"position"?: number,"reps_max"?: number,"reps_min"?: number,"rest_seconds"?: number,"sets"?: number,"template_id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "template_items_exercise_id_fkey"
      columns: ["exercise_id"]
isOneToOne: false
      referencedRelation: "exercises"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "template_items_template_id_user_id_fkey"
      columns: ["template_id","user_id"]
isOneToOne: false
      referencedRelation: "templates"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"templates": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"position": number,"suggested": boolean,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"position"?: number,"suggested"?: boolean,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"position"?: number,"suggested"?: boolean,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"water_logs": {
                  Row: {
                    "created_at": string,"date": string,"id": string,"ounces": number,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"date": string,"id"?: string,"ounces": number,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"date"?: string,"id"?: string,"ounces"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"week_modes": {
                  Row: {
                    "created_at": string,"id": string,"mode": Database["public"]['Enums']["week_mode"],"set_by_hand": boolean,"updated_at": string,"user_id": string,"week_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"mode": Database["public"]['Enums']["week_mode"],"set_by_hand"?: boolean,"updated_at"?: string,"user_id"?: string,"week_start": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"mode"?: Database["public"]['Enums']["week_mode"],"set_by_hand"?: boolean,"updated_at"?: string,"user_id"?: string,"week_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"workout_sets": {
                  Row: {
                    "created_at": string,"done": boolean,"exercise_id": string,"exercise_position": number,"id": string,"reps": number | null,"reps_max": number | null,"reps_min": number | null,"rest_seconds": number | null,"set_number": number,"updated_at": string,"user_id": string,"weight": number | null,"workout_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"done"?: boolean,"exercise_id": string,"exercise_position"?: number,"id"?: string,"reps"?: number | null,"reps_max"?: number | null,"reps_min"?: number | null,"rest_seconds"?: number | null,"set_number": number,"updated_at"?: string,"user_id"?: string,"weight"?: number | null,"workout_id": string
                  }
                  Update: {
                    "created_at"?: string,"done"?: boolean,"exercise_id"?: string,"exercise_position"?: number,"id"?: string,"reps"?: number | null,"reps_max"?: number | null,"reps_min"?: number | null,"rest_seconds"?: number | null,"set_number"?: number,"updated_at"?: string,"user_id"?: string,"weight"?: number | null,"workout_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "workout_sets_exercise_id_fkey"
      columns: ["exercise_id"]
isOneToOne: false
      referencedRelation: "exercises"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "workout_sets_workout_id_user_id_fkey"
      columns: ["workout_id","user_id"]
isOneToOne: false
      referencedRelation: "workouts"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"workouts": {
                  Row: {
                    "created_at": string,"date": string,"finished_at": string | null,"id": string,"name": string,"notes": string,"started_at": string,"template_id": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"date": string,"finished_at"?: string | null,"id"?: string,"name"?: string,"notes"?: string,"started_at"?: string,"template_id"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"date"?: string,"finished_at"?: string | null,"id"?: string,"name"?: string,"notes"?: string,"started_at"?: string,"template_id"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "workouts_template_id_user_id_fkey"
      columns: ["template_id","user_id"]
isOneToOne: false
      referencedRelation: "templates"
      referencedColumns: ["id","user_id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            [_ in never]: never
          }
          Enums: {
            "book_status": "want"|"reading"|"finished","check_in_decision": "accepted"|"rejected","club_owner_kind": "me"|"person"|"unassigned","club_role": "vice_president"|"secretary"|"treasurer"|"pr_manager"|"secondary_secretary"|"secondary_treasurer"|"pr_assistant","concept_status": "waiting"|"active"|"review"|"clear"|"skipped","explanation_result": "clear"|"not_yet","food_entry_method": "search"|"barcode"|"saved_meal"|"photo","meal": "breakfast"|"lunch"|"snack"|"dinner","photo_angle": "front"|"side"|"back","project_status": "active"|"finished","stance": "agree"|"disagree"|"unsure","week_mode": "normal"|"heavy"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "book_status": ["want", "reading", "finished"],"check_in_decision": ["accepted", "rejected"],"club_owner_kind": ["me", "person", "unassigned"],"club_role": ["vice_president", "secretary", "treasurer", "pr_manager", "secondary_secretary", "secondary_treasurer", "pr_assistant"],"concept_status": ["waiting", "active", "review", "clear", "skipped"],"explanation_result": ["clear", "not_yet"],"food_entry_method": ["search", "barcode", "saved_meal", "photo"],"meal": ["breakfast", "lunch", "snack", "dinner"],"photo_angle": ["front", "side", "back"],"project_status": ["active", "finished"],"stance": ["agree", "disagree", "unsure"],"week_mode": ["normal", "heavy"]
          }
        }
} as const
