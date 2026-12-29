-- ============================================================================
-- UniRes: South African University Residence & Student Accommodation Platform
-- Migration: 001_init.sql (Idempotent)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Dedicated non-exposed schema for internal RLS helper functions
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

-- ============================================================================
-- 1. CORE TABLES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL UNIQUE,
    phone TEXT,
    id_or_passport_number TEXT,
    role TEXT NOT NULL DEFAULT 'student'
        CHECK (role IN ('student', 'res_manager', 'platform_admin')),
    account_status TEXT NOT NULL DEFAULT 'active'
        CHECK (account_status IN ('active', 'pending_verification', 'suspended')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.universities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    short_code TEXT NOT NULL UNIQUE,
    city TEXT NOT NULL,
    province TEXT NOT NULL,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.campuses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    university_id UUID NOT NULL REFERENCES public.universities(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    short_code TEXT NOT NULL,
    city TEXT NOT NULL,
    province TEXT NOT NULL,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (university_id, short_code)
);

CREATE TABLE IF NOT EXISTS public.student_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
    student_number TEXT,
    university_id UUID REFERENCES public.universities(id) ON DELETE SET NULL,
    campus_id UUID REFERENCES public.campuses(id) ON DELETE SET NULL,
    study_year INTEGER CHECK (study_year IS NULL OR (study_year >= 1 AND study_year <= 10)),
    gender TEXT CHECK (gender IS NULL OR gender IN ('female', 'male', 'non_binary', 'prefer_not_to_say')),
    funding_type TEXT NOT NULL DEFAULT 'nsfas'
        CHECK (funding_type IN ('nsfas', 'private', 'bursary')),
    nsfas_status TEXT NOT NULL DEFAULT 'not_applicable'
        CHECK (nsfas_status IN ('approved', 'provisionally_funded', 'awaiting_evaluation', 'appealed', 'not_applicable')),
    nsfas_reference_number TEXT,
    bursary_provider TEXT,
    deposit_ready BOOLEAN NOT NULL DEFAULT FALSE,
    sponsor_name TEXT,
    sponsor_phone TEXT,
    sponsor_email TEXT,
    emergency_contact_name TEXT,
    emergency_contact_phone TEXT,
    onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.organizations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    business_name TEXT NOT NULL,
    registration_number TEXT,
    contact_email TEXT,
    contact_phone TEXT,
    verification_status TEXT NOT NULL DEFAULT 'pending'
        CHECK (verification_status IN ('pending', 'verified', 'rejected', 'suspended')),
    verification_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.residences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    campus_id UUID NOT NULL REFERENCES public.campuses(id) ON DELETE RESTRICT,
    address TEXT NOT NULL,
    city TEXT NOT NULL,
    distance_to_campus_km NUMERIC(5, 2) NOT NULL DEFAULT 1.0 CHECK (distance_to_campus_km >= 0),
    description TEXT NOT NULL DEFAULT '',
    gender_policy TEXT NOT NULL DEFAULT 'mixed'
        CHECK (gender_policy IN ('mixed', 'female_only', 'male_only')),
    amenities JSONB NOT NULL DEFAULT '[]'::jsonb,
    house_rules TEXT NOT NULL DEFAULT '',
    nsfas_accredited BOOLEAN NOT NULL DEFAULT FALSE,
    nsfas_verification_status TEXT NOT NULL DEFAULT 'none'
        CHECK (nsfas_verification_status IN ('none', 'pending', 'verified', 'rejected')),
    nsfas_certificate_path TEXT,
    listing_status TEXT NOT NULL DEFAULT 'draft'
        CHECK (listing_status IN ('draft', 'pending_review', 'published', 'suspended')),
    cover_image_url TEXT,
    gallery_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.room_types (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    residence_id UUID NOT NULL REFERENCES public.residences(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    capacity_per_room INTEGER NOT NULL DEFAULT 1 CHECK (capacity_per_room >= 1 AND capacity_per_room <= 8),
    monthly_rate_zar NUMERIC(10, 2) NOT NULL CHECK (monthly_rate_zar >= 0),
    annual_rate_zar NUMERIC(12, 2) NOT NULL CHECK (annual_rate_zar >= 0),
    deposit_zar NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (deposit_zar >= 0),
    nsfas_covered BOOLEAN NOT NULL DEFAULT TRUE,
    top_up_required_zar NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (top_up_required_zar >= 0),
    total_beds INTEGER NOT NULL DEFAULT 0 CHECK (total_beds >= 0),
    available_beds INTEGER NOT NULL DEFAULT 0 CHECK (available_beds >= 0),
    photos JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (available_beds <= total_beds)
);

CREATE TABLE IF NOT EXISTS public.rooms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    residence_id UUID NOT NULL REFERENCES public.residences(id) ON DELETE CASCADE,
    room_type_id UUID NOT NULL REFERENCES public.room_types(id) ON DELETE CASCADE,
    block_or_floor TEXT NOT NULL DEFAULT 'Block A',
    room_number TEXT NOT NULL,
    bed_capacity INTEGER NOT NULL DEFAULT 1 CHECK (bed_capacity >= 1 AND bed_capacity <= 8),
    occupied_beds INTEGER NOT NULL DEFAULT 0 CHECK (occupied_beds >= 0),
    gender_restriction TEXT NOT NULL DEFAULT 'mixed'
        CHECK (gender_restriction IN ('mixed', 'female_only', 'male_only')),
    status TEXT NOT NULL DEFAULT 'available'
        CHECK (status IN ('available', 'full', 'maintenance')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (residence_id, block_or_floor, room_number),
    CHECK (occupied_beds <= bed_capacity)
);

CREATE TABLE IF NOT EXISTS public.applications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    residence_id UUID NOT NULL REFERENCES public.residences(id) ON DELETE CASCADE,
    preferred_room_type_id UUID NOT NULL REFERENCES public.room_types(id) ON DELETE RESTRICT,
    allocated_room_id UUID REFERENCES public.rooms(id) ON DELETE SET NULL,
    academic_year INTEGER NOT NULL DEFAULT 2026 CHECK (academic_year >= 2024 AND academic_year <= 2035),
    move_in_date DATE,
    funding_type_snapshot TEXT NOT NULL
        CHECK (funding_type_snapshot IN ('nsfas', 'private', 'bursary')),
    status TEXT NOT NULL DEFAULT 'submitted'
        CHECK (status IN (
            'draft', 'submitted', 'under_review', 'docs_requested',
            'waitlisted', 'conditionally_approved', 'approved',
            'offer_accepted', 'rejected', 'withdrawn'
        )),
    manager_notes TEXT,
    rejection_reason TEXT,
    status_history JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.application_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id UUID REFERENCES public.applications(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    doc_type TEXT NOT NULL CHECK (doc_type IN (
        'id_document',
        'proof_of_registration_or_acceptance',
        'nsfas_approval_letter',
        'bursary_letter',
        'sponsor_id',
        'proof_of_income',
        'signed_lease',
        'proof_of_deposit',
        'other'
    )),
    file_name TEXT NOT NULL DEFAULT 'document',
    file_path TEXT NOT NULL,
    verification_status TEXT NOT NULL DEFAULT 'pending'
        CHECK (verification_status IN ('pending', 'approved', 'rejected')),
    review_comment TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'general'
        CHECK (category IN ('general', 'application', 'document', 'verification', 'support', 'announcement')),
    link_url TEXT,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.support_tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    residence_id UUID REFERENCES public.residences(id) ON DELETE SET NULL,
    application_id UUID REFERENCES public.applications(id) ON DELETE SET NULL,
    subject TEXT NOT NULL,
    description TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'general'
        CHECK (category IN ('general', 'application_dispute', 'nsfas_issue', 'maintenance', 'billing', 'manager_escalation')),
    priority TEXT NOT NULL DEFAULT 'normal'
        CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
    status TEXT NOT NULL DEFAULT 'open'
        CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
    resolution_notes TEXT,
    resolved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    actor_role TEXT,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT,
    details JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.announcements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    audience TEXT NOT NULL DEFAULT 'all'
        CHECK (audience IN ('all', 'student', 'res_manager')),
    severity TEXT NOT NULL DEFAULT 'info'
        CHECK (severity IN ('info', 'warning', 'success')),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 2. INDEXES (Foreign Keys & Frequent Filters)
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_campuses_university_id ON public.campuses(university_id);
CREATE INDEX IF NOT EXISTS idx_student_profiles_user_id ON public.student_profiles(user_id);
CREATE INDEX IF NOT EXISTS idx_student_profiles_campus_id ON public.student_profiles(campus_id);
CREATE INDEX IF NOT EXISTS idx_organizations_owner_id ON public.organizations(owner_id);
CREATE INDEX IF NOT EXISTS idx_organizations_verification_status ON public.organizations(verification_status);
CREATE INDEX IF NOT EXISTS idx_residences_org_id ON public.residences(organization_id);
CREATE INDEX IF NOT EXISTS idx_residences_campus_id ON public.residences(campus_id);
CREATE INDEX IF NOT EXISTS idx_residences_listing_status ON public.residences(listing_status);
CREATE INDEX IF NOT EXISTS idx_residences_nsfas_status ON public.residences(nsfas_verification_status);
CREATE INDEX IF NOT EXISTS idx_residences_amenities_gin ON public.residences USING GIN (amenities);
CREATE INDEX IF NOT EXISTS idx_room_types_residence_id ON public.room_types(residence_id);
CREATE INDEX IF NOT EXISTS idx_rooms_residence_id ON public.rooms(residence_id);
CREATE INDEX IF NOT EXISTS idx_rooms_room_type_id ON public.rooms(room_type_id);
CREATE INDEX IF NOT EXISTS idx_applications_student_id ON public.applications(student_id);
CREATE INDEX IF NOT EXISTS idx_applications_residence_id ON public.applications(residence_id);
CREATE INDEX IF NOT EXISTS idx_applications_status ON public.applications(status);
CREATE INDEX IF NOT EXISTS idx_applications_allocated_room_id ON public.applications(allocated_room_id);
CREATE INDEX IF NOT EXISTS idx_application_documents_app_id ON public.application_documents(application_id);
CREATE INDEX IF NOT EXISTS idx_application_documents_student_id ON public.application_documents(student_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id_read ON public.notifications(user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_support_tickets_created_by ON public.support_tickets(created_by);
CREATE INDEX IF NOT EXISTS idx_support_tickets_status ON public.support_tickets(status);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON public.audit_logs(entity_type, entity_id);

-- ============================================================================
-- 3. TRIGGERS (updated_at & Auth Profile Bootstrap)
-- ============================================================================

CREATE OR REPLACE FUNCTION private.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'profiles', 'universities', 'campuses', 'student_profiles',
        'organizations', 'residences', 'room_types', 'rooms',
        'applications', 'application_documents', 'support_tickets', 'announcements'
    ]
    LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', tbl, tbl);
        EXECUTE format(
            'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();',
            tbl, tbl
        );
    END LOOP;
END;
$$;

-- Automatically create a public.profiles row when a new auth.users row is created.
-- Strictly restricts self-signup role to student or res_manager (never platform_admin).
CREATE OR REPLACE FUNCTION private.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_role TEXT;
    v_full_name TEXT;
BEGIN
    v_role := COALESCE(NEW.raw_user_meta_data->>'role', 'student');
    IF v_role NOT IN ('student', 'res_manager') THEN
        v_role := 'student';
    END IF;

    v_full_name := COALESCE(
        NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''),
        split_part(COALESCE(NEW.email, 'user'), '@', 1)
    );

    INSERT INTO public.profiles (id, full_name, email, phone, role, account_status)
    VALUES (
        NEW.id,
        v_full_name,
        COALESCE(NEW.email, NEW.id::text || '@unires.local'),
        NEW.raw_user_meta_data->>'phone',
        v_role,
        'active'
    )
    ON CONFLICT (id) DO NOTHING;

    IF v_role = 'student' THEN
        INSERT INTO public.student_profiles (user_id)
        VALUES (NEW.id)
        ON CONFLICT (user_id) DO NOTHING;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION private.handle_new_user();

-- ============================================================================
-- 4. PRIVATE RLS HELPER FUNCTIONS (Avoids RLS recursion & never uses user_metadata)
-- ============================================================================

CREATE OR REPLACE FUNCTION private.current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION private.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = auth.uid() AND role = 'platform_admin' AND account_status = 'active'
    );
$$;

CREATE OR REPLACE FUNCTION private.manages_residence(p_residence_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.residences r
        JOIN public.organizations o ON o.id = r.organization_id
        WHERE r.id = p_residence_id
          AND o.owner_id = auth.uid()
    );
$$;

REVOKE ALL ON FUNCTION private.current_user_role() FROM PUBLIC;
REVOKE ALL ON FUNCTION private.is_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION private.manages_residence(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.current_user_role() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_admin() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.manages_residence(UUID) TO authenticated, service_role;

-- ============================================================================
-- 5. ATOMIC OFFER ACCEPTANCE RPC
-- ============================================================================

CREATE OR REPLACE FUNCTION public.accept_residence_offer(
    p_application_id UUID,
    p_student_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_app public.applications%ROWTYPE;
    v_room public.rooms%ROWTYPE;
    v_rt public.room_types%ROWTYPE;
    v_caller UUID;
    v_jwt_role TEXT;
    v_new_history JSONB;
BEGIN
    v_caller := auth.uid();
    v_jwt_role := current_setting('request.jwt.claim.role', true);

    -- Allow either the owning authenticated student or the trusted service_role backend
    IF v_jwt_role IS DISTINCT FROM 'service_role' THEN
        IF v_caller IS NULL OR v_caller <> p_student_id THEN
            RAISE EXCEPTION 'Unauthorized: caller does not match student_id' USING ERRCODE = '42501';
        END IF;
    END IF;

    -- Lock the application row
    SELECT * INTO v_app
    FROM public.applications
    WHERE id = p_application_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Application not found' USING ERRCODE = 'P0002';
    END IF;

    IF v_app.student_id <> p_student_id THEN
        RAISE EXCEPTION 'Application does not belong to this student' USING ERRCODE = '42501';
    END IF;

    IF v_app.status = 'offer_accepted' THEN
        RETURN jsonb_build_object(
            'application_id', v_app.id,
            'status', 'offer_accepted',
            'allocated_room_id', v_app.allocated_room_id,
            'already_accepted', true
        );
    END IF;

    IF v_app.status NOT IN ('approved', 'conditionally_approved') THEN
        RAISE EXCEPTION 'Application must be approved before accepting an offer (current status: %)', v_app.status
            USING ERRCODE = '22023';
    END IF;

    -- Lock room_type row to prevent bed over-allocation
    SELECT * INTO v_rt
    FROM public.room_types
    WHERE id = v_app.preferred_room_type_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Room type not found' USING ERRCODE = 'P0002';
    END IF;

    IF v_rt.available_beds <= 0 THEN
        RAISE EXCEPTION 'No available beds left in this room type' USING ERRCODE = '22023';
    END IF;

    -- Lock allocated room if assigned, or auto-pick first available room of that type
    IF v_app.allocated_room_id IS NOT NULL THEN
        SELECT * INTO v_room
        FROM public.rooms
        WHERE id = v_app.allocated_room_id
        FOR UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Allocated room not found' USING ERRCODE = 'P0002';
        END IF;

        IF v_room.status = 'maintenance' OR v_room.occupied_beds >= v_room.bed_capacity THEN
            RAISE EXCEPTION 'Allocated room is no longer available' USING ERRCODE = '22023';
        END IF;
    ELSE
        SELECT * INTO v_room
        FROM public.rooms
        WHERE residence_id = v_app.residence_id
          AND room_type_id = v_app.preferred_room_type_id
          AND status = 'available'
          AND occupied_beds < bed_capacity
        ORDER BY block_or_floor, room_number
        LIMIT 1
        FOR UPDATE SKIP LOCKED;

        IF FOUND THEN
            v_app.allocated_room_id := v_room.id;
        END IF;
    END IF;

    -- Increment occupied_beds on physical room if one is linked
    IF v_room.id IS NOT NULL THEN
        UPDATE public.rooms
        SET occupied_beds = occupied_beds + 1,
            status = CASE WHEN occupied_beds + 1 >= bed_capacity THEN 'full' ELSE status END
        WHERE id = v_room.id;
    END IF;

    -- Decrement available_beds on room_type atomically
    UPDATE public.room_types
    SET available_beds = GREATEST(available_beds - 1, 0)
    WHERE id = v_rt.id;

    v_new_history := COALESCE(v_app.status_history, '[]'::jsonb) || jsonb_build_array(
        jsonb_build_object(
            'status', 'offer_accepted',
            'changed_by', p_student_id::text,
            'note', 'Student accepted residence offer and bed was atomically allocated.',
            'timestamp', NOW()
        )
    );

    UPDATE public.applications
    SET status = 'offer_accepted',
        allocated_room_id = v_app.allocated_room_id,
        status_history = v_new_history
    WHERE id = v_app.id;

    INSERT INTO public.notifications (user_id, title, body, category, link_url)
    VALUES (
        p_student_id,
        'Offer Accepted & Bed Reserved',
        'Your residence offer has been confirmed and your bed has been reserved.',
        'application',
        '/student/applications'
    );

    INSERT INTO public.audit_logs (actor_id, actor_role, action, entity_type, entity_id, details)
    VALUES (
        p_student_id,
        'student',
        'accept_residence_offer',
        'application',
        v_app.id::text,
        jsonb_build_object(
            'residence_id', v_app.residence_id,
            'room_type_id', v_rt.id,
            'allocated_room_id', v_app.allocated_room_id
        )
    );

    RETURN jsonb_build_object(
        'application_id', v_app.id,
        'status', 'offer_accepted',
        'allocated_room_id', v_app.allocated_room_id,
        'remaining_room_type_beds', GREATEST(v_rt.available_beds - 1, 0)
    );
END;
$$;

REVOKE ALL ON FUNCTION public.accept_residence_offer(UUID, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.accept_residence_offer(UUID, UUID) TO service_role;

-- ============================================================================
-- 6. ROW LEVEL SECURITY (RLS) ON ALL PUBLIC TABLES
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.universities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campuses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.residences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;

-- Profiles
DROP POLICY IF EXISTS "profiles_select_own_or_admin" ON public.profiles;
CREATE POLICY "profiles_select_own_or_admin" ON public.profiles
    FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) = id OR private.is_admin());

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles
    FOR UPDATE TO authenticated
    USING ((SELECT auth.uid()) = id)
    WITH CHECK ((SELECT auth.uid()) = id);

DROP POLICY IF EXISTS "profiles_admin_all" ON public.profiles;
CREATE POLICY "profiles_admin_all" ON public.profiles
    FOR ALL TO authenticated
    USING (private.is_admin())
    WITH CHECK (private.is_admin());

-- Universities & Campuses (Publicly readable, Admin writable)
DROP POLICY IF EXISTS "universities_public_select" ON public.universities;
CREATE POLICY "universities_public_select" ON public.universities
    FOR SELECT TO anon, authenticated
    USING (TRUE);

DROP POLICY IF EXISTS "universities_admin_write" ON public.universities;
CREATE POLICY "universities_admin_write" ON public.universities
    FOR ALL TO authenticated
    USING (private.is_admin())
    WITH CHECK (private.is_admin());

DROP POLICY IF EXISTS "campuses_public_select" ON public.campuses;
CREATE POLICY "campuses_public_select" ON public.campuses
    FOR SELECT TO anon, authenticated
    USING (TRUE);

DROP POLICY IF EXISTS "campuses_admin_write" ON public.campuses;
CREATE POLICY "campuses_admin_write" ON public.campuses
    FOR ALL TO authenticated
    USING (private.is_admin())
    WITH CHECK (private.is_admin());

-- Student Profiles
DROP POLICY IF EXISTS "student_profiles_own_select" ON public.student_profiles;
CREATE POLICY "student_profiles_own_select" ON public.student_profiles
    FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) = user_id OR private.is_admin());

DROP POLICY IF EXISTS "student_profiles_own_insert" ON public.student_profiles;
CREATE POLICY "student_profiles_own_insert" ON public.student_profiles
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "student_profiles_own_update" ON public.student_profiles;
CREATE POLICY "student_profiles_own_update" ON public.student_profiles
    FOR UPDATE TO authenticated
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);

