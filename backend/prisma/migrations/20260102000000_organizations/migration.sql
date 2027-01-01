BEGIN;
-- CreateEnum
CREATE TYPE "OrganizationRole" AS ENUM ('ADMIN', 'MEMBER', 'VIEWER');

-- DropForeignKey
ALTER TABLE "honeypots" DROP CONSTRAINT "honeypots_user_id_fkey";

-- DropForeignKey
ALTER TABLE "deployments" DROP CONSTRAINT "deployments_honeypot_id_fkey";

-- DropForeignKey
ALTER TABLE "deployments" DROP CONSTRAINT "deployments_user_id_fkey";

-- DropForeignKey
ALTER TABLE "attack_events" DROP CONSTRAINT "attack_events_honeypot_id_fkey";

-- DropForeignKey
ALTER TABLE "alerts" DROP CONSTRAINT "alerts_event_id_fkey";

-- DropForeignKey
ALTER TABLE "alerts" DROP CONSTRAINT "alerts_user_id_fkey";

-- DropIndex
DROP INDEX "honeypots_user_id_idx";

-- DropIndex
DROP INDEX "deployments_honeypot_id_idx";

-- DropIndex
DROP INDEX "deployments_user_id_idx";

-- DropIndex
DROP INDEX "attack_events_honeypot_id_idx";

-- DropIndex
DROP INDEX "alerts_event_id_idx";

-- DropIndex
DROP INDEX "alerts_user_id_idx";

-- CreateTable
CREATE TABLE "organizations" (
    "organization_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organizations_pkey" PRIMARY KEY ("organization_id")
);

-- CreateTable
CREATE TABLE "memberships" (
    "organization_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "role" "OrganizationRole" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "memberships_pkey" PRIMARY KEY ("organization_id","user_id")
);

-- CreateTable
CREATE TABLE "invitations" (
    "invitation_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "email" VARCHAR(150) NOT NULL,
    "role" "OrganizationRole" NOT NULL,
    "token_hash" VARCHAR(64) NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "accepted_at" TIMESTAMP(3),
    "invited_by_user_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "invitations_pkey" PRIMARY KEY ("invitation_id")
);


-- Preserve existing ownership by creating one organization per user.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM deployments d JOIN honeypots h ON h.honeypot_id=d.honeypot_id WHERE d.user_id<>h.user_id)
     OR EXISTS (SELECT 1 FROM alerts a JOIN attack_events e ON e.event_id=a.event_id JOIN honeypots h ON h.honeypot_id=e.honeypot_id WHERE a.user_id<>h.user_id)
  THEN RAISE EXCEPTION 'Legacy deployment or alert ownership is inconsistent; resolve before migrating'; END IF;
END $$;
INSERT INTO organizations (organization_id, name, created_at, updated_at)
SELECT user_id, left(name || '''s organization',100), created_at, CURRENT_TIMESTAMP FROM users;
INSERT INTO memberships (organization_id,user_id,role,created_at)
SELECT user_id,user_id,'ADMIN'::"OrganizationRole",created_at FROM users;
ALTER TABLE honeypots ADD COLUMN organization_id UUID;
UPDATE honeypots SET organization_id=user_id;
ALTER TABLE deployments RENAME COLUMN user_id TO created_by_user_id;
ALTER TABLE deployments ADD COLUMN organization_id UUID;
UPDATE deployments d SET organization_id=h.organization_id FROM honeypots h WHERE h.honeypot_id=d.honeypot_id;
ALTER TABLE attack_events ADD COLUMN organization_id UUID;
UPDATE attack_events e SET organization_id=h.organization_id FROM honeypots h WHERE h.honeypot_id=e.honeypot_id;
ALTER TABLE alerts ADD COLUMN organization_id UUID;
UPDATE alerts a SET organization_id=e.organization_id FROM attack_events e WHERE e.event_id=a.event_id;
ALTER TABLE honeypots ALTER COLUMN organization_id SET NOT NULL, DROP COLUMN user_id;
ALTER TABLE deployments ALTER COLUMN organization_id SET NOT NULL;
ALTER TABLE attack_events ALTER COLUMN organization_id SET NOT NULL;
ALTER TABLE alerts ALTER COLUMN organization_id SET NOT NULL, DROP COLUMN user_id;
ALTER TABLE users DROP COLUMN role;
-- CreateIndex
CREATE INDEX "memberships_user_id_idx" ON "memberships"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "invitations_token_hash_key" ON "invitations"("token_hash");

-- CreateIndex
CREATE INDEX "invitations_organization_id_idx" ON "invitations"("organization_id");

-- CreateIndex
CREATE INDEX "honeypots_organization_id_idx" ON "honeypots"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "honeypots_honeypot_id_organization_id_key" ON "honeypots"("honeypot_id", "organization_id");

-- CreateIndex
CREATE INDEX "deployments_honeypot_id_organization_id_idx" ON "deployments"("honeypot_id", "organization_id");

-- CreateIndex
CREATE INDEX "deployments_created_by_user_id_idx" ON "deployments"("created_by_user_id");

-- CreateIndex
CREATE INDEX "attack_events_honeypot_id_organization_id_idx" ON "attack_events"("honeypot_id", "organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "attack_events_event_id_organization_id_key" ON "attack_events"("event_id", "organization_id");

-- CreateIndex
CREATE INDEX "alerts_event_id_organization_id_idx" ON "alerts"("event_id", "organization_id");

-- AddForeignKey
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_invited_by_user_id_fkey" FOREIGN KEY ("invited_by_user_id") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "honeypots" ADD CONSTRAINT "honeypots_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deployments" ADD CONSTRAINT "deployments_honeypot_id_organization_id_fkey" FOREIGN KEY ("honeypot_id", "organization_id") REFERENCES "honeypots"("honeypot_id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deployments" ADD CONSTRAINT "deployments_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attack_events" ADD CONSTRAINT "attack_events_honeypot_id_organization_id_fkey" FOREIGN KEY ("honeypot_id", "organization_id") REFERENCES "honeypots"("honeypot_id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alerts" ADD CONSTRAINT "alerts_event_id_organization_id_fkey" FOREIGN KEY ("event_id", "organization_id") REFERENCES "attack_events"("event_id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;


COMMIT;
