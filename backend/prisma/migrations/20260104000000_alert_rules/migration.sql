CREATE TABLE "alert_rules" (
    "rule_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "event_type" VARCHAR(100),
    "severity" VARCHAR(20),
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "alert_rules_pkey" PRIMARY KEY ("rule_id"),
    CONSTRAINT "alert_rules_condition_check" CHECK ("event_type" IS NOT NULL OR "severity" IS NOT NULL),
    CONSTRAINT "alert_rules_severity_check" CHECK ("severity" IS NULL OR "severity" IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
    CONSTRAINT "alert_rules_name_check" CHECK (length(trim("name")) > 0),
    CONSTRAINT "alert_rules_event_type_check" CHECK ("event_type" IS NULL OR length(trim("event_type")) > 0)
);

CREATE UNIQUE INDEX "alert_rules_rule_id_organization_id_key" ON "alert_rules"("rule_id", "organization_id");
CREATE INDEX "alert_rules_organization_id_enabled_idx" ON "alert_rules"("organization_id", "enabled");

ALTER TABLE "alerts" ADD COLUMN "read_at" TIMESTAMP(3),
    ADD COLUMN "rule_id" UUID,
    ADD COLUMN "rule_name" VARCHAR(100),
    ADD COLUMN "rule_condition" JSONB;

-- Preserve legacy alerts while enforcing one generated alert per event.
CREATE UNIQUE INDEX "alerts_generated_event_key" ON "alerts"("event_id") WHERE "rule_id" IS NOT NULL;
ALTER TABLE "alert_rules" ADD CONSTRAINT "alert_rules_organization_id_fkey"
    FOREIGN KEY ("organization_id") REFERENCES "organizations"("organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "alerts" ADD CONSTRAINT "alerts_rule_id_organization_id_fkey"
    FOREIGN KEY ("rule_id", "organization_id") REFERENCES "alert_rules"("rule_id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;