-- Organizations
DROP POLICY IF EXISTS "organizations_owner_or_admin_select" ON public.organizations;
CREATE POLICY "organizations_owner_or_admin_select" ON public.organizations
    FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) = owner_id OR private.is_admin());

DROP POLICY IF EXISTS "organizations_owner_insert" ON public.organizations;
CREATE POLICY "organizations_owner_insert" ON public.organizations
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT auth.uid()) = owner_id);

DROP POLICY IF EXISTS "organizations_owner_update" ON public.organizations;
CREATE POLICY "organizations_owner_update" ON public.organizations
    FOR UPDATE TO authenticated
    USING ((SELECT auth.uid()) = owner_id OR private.is_admin())
    WITH CHECK ((SELECT auth.uid()) = owner_id OR private.is_admin());

-- Residences
DROP POLICY IF EXISTS "residences_public_select" ON public.residences;
CREATE POLICY "residences_public_select" ON public.residences
    FOR SELECT TO anon, authenticated
    USING (listing_status = 'published');

DROP POLICY IF EXISTS "residences_manager_or_admin_select" ON public.residences;
CREATE POLICY "residences_manager_or_admin_select" ON public.residences
    FOR SELECT TO authenticated
    USING (private.manages_residence(id) OR private.is_admin());

DROP POLICY IF EXISTS "residences_manager_write" ON public.residences;
CREATE POLICY "residences_manager_write" ON public.residences
    FOR ALL TO authenticated
    USING (
        private.is_admin()
        OR EXISTS (
            SELECT 1 FROM public.organizations o
            WHERE o.id = organization_id AND o.owner_id = (SELECT auth.uid())
        )
    )
    WITH CHECK (
        private.is_admin()
        OR EXISTS (
            SELECT 1 FROM public.organizations o
            WHERE o.id = organization_id AND o.owner_id = (SELECT auth.uid())
        )
    );

