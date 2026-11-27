-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Lang" AS ENUM ('en', 'hi', 'hinglish', 'te');

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('parent', 'admin');

-- CreateEnum
CREATE TYPE "BehaviourArea" AS ENUM ('sleep', 'eating', 'communication', 'social', 'emotions', 'repetitive_play', 'sensory', 'movement', 'self_care', 'safety');

-- CreateEnum
CREATE TYPE "Direction" AS ENUM ('want_less', 'want_more', 'just_watch');

-- CreateEnum
CREATE TYPE "TrackStatus" AS ENUM ('active', 'suggested', 'paused');

-- CreateEnum
CREATE TYPE "TimeOfDay" AS ENUM ('morning', 'afternoon', 'evening', 'night');

-- CreateEnum
CREATE TYPE "Intensity" AS ENUM ('mild', 'moderate', 'strong');

-- CreateEnum
CREATE TYPE "EntrySource" AS ENUM ('chat', 'quick_add', 'edit');

-- CreateEnum
CREATE TYPE "LogKind" AS ENUM ('note', 'voice');

-- CreateEnum
CREATE TYPE "SessionType" AS ENUM ('speech', 'occupational', 'behaviour', 'special_education', 'physio', 'group_play', 'parent_training', 'assessment');

-- CreateEnum
CREATE TYPE "SessionMode" AS ENUM ('in_person', 'online');

-- CreateEnum
CREATE TYPE "MessageRole" AS ENUM ('parent', 'manno');

-- CreateEnum
CREATE TYPE "DraftStatus" AS ENUM ('pending', 'clarifying', 'confirming', 'saved', 'expired');

