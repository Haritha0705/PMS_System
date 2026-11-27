-- ============================================================
-- Schema migration: Category A extra commission option — Nov 2026
-- ============================================================
-- Adds what was done with achievement above the monthly target:
--   Option A "carry_forward" (existing behaviour) or Option B "commission".
-- Run before deploying the new code. Safe to run more than once.
--
--   psql "$DATABASE_URL" -f server/prisma/migrations-manual/2026-11-extra-commission.sql
-- ============================================================

BEGIN;

ALTER TABLE monthly_paysheets ADD COLUMN IF NOT EXISTS extra_achievement        NUMERIC(15,2) DEFAULT 0               NOT NULL;
ALTER TABLE monthly_paysheets ADD COLUMN IF NOT EXISTS extra_achievement_option VARCHAR(20)   DEFAULT 'carry_forward' NOT NULL;
ALTER TABLE monthly_paysheets ADD COLUMN IF NOT EXISTS extra_commission         NUMERIC(12,2) DEFAULT 0               NOT NULL;

COMMIT;