-- Room Types
DROP POLICY IF EXISTS "room_types_public_select" ON public.room_types;
CREATE POLICY "room_types_public_select" ON public.room_types
    FOR SELECT TO anon, authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.residences r
            WHERE r.id = residence_id AND r.listing_status = 'published'
        )
    );

DROP POLICY IF EXISTS "room_types_manager_or_admin_all" ON public.room_types;
CREATE POLICY "room_types_manager_or_admin_all" ON public.room_types
    FOR ALL TO authenticated
    USING (private.manages_residence(residence_id) OR private.is_admin())
    WITH CHECK (private.manages_residence(residence_id) OR private.is_admin());

-- Rooms
DROP POLICY IF EXISTS "rooms_manager_or_admin_all" ON public.rooms;
CREATE POLICY "rooms_manager_or_admin_all" ON public.rooms
    FOR ALL TO authenticated
    USING (private.manages_residence(residence_id) OR private.is_admin())
    WITH CHECK (private.manages_residence(residence_id) OR private.is_admin());

DROP POLICY IF EXISTS "rooms_student_allocated_select" ON public.rooms;
CREATE POLICY "rooms_student_allocated_select" ON public.rooms
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.applications a
            WHERE a.allocated_room_id = id AND a.student_id = (SELECT auth.uid())
        )
    );

