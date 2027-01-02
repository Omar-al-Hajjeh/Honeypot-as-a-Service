CREATE TABLE "ingest_rate_buckets" (
    "key_id" UUID NOT NULL,
    "window_started_at" TIMESTAMPTZ(3) NOT NULL,
    "request_count" INTEGER NOT NULL CHECK ("request_count" > 0),
    CONSTRAINT "ingest_rate_buckets_pkey" PRIMARY KEY ("key_id"),
    CONSTRAINT "ingest_rate_buckets_key_id_fkey" FOREIGN KEY ("key_id")
      REFERENCES "honeypot_ingest_keys"("key_id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "alert_windows" (
    "rule_id" UUID NOT NULL,
    "honeypot_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "source_ip" VARCHAR(45) NOT NULL,
    "last_alert_at" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "alert_windows_pkey" PRIMARY KEY ("rule_id", "honeypot_id", "source_ip"),
    CONSTRAINT "alert_windows_rule_id_organization_id_fkey" FOREIGN KEY ("rule_id", "organization_id")
      REFERENCES "alert_rules"("rule_id", "organization_id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "alert_windows_honeypot_id_organization_id_fkey" FOREIGN KEY ("honeypot_id", "organization_id")
      REFERENCES "honeypots"("honeypot_id", "organization_id") ON DELETE CASCADE ON UPDATE CASCADE
);