-- CreateTable
CREATE TABLE "Parent" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "preferredLang" "Lang" NOT NULL DEFAULT 'en',
    "area" TEXT,
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "role" "Role" NOT NULL DEFAULT 'parent',
    "consentAt" TIMESTAMP(3) NOT NULL,
    "voiceConsentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Parent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Child" (
    "id" UUID NOT NULL,
    "parentId" UUID NOT NULL,
    "firstName" TEXT NOT NULL,
    "nickname" TEXT,
    "dob" DATE,
    "homePracticeGoals" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Child_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrackedBehaviour" (
    "id" UUID NOT NULL,
    "childId" UUID NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "nameLocal" VARCHAR(60),
    "area" "BehaviourArea" NOT NULL,
    "direction" "Direction" NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "status" "TrackStatus" NOT NULL DEFAULT 'active',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TrackedBehaviour_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrackEntry" (
    "id" UUID NOT NULL,
    "childId" UUID NOT NULL,
    "trackedBehaviourId" UUID,
    "area" "BehaviourArea" NOT NULL,
    "behaviour" VARCHAR(120) NOT NULL,
    "date" DATE NOT NULL,
    "timeOfDay" "TimeOfDay",
    "count" INTEGER NOT NULL DEFAULT 1,
    "intensity" "Intensity",
    "durationMin" INTEGER,
    "before" VARCHAR(200),
    "after" VARCHAR(200),
    "setting" TEXT,
    "isNewSkill" BOOLEAN NOT NULL DEFAULT false,
    "isLostSkill" BOOLEAN NOT NULL DEFAULT false,
    "source" "EntrySource" NOT NULL,
    "clientMessageId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TrackEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActivityLog" (
    "id" UUID NOT NULL,
    "childId" UUID NOT NULL,
    "kind" "LogKind" NOT NULL DEFAULT 'note',
    "caption" VARCHAR(500) NOT NULL,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "activities" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "mood" TEXT,
    "sleepStart" TIMESTAMP(3),
    "sleepEnd" TIMESTAMP(3),
    "meals" INTEGER,
    "eventDate" DATE NOT NULL,
    "sourceLanguage" "Lang" NOT NULL,
    "originalText" TEXT NOT NULL,
    "clientMessageId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ActivityLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CdcCentre" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "area" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "phone" TEXT NOT NULL,
    "languages" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "isDemo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CdcCentre_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CdcSession" (
    "id" UUID NOT NULL,
    "centreId" UUID NOT NULL,
    "type" "SessionType" NOT NULL,
    "title" TEXT NOT NULL,
    "ageMinMonths" INTEGER NOT NULL,
    "ageMaxMonths" INTEGER NOT NULL,
    "days" TEXT[],
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "mode" "SessionMode" NOT NULL,
    "languages" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "feeText" TEXT,
    "seats" INTEGER,
    "validFrom" DATE NOT NULL,
    "validTo" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CdcSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SavedSession" (
    "id" UUID NOT NULL,
    "parentId" UUID NOT NULL,
    "sessionId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SavedSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ApprovedTip" (
    "id" UUID NOT NULL,
    "topic" TEXT NOT NULL,
    "lang" "Lang" NOT NULL,
    "text" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "isDemo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ApprovedTip_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Conversation" (
    "id" UUID NOT NULL,
    "parentId" UUID NOT NULL,
    "childId" UUID NOT NULL,
    "state" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Conversation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Message" (
    "id" UUID NOT NULL,
    "conversationId" UUID NOT NULL,
    "role" "MessageRole" NOT NULL,
    "text" TEXT NOT NULL,
    "lang" "Lang" NOT NULL,
    "card" JSONB,
    "clientMessageId" TEXT NOT NULL,
    "flagged" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Message_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Draft" (
    "id" UUID NOT NULL,
    "conversationId" UUID NOT NULL,
    "payload" JSONB NOT NULL,
    "status" "DraftStatus" NOT NULL DEFAULT 'pending',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Draft_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Alert" (
    "id" UUID NOT NULL,
    "parentId" UUID NOT NULL,
    "childId" UUID NOT NULL,
    "messageId" UUID NOT NULL,
    "category" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Alert_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" UUID NOT NULL,
    "parentId" UUID NOT NULL,
    "tool" TEXT NOT NULL,
    "argsRedacted" JSONB NOT NULL,
    "resultSummary" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Parent_email_key" ON "Parent"("email");

-- CreateIndex
CREATE INDEX "Child_parentId_idx" ON "Child"("parentId");

-- CreateIndex
CREATE INDEX "TrackedBehaviour_childId_idx" ON "TrackedBehaviour"("childId");

-- CreateIndex
CREATE UNIQUE INDEX "TrackEntry_clientMessageId_key" ON "TrackEntry"("clientMessageId");

-- CreateIndex
CREATE INDEX "TrackEntry_childId_date_idx" ON "TrackEntry"("childId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "ActivityLog_clientMessageId_key" ON "ActivityLog"("clientMessageId");

-- CreateIndex
CREATE INDEX "ActivityLog_childId_eventDate_idx" ON "ActivityLog"("childId", "eventDate");

-- CreateIndex
CREATE INDEX "CdcSession_centreId_idx" ON "CdcSession"("centreId");

-- CreateIndex
CREATE UNIQUE INDEX "SavedSession_parentId_sessionId_key" ON "SavedSession"("parentId", "sessionId");

-- CreateIndex
CREATE INDEX "ApprovedTip_topic_lang_idx" ON "ApprovedTip"("topic", "lang");

-- CreateIndex
CREATE INDEX "Conversation_parentId_childId_idx" ON "Conversation"("parentId", "childId");

-- CreateIndex
CREATE UNIQUE INDEX "Message_clientMessageId_key" ON "Message"("clientMessageId");

-- CreateIndex
CREATE INDEX "Message_conversationId_createdAt_idx" ON "Message"("conversationId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_parentId_createdAt_idx" ON "AuditLog"("parentId", "createdAt");

-- AddForeignKey
ALTER TABLE "Child" ADD CONSTRAINT "Child_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Parent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrackedBehaviour" ADD CONSTRAINT "TrackedBehaviour_childId_fkey" FOREIGN KEY ("childId") REFERENCES "Child"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrackEntry" ADD CONSTRAINT "TrackEntry_childId_fkey" FOREIGN KEY ("childId") REFERENCES "Child"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrackEntry" ADD CONSTRAINT "TrackEntry_trackedBehaviourId_fkey" FOREIGN KEY ("trackedBehaviourId") REFERENCES "TrackedBehaviour"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityLog" ADD CONSTRAINT "ActivityLog_childId_fkey" FOREIGN KEY ("childId") REFERENCES "Child"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CdcSession" ADD CONSTRAINT "CdcSession_centreId_fkey" FOREIGN KEY ("centreId") REFERENCES "CdcCentre"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SavedSession" ADD CONSTRAINT "SavedSession_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Parent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SavedSession" ADD CONSTRAINT "SavedSession_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "CdcSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Conversation" ADD CONSTRAINT "Conversation_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Parent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Conversation" ADD CONSTRAINT "Conversation_childId_fkey" FOREIGN KEY ("childId") REFERENCES "Child"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Draft" ADD CONSTRAINT "Draft_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Alert" ADD CONSTRAINT "Alert_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Parent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Alert" ADD CONSTRAINT "Alert_childId_fkey" FOREIGN KEY ("childId") REFERENCES "Child"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Alert" ADD CONSTRAINT "Alert_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "Message"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Parent"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Range checks (defence in depth; Zod validates first)
ALTER TABLE "TrackEntry" ADD CONSTRAINT "TrackEntry_count_range" CHECK ("count" BETWEEN 1 AND 50);
ALTER TABLE "ActivityLog" ADD CONSTRAINT "ActivityLog_meals_range" CHECK ("meals" IS NULL OR "meals" BETWEEN 0 AND 10);
ALTER TABLE "Parent" ADD CONSTRAINT "Parent_email_lowercase" CHECK ("email" = lower("email"));