-- Applications
DROP POLICY IF EXISTS "applications_student_select" ON public.applications;
CREATE POLICY "applications_student_select" ON public.applications
    FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) = student_id);

DROP POLICY IF EXISTS "applications_student_insert" ON public.applications;
CREATE POLICY "applications_student_insert" ON public.applications
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT auth.uid()) = student_id);

DROP POLICY IF EXISTS "applications_student_update" ON public.applications;
CREATE POLICY "applications_student_update" ON public.applications
    FOR UPDATE TO authenticated
    USING ((SELECT auth.uid()) = student_id)
    WITH CHECK ((SELECT auth.uid()) = student_id);

DROP POLICY IF EXISTS "applications_manager_or_admin_all" ON public.applications;
CREATE POLICY "applications_manager_or_admin_all" ON public.applications
    FOR ALL TO authenticated
    USING (private.manages_residence(residence_id) OR private.is_admin())
    WITH CHECK (private.manages_residence(residence_id) OR private.is_admin());

-- Application Documents
DROP POLICY IF EXISTS "app_docs_student_own" ON public.application_documents;
CREATE POLICY "app_docs_student_own" ON public.application_documents
    FOR ALL TO authenticated
    USING ((SELECT auth.uid()) = student_id)
    WITH CHECK ((SELECT auth.uid()) = student_id);

