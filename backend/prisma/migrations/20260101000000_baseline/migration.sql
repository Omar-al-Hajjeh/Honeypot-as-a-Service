-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "users" (
    "user_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "email" VARCHAR(150) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "role" VARCHAR(20) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "honeypot_types" (
    "type_id" SERIAL NOT NULL,
    "type_name" VARCHAR(50) NOT NULL,
    "description" TEXT,

    CONSTRAINT "honeypot_types_pkey" PRIMARY KEY ("type_id")
);

-- CreateTable
CREATE TABLE "honeypots" (
    "honeypot_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "type_id" INTEGER NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "ip_address" VARCHAR(45) NOT NULL,
    "status" VARCHAR(30) NOT NULL,
    "created_at" TIMESTAMP(3),

    CONSTRAINT "honeypots_pkey" PRIMARY KEY ("honeypot_id")
);

-- CreateTable
CREATE TABLE "deployments" (
    "deployment_id" UUID NOT NULL,
    "honeypot_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "start_time" TIMESTAMP(3) NOT NULL,
    "end_time" TIMESTAMP(3),
    "status" VARCHAR(30),

    CONSTRAINT "deployments_pkey" PRIMARY KEY ("deployment_id")
);

-- CreateTable
CREATE TABLE "attack_events" (
    "event_id" UUID NOT NULL,
    "honeypot_id" UUID NOT NULL,
    "source_ip" VARCHAR(45) NOT NULL,
    "event_type" VARCHAR(100) NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL,
    "description" TEXT,
    "severity" VARCHAR(20),

    CONSTRAINT "attack_events_pkey" PRIMARY KEY ("event_id")
);

-- CreateTable
CREATE TABLE "alerts" (
    "alert_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "message" TEXT NOT NULL,
    "severity" VARCHAR(20),
    "is_read" BOOLEAN,
    "created_at" TIMESTAMP(3),

    CONSTRAINT "alerts_pkey" PRIMARY KEY ("alert_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "honeypots_user_id_idx" ON "honeypots"("user_id");

-- CreateIndex
CREATE INDEX "honeypots_type_id_idx" ON "honeypots"("type_id");

-- CreateIndex
CREATE INDEX "deployments_honeypot_id_idx" ON "deployments"("honeypot_id");

-- CreateIndex
CREATE INDEX "deployments_user_id_idx" ON "deployments"("user_id");

-- CreateIndex
CREATE INDEX "attack_events_honeypot_id_idx" ON "attack_events"("honeypot_id");

-- CreateIndex
CREATE INDEX "alerts_event_id_idx" ON "alerts"("event_id");

-- CreateIndex
CREATE INDEX "alerts_user_id_idx" ON "alerts"("user_id");

-- AddForeignKey
ALTER TABLE "honeypots" ADD CONSTRAINT "honeypots_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "honeypots" ADD CONSTRAINT "honeypots_type_id_fkey" FOREIGN KEY ("type_id") REFERENCES "honeypot_types"("type_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deployments" ADD CONSTRAINT "deployments_honeypot_id_fkey" FOREIGN KEY ("honeypot_id") REFERENCES "honeypots"("honeypot_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deployments" ADD CONSTRAINT "deployments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attack_events" ADD CONSTRAINT "attack_events_honeypot_id_fkey" FOREIGN KEY ("honeypot_id") REFERENCES "honeypots"("honeypot_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alerts" ADD CONSTRAINT "alerts_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "attack_events"("event_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alerts" ADD CONSTRAINT "alerts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;
