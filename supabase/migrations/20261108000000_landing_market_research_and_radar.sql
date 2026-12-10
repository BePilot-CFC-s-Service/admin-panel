-- ============================================================================
-- Migration: 20261108000000_landing_market_research_and_radar.sql
-- Purpose:   Tabelas estratégicas de Pesquisa de Mercado (Alunos e Instrutores),
--            Newsletter Radar BePilot RJ, Telemetria/Identificação de Visitantes
--            e View de Liquidez Geográfica (Demanda x Oferta por Bairro/Polo).
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Pesquisa de Mercado e Qualificação de Alunos (Lead Scoring + Geografia RJ)
CREATE TABLE IF NOT EXISTS public.market_research_student (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    visitor_id text,
    name text NOT NULL,
    phone text NOT NULL,
    email text,
    driver_profile text NOT NULL,      -- FIRST_CNH | RETEST_LADV | LICENSED_FEAR | EXPIRED_CNH
    current_stage text,                -- PASSED_THEORY_LADV | DOING_EXAMS | STUCK_AT_CFC | NOT_STARTED | HAS_CNH
    region_group text NOT NULL,        -- RJ_CAPITAL | NITEROI_SG | BAIXADA | OUTRO
    neighborhood text NOT NULL,
    preferred_pole text,               -- TUBIACANGA_ILHA | BARRA_JACAREPAGUA | CAMPO_GRANDE_SC | ZONA_SUL_CENTRO | INDEFINIDO
    transmission_pref text NOT NULL,   -- AUTOMATIC | MANUAL | OWN_CAR | ANY
    urgency text NOT NULL,             -- IMMEDIATE_7D | THIS_MONTH | PLANNING_2_3M
    package_interest text,             -- PACKAGE_5_10 | PRE_EXAM_2_4 | SINGLE_DIAGNOSTIC
    biggest_pain text,
    questions_suggestion text,
    wants_newsletter boolean DEFAULT true,
    wants_whatsapp_group boolean DEFAULT true,
    lead_score smallint NOT NULL DEFAULT 0,
    lead_tier text NOT NULL DEFAULT 'WARM', -- HOT (75-100) | WARM (45-74) | NURTURE (<45)
    status text NOT NULL DEFAULT 'completed', -- partial | completed | contacted | matched
    utm_source text,
    utm_medium text,
    utm_campaign text,
    utm_content text,
    referrer text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_mrs_neighborhood ON public.market_research_student (lower(neighborhood));
CREATE INDEX IF NOT EXISTS idx_mrs_pole_score ON public.market_research_student (preferred_pole, lead_score DESC);
CREATE INDEX IF NOT EXISTS idx_mrs_created_at ON public.market_research_student (created_at DESC);

-- 2. Pesquisa de Mercado e Mapeamento de Oferta de Instrutores Autônomos
CREATE TABLE IF NOT EXISTS public.market_research_instructor (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    visitor_id text,
    name text NOT NULL,
    phone text NOT NULL,
    email text,
    credential_status text NOT NULL,   -- HOMOLOGATED_DO | IN_PROCESS_CNH_BRASIL | CFC_MIGRATING | WANT_TO_BECOME
    registration_number text,
    base_neighborhood text NOT NULL,
    city text DEFAULT 'Rio de Janeiro',
    uf_state text DEFAULT 'RJ',
    exam_poles text[] DEFAULT '{}',    -- TUBIACANGA_ILHA, BARRA_JACAREPAGUA, CAMPO_GRANDE_SC, SANTA_CRUZ
    served_zones text[] DEFAULT '{}',  -- ZONA_NORTE, BARRA_JPA, ZONA_OESTE, ZONA_SUL_CENTRO, GRANDE_RIO
    transmission_offered text NOT NULL,-- MANUAL | AUTOMATIC | BOTH
    has_dual_controls boolean DEFAULT false,
    accepts_student_car boolean DEFAULT true,
    weekly_hours text,                 -- UP_TO_10H | 10_TO_25H | FULL_TIME_30H
    has_mei boolean DEFAULT false,
    current_hour_price numeric,
    referral_coupon text,
    notes_or_doubts text,
    lead_score smallint NOT NULL DEFAULT 0,
    status text NOT NULL DEFAULT 'completed',
    utm_source text,
    utm_medium text,
    utm_campaign text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_mri_neighborhood ON public.market_research_instructor (lower(base_neighborhood));
CREATE INDEX IF NOT EXISTS idx_mri_credential ON public.market_research_instructor (credential_status, lead_score DESC);

-- 3. Assinantes da Newsletter Radar BePilot & Micro-Iscas por Bairro
CREATE TABLE IF NOT EXISTS public.newsletter_subscribers (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    visitor_id text,
    name text,
    email text,
    phone text,
    neighborhood text,
    audience_type text NOT NULL DEFAULT 'STUDENT', -- STUDENT | INSTRUCTOR | GENERAL
    interest_topic text,
    source_slug text,
    utm_source text,
    utm_campaign text,
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_news_neighborhood ON public.newsletter_subscribers (lower(neighborhood));

-- 4. Telemetria e Identificação de Visitantes da Landing Page
CREATE TABLE IF NOT EXISTS public.site_visitor_events (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    visitor_id text NOT NULL,
    event_type text NOT NULL, -- page_view | calculator_used | lead_identified | quiz_step_1 | quiz_completed | article_read | whatsapp_click
    page_path text NOT NULL,
    identified_name text,
    identified_phone text,
    identified_email text,
    identified_neighborhood text,
    utm_source text,
    utm_medium text,
    utm_campaign text,
    utm_content text,
    referrer text,
    device_type text,
    metadata jsonb DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sve_visitor_id ON public.site_visitor_events (visitor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sve_event_type ON public.site_visitor_events (event_type, created_at DESC);

-- 5. View de Cruzamento Geográfico (Demanda de Alunos x Oferta de Instrutores por Bairro)
CREATE OR REPLACE VIEW public.vw_market_liquidity_rj AS
WITH student_agg AS (
    SELECT
        lower(trim(neighborhood)) AS neighborhood_key,
        initcap(trim(neighborhood)) AS neighborhood_label,
        preferred_pole,
        COUNT(*) AS total_students,
        COUNT(*) FILTER (WHERE lead_tier = 'HOT') AS hot_students,
        COUNT(*) FILTER (WHERE transmission_pref = 'AUTOMATIC') AS wants_automatic,
        COUNT(*) FILTER (WHERE transmission_pref = 'MANUAL') AS wants_manual,
        COUNT(*) FILTER (WHERE transmission_pref = 'OWN_CAR') AS has_own_car,
        ROUND(AVG(lead_score), 1) AS avg_student_score
    FROM public.market_research_student
    GROUP BY lower(trim(neighborhood)), initcap(trim(neighborhood)), preferred_pole
),
instructor_agg AS (
    SELECT
        lower(trim(base_neighborhood)) AS neighborhood_key,
        COUNT(*) AS total_instructors,
        COUNT(*) FILTER (WHERE credential_status = 'HOMOLOGATED_DO') AS homologated_instructors,
        COUNT(*) FILTER (WHERE transmission_offered IN ('AUTOMATIC', 'BOTH')) AS automatic_instructors
    FROM public.market_research_instructor
    GROUP BY lower(trim(base_neighborhood))
)
SELECT
    COALESCE(s.neighborhood_label, initcap(i.neighborhood_key)) AS bairro,
    s.preferred_pole AS polo_exame,
    COALESCE(s.total_students, 0) AS alunos_interessados,
    COALESCE(s.hot_students, 0) AS alunos_quentes_7d,
    COALESCE(s.wants_automatic, 0) AS demanda_automatico,
    COALESCE(s.wants_manual, 0) AS demanda_manual,
    COALESCE(s.has_own_car, 0) AS alunos_com_carro_proprio,
    COALESCE(i.total_instructors, 0) AS instrutores_cadastrados,
    COALESCE(i.homologated_instructors, 0) AS instrutores_homologados_do,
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

-- 6. Segurança (RLS): Visitante anônimo pode INSERIR (captura), mas NUNCA LER dados pessoais de terceiros
ALTER TABLE public.market_research_student ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.market_research_instructor ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_visitor_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_insert_market_research_student" ON public.market_research_student;
CREATE POLICY "anon_insert_market_research_student"
    ON public.market_research_student FOR INSERT
    TO anon, authenticated
    WITH CHECK (true);

DROP POLICY IF EXISTS "auth_select_market_research_student" ON public.market_research_student;
CREATE POLICY "auth_select_market_research_student"
    ON public.market_research_student FOR INSERT
    TO authenticated
    WITH CHECK (true);

DROP POLICY IF EXISTS "auth_read_market_research_student" ON public.market_research_student;
CREATE POLICY "auth_read_market_research_student"
    ON public.market_research_student FOR SELECT
    TO authenticated
    USING (true);

DROP POLICY IF EXISTS "anon_insert_market_research_instructor" ON public.market_research_instructor;
CREATE POLICY "anon_insert_market_research_instructor"
    ON public.market_research_instructor FOR INSERT
    TO anon, authenticated
    WITH CHECK (true);

DROP POLICY IF EXISTS "auth_select_market_research_instructor" ON public.market_research_instructor;
CREATE POLICY "auth_select_market_research_instructor"
    ON public.market_research_instructor FOR SELECT
    TO authenticated
    USING (true);

DROP POLICY IF EXISTS "anon_insert_newsletter_subscribers" ON public.newsletter_subscribers;
CREATE POLICY "anon_insert_newsletter_subscribers"
    ON public.newsletter_subscribers FOR INSERT
    TO anon, authenticated
    WITH CHECK (true);

DROP POLICY IF EXISTS "auth_select_newsletter_subscribers" ON public.newsletter_subscribers;
CREATE POLICY "auth_select_newsletter_subscribers"
    ON public.newsletter_subscribers FOR SELECT
    TO authenticated
    USING (true);

DROP POLICY IF EXISTS "anon_insert_site_visitor_events" ON public.site_visitor_events;
CREATE POLICY "anon_insert_site_visitor_events"
    ON public.site_visitor_events FOR INSERT
    TO anon, authenticated
    WITH CHECK (true);

DROP POLICY IF EXISTS "auth_select_site_visitor_events" ON public.site_visitor_events;
CREATE POLICY "auth_select_site_visitor_events"
    ON public.site_visitor_events FOR SELECT
    TO authenticated
    USING (true);