DROP POLICY IF EXISTS "app_docs_manager_or_admin_select" ON public.application_documents;
CREATE POLICY "app_docs_manager_or_admin_select" ON public.application_documents
    FOR SELECT TO authenticated
    USING (
        private.is_admin()
        OR EXISTS (
            SELECT 1 FROM public.applications a
            WHERE a.id = application_id AND private.manages_residence(a.residence_id)
        )
    );

DROP POLICY IF EXISTS "app_docs_manager_or_admin_update" ON public.application_documents;
CREATE POLICY "app_docs_manager_or_admin_update" ON public.application_documents
    FOR UPDATE TO authenticated
    USING (
        private.is_admin()
        OR EXISTS (
            SELECT 1 FROM public.applications a
            WHERE a.id = application_id AND private.manages_residence(a.residence_id)
        )
    )
    WITH CHECK (
        private.is_admin()
        OR EXISTS (
            SELECT 1 FROM public.applications a
            WHERE a.id = application_id AND private.manages_residence(a.residence_id)
        )
    );

-- Notifications
DROP POLICY IF EXISTS "notifications_own_select" ON public.notifications;
CREATE POLICY "notifications_own_select" ON public.notifications
    FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) = user_id OR private.is_admin());

DROP POLICY IF EXISTS "notifications_own_update" ON public.notifications;
CREATE POLICY "notifications_own_update" ON public.notifications
    FOR UPDATE TO authenticated
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);

