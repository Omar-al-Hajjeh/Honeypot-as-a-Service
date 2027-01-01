-- AlterTable
ALTER TABLE "attack_events" ADD COLUMN     "external_event_id" VARCHAR(200);

-- CreateTable
CREATE TABLE "honeypot_ingest_keys" (
    "key_id" UUID NOT NULL,
    "honeypot_id" UUID NOT NULL,
    "key_hash" VARCHAR(64) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMP(3),

    CONSTRAINT "honeypot_ingest_keys_pkey" PRIMARY KEY ("key_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "honeypot_ingest_keys_honeypot_id_key" ON "honeypot_ingest_keys"("honeypot_id");

-- CreateIndex
CREATE UNIQUE INDEX "honeypot_ingest_keys_key_hash_key" ON "honeypot_ingest_keys"("key_hash");

-- CreateIndex
CREATE UNIQUE INDEX "attack_events_honeypot_id_external_event_id_key" ON "attack_events"("honeypot_id", "external_event_id");

-- AddForeignKey
ALTER TABLE "honeypot_ingest_keys" ADD CONSTRAINT "honeypot_ingest_keys_honeypot_id_fkey" FOREIGN KEY ("honeypot_id") REFERENCES "honeypots"("honeypot_id") ON DELETE RESTRICT ON UPDATE CASCADE;
