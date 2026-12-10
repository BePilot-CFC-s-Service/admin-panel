-- ============================================================================
-- Migration: 20261122000000_unified_profile_map_and_views.sql
-- Purpose:   Espelho da migration consolidada da Landing Page com a tabela
--            unificada profile_map_responses, views analíticas de leads
--            prioritários e liquidez geográfica, e políticas RLS.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.profile_map_responses (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    visitor_id text,
    name text NOT NULL,
    email text NOT NULL,
    phone text,
    age_range text NOT NULL,
    city_neighborhood text,
    city text,
    neighborhood text,
    daily_commute text[] NOT NULL DEFAULT '{}',
    main_learning_challenges text[] NOT NULL DEFAULT '{}',
    profile_track text NOT NULL,
    track_answers jsonb NOT NULL DEFAULT '{}'::jsonb,
    open_feedback text,
    readiness_level text,
    contact_permissions text[] NOT NULL DEFAULT '{}',
    allows_contact boolean NOT NULL DEFAULT false,
    lead_score smallint NOT NULL DEFAULT 0,
    lead_tier text NOT NULL DEFAULT 'WARM',
    utm_source text,
    utm_medium text,
    utm_campaign text,
    utm_content text,
    referrer text,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_pmr_profile_track ON public.profile_map_responses (profile_track);
CREATE INDEX IF NOT EXISTS idx_pmr_allows_contact ON public.profile_map_responses (allows_contact);
CREATE INDEX IF NOT EXISTS idx_pmr_lead_score ON public.profile_map_responses (lead_score DESC);
CREATE INDEX IF NOT EXISTS idx_pmr_neighborhood ON public.profile_map_responses (lower(neighborhood));
CREATE INDEX IF NOT EXISTS idx_pmr_created_at ON public.profile_map_responses (created_at DESC);

CREATE OR REPLACE VIEW public.vw_profile_map_priority_leads AS
SELECT
    id,
    name,
    phone,
    email,
    profile_track,
    city_neighborhood,
    readiness_level,
    contact_permissions,
    open_feedback,
    lead_score,
    lead_tier,
    utm_source,
    utm_campaign,
    created_at
FROM public.profile_map_responses
WHERE allows_contact = true
ORDER BY lead_score DESC, created_at DESC;

CREATE OR REPLACE VIEW public.vw_market_liquidity_rj AS
WITH unified_students AS (
    SELECT
        lower(trim(COALESCE(NULLIF(neighborhood, ''), NULLIF(city_neighborhood, ''), 'nao_informado'))) AS neighborhood_key,
        initcap(trim(COALESCE(NULLIF(neighborhood, ''), NULLIF(city_neighborhood, ''), 'Não informado'))) AS neighborhood_label,
        COALESCE(track_answers->>'preferred_pole', 'INDEFINIDO') AS preferred_pole,
        lead_tier,
        lead_score,
        COALESCE(track_answers->>'transmission_pref', 'ANY') AS transmission_pref
    FROM public.profile_map_responses
    WHERE profile_track IN ('FIRST_CNH', 'LICENSED_INACTIVE')
    UNION ALL
    SELECT
        lower(trim(neighborhood)) AS neighborhood_key,
        initcap(trim(neighborhood)) AS neighborhood_label,
        COALESCE(preferred_pole, 'INDEFINIDO') AS preferred_pole,
        lead_tier,
        lead_score,
        transmission_pref
    FROM public.market_research_student
),
student_agg AS (
    SELECT
        neighborhood_key,
        MAX(neighborhood_label) AS neighborhood_label,
        MAX(preferred_pole) AS preferred_pole,
        COUNT(*) AS total_students,
        COUNT(*) FILTER (WHERE lead_tier = 'HOT') AS hot_students,
        COUNT(*) FILTER (WHERE transmission_pref = 'AUTOMATIC') AS wants_automatic,
        COUNT(*) FILTER (WHERE transmission_pref = 'MANUAL') AS wants_manual,
        COUNT(*) FILTER (WHERE transmission_pref = 'OWN_CAR') AS has_own_car,
        ROUND(AVG(lead_score), 1) AS avg_student_score
    FROM unified_students
    WHERE neighborhood_key <> 'nao_informado'
    GROUP BY neighborhood_key
),
unified_instructors AS (
    SELECT
        lower(trim(COALESCE(NULLIF(neighborhood, ''), NULLIF(city_neighborhood, ''), 'nao_informado'))) AS neighborhood_key,
        CASE WHEN profile_track = 'ACTIVE_INSTRUCTOR' THEN 'HOMOLOGATED_DO' ELSE 'IN_PROCESS' END AS credential_status,
        'BOTH' AS transmission_offered
    FROM public.profile_map_responses
    WHERE profile_track IN ('ACTIVE_INSTRUCTOR', 'ASPIRING_INSTRUCTOR')
    UNION ALL
    SELECT
        lower(trim(base_neighborhood)) AS neighborhood_key,
        credential_status,
        transmission_offered
    FROM public.market_research_instructor
),
instructor_agg AS (
    SELECT
        neighborhood_key,
        COUNT(*) AS total_instructors,
        COUNT(*) FILTER (WHERE credential_status = 'HOMOLOGATED_DO') AS homologated_instructors,
        COUNT(*) FILTER (WHERE transmission_offered IN ('AUTOMATIC', 'BOTH')) AS automatic_instructors
    FROM unified_instructors
    WHERE neighborhood_key <> 'nao_informado'
    GROUP BY neighborhood_key
)
SELECT
    COALESCE(s.neighborhood_label, initcap(i.neighborhood_key)) AS bairro,
    s.preferred_pole AS polo_exame,
    COALESCE(s.total_students, 0) AS alunos_interessados,
    COALESCE(s.hot_students, 0) AS alunos_quentes,
    COALESCE(s.wants_automatic, 0) AS demanda_automatico,
    COALESCE(s.wants_manual, 0) AS demanda_manual,
    COALESCE(s.has_own_car, 0) AS alunos_com_carro_proprio,
    COALESCE(i.total_instructors, 0) AS instrutores_cadastrados,
    COALESCE(i.homologated_instructors, 0) AS instrutores_ativos_ou_homologados,
    COALESCE(i.automatic_instructors, 0) AS instrutores_automatico,
    CASE
        WHEN COALESCE(s.hot_students, 0) >= 3 AND COALESCE(i.total_instructors, 0) > 0 THEN 'MATCH_IMEDIATO'
        WHEN COALESCE(s.total_students, 0) >= 3 AND COALESCE(i.total_instructors, 0) = 0 THEN 'RECRUTAR_INSTRUTOR_URGENTE'
        WHEN COALESCE(s.total_students, 0) = 0 AND COALESCE(i.total_instructors, 0) > 0 THEN 'CAPTAR_ALUNOS_NO_BAIRRO'
        ELSE 'EM_MONITORAMENTO'
    END AS acao_recomendada
FROM student_agg s
FULL OUTER JOIN instructor_agg i ON s.neighborhood_key = i.neighborhood_key
ORDER BY COALESCE(s.hot_students, 0) DESC, COALESCE(s.total_students, 0) DESC;

ALTER TABLE public.profile_map_responses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_insert_profile_map_responses" ON public.profile_map_responses;
CREATE POLICY "anon_insert_profile_map_responses"
    ON public.profile_map_responses FOR INSERT
    TO anon, authenticated
    WITH CHECK (true);

DROP POLICY IF EXISTS "auth_select_profile_map_responses" ON public.profile_map_responses;
CREATE POLICY "auth_select_profile_map_responses"
    ON public.profile_map_responses FOR SELECT
    TO authenticated
    USING (true);