-- Support Tickets
DROP POLICY IF EXISTS "tickets_own_select" ON public.support_tickets;
CREATE POLICY "tickets_own_select" ON public.support_tickets
    FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) = created_by OR private.is_admin());

DROP POLICY IF EXISTS "tickets_own_insert" ON public.support_tickets;
CREATE POLICY "tickets_own_insert" ON public.support_tickets
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT auth.uid()) = created_by);

DROP POLICY IF EXISTS "tickets_admin_all" ON public.support_tickets;
CREATE POLICY "tickets_admin_all" ON public.support_tickets
    FOR ALL TO authenticated
    USING (private.is_admin())
    WITH CHECK (private.is_admin());

-- Audit Logs (Read-only for admins; inserted via service_role or RPC)
DROP POLICY IF EXISTS "audit_logs_admin_select" ON public.audit_logs;
CREATE POLICY "audit_logs_admin_select" ON public.audit_logs
    FOR SELECT TO authenticated
    USING (private.is_admin());

-- Announcements
DROP POLICY IF EXISTS "announcements_public_active_select" ON public.announcements;
CREATE POLICY "announcements_public_active_select" ON public.announcements
    FOR SELECT TO anon, authenticated
    USING (is_active = TRUE);

DROP POLICY IF EXISTS "announcements_admin_all" ON public.announcements;
CREATE POLICY "announcements_admin_all" ON public.announcements
    FOR ALL TO authenticated
    USING (private.is_admin())
    WITH CHECK (private.is_admin());

-- ============================================================================
-- 7. STORAGE BUCKETS & STORAGE RLS POLICIES
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'residence-media',
    'residence-media',
    TRUE,
    10485760,
    ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET public = TRUE;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'student-docs',
    'student-docs',
    FALSE,
    15728640,
    ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET public = FALSE;

-- residence-media: public read; authenticated managers/admins can upload/update/delete
DROP POLICY IF EXISTS "residence_media_public_read" ON storage.objects;
CREATE POLICY "residence_media_public_read" ON storage.objects
    FOR SELECT TO anon, authenticated
    USING (bucket_id = 'residence-media');

DROP POLICY IF EXISTS "residence_media_auth_insert" ON storage.objects;
CREATE POLICY "residence_media_auth_insert" ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id = 'residence-media'
        AND private.current_user_role() IN ('res_manager', 'platform_admin')
    );

DROP POLICY IF EXISTS "residence_media_auth_update" ON storage.objects;
CREATE POLICY "residence_media_auth_update" ON storage.objects
    FOR UPDATE TO authenticated
    USING (
        bucket_id = 'residence-media'
        AND private.current_user_role() IN ('res_manager', 'platform_admin')
    )
    WITH CHECK (
        bucket_id = 'residence-media'
        AND private.current_user_role() IN ('res_manager', 'platform_admin')
    );

DROP POLICY IF EXISTS "residence_media_auth_delete" ON storage.objects;
CREATE POLICY "residence_media_auth_delete" ON storage.objects
    FOR DELETE TO authenticated
    USING (
        bucket_id = 'residence-media'
        AND private.current_user_role() IN ('res_manager', 'platform_admin')
    );

-- student-docs: private bucket; owners access their own prefix (<user_id>/...); admins access all
DROP POLICY IF EXISTS "student_docs_owner_select" ON storage.objects;
CREATE POLICY "student_docs_owner_select" ON storage.objects
    FOR SELECT TO authenticated
    USING (
        bucket_id = 'student-docs'
        AND (
            (storage.foldername(name))[1] = (SELECT auth.uid())::text
            OR private.is_admin()
        )
    );

DROP POLICY IF EXISTS "student_docs_owner_insert" ON storage.objects;
CREATE POLICY "student_docs_owner_insert" ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id = 'student-docs'
        AND (
            (storage.foldername(name))[1] = (SELECT auth.uid())::text
            OR private.current_user_role() IN ('res_manager', 'platform_admin')
        )
    );

DROP POLICY IF EXISTS "student_docs_owner_update" ON storage.objects;
CREATE POLICY "student_docs_owner_update" ON storage.objects
    FOR UPDATE TO authenticated
    USING (
        bucket_id = 'student-docs'
        AND (
            (storage.foldername(name))[1] = (SELECT auth.uid())::text
            OR private.is_admin()
        )
    )
    WITH CHECK (
        bucket_id = 'student-docs'
        AND (
            (storage.foldername(name))[1] = (SELECT auth.uid())::text
            OR private.is_admin()
        )
    );

-- Grant schema and table permissions for PostgREST Data API
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON public.universities, public.campuses, public.residences, public.room_types, public.announcements TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
