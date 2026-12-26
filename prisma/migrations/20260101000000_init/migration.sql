-- CreateEnum
CREATE TYPE "ContractKind" AS ENUM ('tutorial', 'standard', 'daily');

-- CreateEnum
CREATE TYPE "ContractStatus" AS ENUM ('offered', 'active', 'completed', 'abandoned');

-- CreateEnum
CREATE TYPE "BugStatus" AS ENUM ('hidden', 'open', 'fixed');

-- CreateEnum
CREATE TYPE "JobKind" AS ENUM ('repair', 'search', 'test');

-- CreateEnum
CREATE TYPE "JobStatus" AS ENUM ('active', 'review', 'done', 'failed', 'cancelled');

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "authId" UUID,
    "email" TEXT,
    "passwordHash" TEXT,
    "isGuest" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "tokenHash" TEXT NOT NULL,
    "userId" UUID NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("tokenHash")
);

-- CreateTable
CREATE TABLE "RateLimit" (
    "key" TEXT NOT NULL,
    "windowStart" TIMESTAMP(3) NOT NULL,
    "count" INTEGER NOT NULL,

    CONSTRAINT "RateLimit_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "PlayerProfile" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "company" VARCHAR(32) NOT NULL,
    "seed" INTEGER NOT NULL,
    "rolls" INTEGER NOT NULL DEFAULT 0,
    "officeTier" INTEGER NOT NULL DEFAULT 0,
    "autoApprove" BOOLEAN NOT NULL DEFAULT false,
    "autoDeliver" BOOLEAN NOT NULL DEFAULT true,
    "autoAccept" BOOLEAN NOT NULL DEFAULT true,
    "rerolledAt" TIMESTAMP(3),
    "dailyKey" TEXT,
    "hotfix" JSONB,
    "nextHotfixAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "settledAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlayerProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlayerProgression" (
    "playerId" UUID NOT NULL,
    "level" INTEGER NOT NULL DEFAULT 1,
    "xp" INTEGER NOT NULL DEFAULT 0,
    "reputation" INTEGER NOT NULL DEFAULT 0,
    "combo" INTEGER NOT NULL DEFAULT 0,
    "lastFixAt" TIMESTAMP(3),
    "multiFixCharge" INTEGER NOT NULL DEFAULT 0,
    "handFixes" INTEGER NOT NULL DEFAULT 0,
    "agentFixes" INTEGER NOT NULL DEFAULT 0,
    "contracts" INTEGER NOT NULL DEFAULT 0,
    "critters" INTEGER NOT NULL DEFAULT 0,
    "bestCombo" INTEGER NOT NULL DEFAULT 0,
    "reviews" INTEGER NOT NULL DEFAULT 0,
    "hotfixes" INTEGER NOT NULL DEFAULT 0,
    "dailies" INTEGER NOT NULL DEFAULT 0,
    "regressions" INTEGER NOT NULL DEFAULT 0,
    "awayFixes" INTEGER NOT NULL DEFAULT 0,
    "tokensSpent" BIGINT NOT NULL DEFAULT 0,
    "parBeaten" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "PlayerProgression_pkey" PRIMARY KEY ("playerId")
);

-- CreateTable
CREATE TABLE "PlayerWallet" (
    "playerId" UUID NOT NULL,
    "money" BIGINT NOT NULL DEFAULT 0,
    "tokens" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "moneyEarned" BIGINT NOT NULL DEFAULT 0,

    CONSTRAINT "PlayerWallet_pkey" PRIMARY KEY ("playerId")
);

-- CreateTable
CREATE TABLE "PlayerSettings" (
    "playerId" UUID NOT NULL,
    "music" DOUBLE PRECISION NOT NULL DEFAULT 0.5,
    "sfx" DOUBLE PRECISION NOT NULL DEFAULT 0.8,
    "ui" DOUBLE PRECISION NOT NULL DEFAULT 0.6,
    "motion" TEXT NOT NULL DEFAULT 'auto',
    "theme" TEXT NOT NULL DEFAULT 'theme_midnight',
    "trail" TEXT NOT NULL DEFAULT 'trail_foam',
    "decor" TEXT[] DEFAULT ARRAY[]::TEXT[],

    CONSTRAINT "PlayerSettings_pkey" PRIMARY KEY ("playerId")
);

-- CreateTable
CREATE TABLE "TutorialProgress" (
    "playerId" UUID NOT NULL,
    "step" INTEGER NOT NULL DEFAULT 0,
    "done" BOOLEAN NOT NULL DEFAULT false,
    "seen" TEXT[] DEFAULT ARRAY[]::TEXT[],

    CONSTRAINT "TutorialProgress_pkey" PRIMARY KEY ("playerId")
);

-- CreateTable
CREATE TABLE "AgentDefinition" (
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "unlockLevel" INTEGER NOT NULL,

    CONSTRAINT "AgentDefinition_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "ContractDefinition" (
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "tier" INTEGER NOT NULL,
    "unlockLevel" INTEGER NOT NULL,

    CONSTRAINT "ContractDefinition_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "EquipmentDefinition" (
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "maxTier" INTEGER NOT NULL,

    CONSTRAINT "EquipmentDefinition_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "Achievement" (
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "text" TEXT NOT NULL,

    CONSTRAINT "Achievement_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "PlayerContract" (
    "id" UUID NOT NULL,
    "playerId" UUID NOT NULL,
    "definitionKey" TEXT NOT NULL,
    "kind" "ContractKind" NOT NULL,
    "status" "ContractStatus" NOT NULL,
    "slot" INTEGER NOT NULL,
    "seed" INTEGER NOT NULL,
    "tier" INTEGER NOT NULL,
    "level" INTEGER NOT NULL,
    "client" INTEGER NOT NULL,
    "modifier" TEXT,
    "fileCount" INTEGER NOT NULL,
    "bugCount" INTEGER NOT NULL,
    "hiddenCount" INTEGER NOT NULL,
    "effort" DOUBLE PRECISION NOT NULL,
    "payRate" DOUBLE PRECISION NOT NULL,
    "xpRate" DOUBLE PRECISION NOT NULL,
    "rep" INTEGER NOT NULL,
    "parSeconds" INTEGER NOT NULL,
    "periodKey" TEXT,
    "green" BOOLEAN NOT NULL DEFAULT false,
    "handFixes" INTEGER NOT NULL DEFAULT 0,
    "agentFixes" INTEGER NOT NULL DEFAULT 0,
    "critters" INTEGER NOT NULL DEFAULT 0,
    "critterAt" TIMESTAMP(3),
    "paid" BIGINT NOT NULL DEFAULT 0,
    "offeredAt" TIMESTAMP(3) NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "PlayerContract_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProjectFile" (
    "contractId" UUID NOT NULL,
    "index" INTEGER NOT NULL,
    "path" TEXT NOT NULL,
    "seed" BIGINT NOT NULL,

    CONSTRAINT "ProjectFile_pkey" PRIMARY KEY ("contractId","index")
);

-- CreateTable
CREATE TABLE "BugInstance" (
    "id" UUID NOT NULL,
    "contractId" UUID NOT NULL,
    "index" INTEGER NOT NULL,
    "fileIndex" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "difficulty" INTEGER NOT NULL,
    "seed" BIGINT NOT NULL,
    "status" "BugStatus" NOT NULL,
    "claimedAt" TIMESTAMP(3),
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "regression" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "BugInstance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BugRepair" (
    "id" UUID NOT NULL,
    "bugId" UUID NOT NULL,
    "playerId" UUID NOT NULL,
    "agentId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BugRepair_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlayerAgent" (
    "id" UUID NOT NULL,
    "playerId" UUID NOT NULL,
    "definitionKey" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "seed" INTEGER NOT NULL,
    "quirk" TEXT NOT NULL,
    "level" INTEGER NOT NULL DEFAULT 1,
    "xp" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "speedTier" INTEGER NOT NULL DEFAULT 0,
    "accuracyTier" INTEGER NOT NULL DEFAULT 0,
    "contextTier" INTEGER NOT NULL DEFAULT 0,
    "efficiencyTier" INTEGER NOT NULL DEFAULT 0,
    "multitaskTier" INTEGER NOT NULL DEFAULT 0,
    "contractId" UUID,
    "paused" BOOLEAN NOT NULL DEFAULT false,
    "fixed" INTEGER NOT NULL DEFAULT 0,
    "failed" INTEGER NOT NULL DEFAULT 0,
    "hiredAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlayerAgent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentAssignment" (
    "id" UUID NOT NULL,
    "agentId" UUID NOT NULL,
    "contractId" UUID NOT NULL,
    "bugId" UUID,
    "kind" "JobKind" NOT NULL,
    "status" "JobStatus" NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "tokens" INTEGER NOT NULL,
    "seed" BIGINT NOT NULL,
    "flawed" BOOLEAN NOT NULL DEFAULT false,
    "resolvedAt" TIMESTAMP(3),

    CONSTRAINT "AgentAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlayerEquipment" (
    "playerId" UUID NOT NULL,
    "definitionKey" TEXT NOT NULL,
    "tier" INTEGER NOT NULL,

    CONSTRAINT "PlayerEquipment_pkey" PRIMARY KEY ("playerId","definitionKey")
);

-- CreateTable
CREATE TABLE "OfficeUpgrade" (
    "playerId" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "purchasedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OfficeUpgrade_pkey" PRIMARY KEY ("playerId","key")
);

-- CreateTable
CREATE TABLE "PlayerAchievement" (
    "playerId" UUID NOT NULL,
    "achievementKey" TEXT NOT NULL,
    "unlockedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlayerAchievement_pkey" PRIMARY KEY ("playerId","achievementKey")
);

-- CreateTable
CREATE TABLE "BugMastery" (
    "playerId" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "fixed" INTEGER NOT NULL DEFAULT 0,
    "bestMs" INTEGER,

    CONSTRAINT "BugMastery_pkey" PRIMARY KEY ("playerId","type")
);

-- CreateTable
CREATE TABLE "PersonalRecord" (
    "playerId" UUID NOT NULL,
    "definitionKey" TEXT NOT NULL,
    "seconds" INTEGER NOT NULL,

    CONSTRAINT "PersonalRecord_pkey" PRIMARY KEY ("playerId","definitionKey")
);

-- CreateTable
CREATE TABLE "WeeklyChallenge" (
    "playerId" UUID NOT NULL,
    "periodKey" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "goal" INTEGER NOT NULL,
    "progress" INTEGER NOT NULL DEFAULT 0,
    "claimedAt" TIMESTAMP(3),

    CONSTRAINT "WeeklyChallenge_pkey" PRIMARY KEY ("playerId","periodKey","key")
);

-- CreateTable
CREATE TABLE "EconomyTransaction" (
    "id" BIGSERIAL NOT NULL,
    "playerId" UUID NOT NULL,
    "reason" TEXT NOT NULL,
    "money" BIGINT NOT NULL,
    "tokens" DOUBLE PRECISION NOT NULL,
    "xp" INTEGER NOT NULL,
    "balance" BIGINT NOT NULL,
    "ref" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EconomyTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GameplayEvent" (
    "id" BIGSERIAL NOT NULL,
    "playerId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "level" INTEGER NOT NULL,
    "props" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GameplayEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_authId_key" ON "User"("authId");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "PlayerProfile_userId_key" ON "PlayerProfile"("userId");

-- CreateIndex
CREATE INDEX "PlayerProgression_level_idx" ON "PlayerProgression"("level");

-- CreateIndex
CREATE INDEX "PlayerContract_playerId_status_idx" ON "PlayerContract"("playerId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "PlayerContract_playerId_periodKey_key" ON "PlayerContract"("playerId", "periodKey");

-- CreateIndex
CREATE UNIQUE INDEX "BugInstance_contractId_index_key" ON "BugInstance"("contractId", "index");

-- CreateIndex
CREATE UNIQUE INDEX "BugRepair_bugId_key" ON "BugRepair"("bugId");

-- CreateIndex
CREATE INDEX "BugRepair_playerId_createdAt_idx" ON "BugRepair"("playerId", "createdAt");

-- CreateIndex
CREATE INDEX "PlayerAgent_playerId_idx" ON "PlayerAgent"("playerId");

-- CreateIndex
CREATE INDEX "AgentAssignment_agentId_resolvedAt_idx" ON "AgentAssignment"("agentId", "resolvedAt");

-- CreateIndex
CREATE INDEX "AgentAssignment_contractId_status_idx" ON "AgentAssignment"("contractId", "status");

-- CreateIndex
CREATE INDEX "EconomyTransaction_playerId_createdAt_idx" ON "EconomyTransaction"("playerId", "createdAt");

-- CreateIndex
CREATE INDEX "GameplayEvent_name_createdAt_idx" ON "GameplayEvent"("name", "createdAt");

-- CreateIndex
CREATE INDEX "GameplayEvent_playerId_createdAt_idx" ON "GameplayEvent"("playerId", "createdAt");

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerProfile" ADD CONSTRAINT "PlayerProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerProgression" ADD CONSTRAINT "PlayerProgression_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "PlayerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerWallet" ADD CONSTRAINT "PlayerWallet_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "PlayerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerSettings" ADD CONSTRAINT "PlayerSettings_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "PlayerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TutorialProgress" ADD CONSTRAINT "TutorialProgress_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "PlayerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerContract" ADD CONSTRAINT "PlayerContract_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "PlayerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerContract" ADD CONSTRAINT "PlayerContract_definitionKey_fkey" FOREIGN KEY ("definitionKey") REFERENCES "ContractDefinition"("key") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectFile" ADD CONSTRAINT "ProjectFile_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "PlayerContract"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BugInstance" ADD CONSTRAINT "BugInstance_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "PlayerContract"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BugInstance" ADD CONSTRAINT "BugInstance_contractId_fileIndex_fkey" FOREIGN KEY ("contractId", "fileIndex") REFERENCES "ProjectFile"("contractId", "index") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BugRepair" ADD CONSTRAINT "BugRepair_bugId_fkey" FOREIGN KEY ("bugId") REFERENCES "BugInstance"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BugRepair" ADD CONSTRAINT "BugRepair_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "PlayerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BugRepair" ADD CONSTRAINT "BugRepair_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "PlayerAgent"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerAgent" ADD CONSTRAINT "PlayerAgent_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "PlayerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerAgent" ADD CONSTRAINT "PlayerAgent_definitionKey_fkey" FOREIGN KEY ("definitionKey") REFERENCES "AgentDefinition"("key") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentAssignment" ADD CONSTRAINT "AgentAssignment_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "PlayerAgent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentAssignment" ADD CONSTRAINT "AgentAssignment_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "PlayerContract"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentAssignment" ADD CONSTRAINT "AgentAssignment_bugId_fkey" FOREIGN KEY ("bugId") REFERENCES "BugInstance"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerEquipment" ADD CONSTRAINT "PlayerEquipment_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "PlayerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerEquipment" ADD CONSTRAINT "PlayerEquipment_definitionKey_fkey" FOREIGN KEY ("definitionKey") REFERENCES "EquipmentDefinition"("key") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OfficeUpgrade" ADD CONSTRAINT "OfficeUpgrade_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "PlayerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerAchievement" ADD CONSTRAINT "PlayerAchievement_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "PlayerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerAchievement" ADD CONSTRAINT "PlayerAchievement_achievementKey_fkey" FOREIGN KEY ("achievementKey") REFERENCES "Achievement"("key") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BugMastery" ADD CONSTRAINT "BugMastery_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "PlayerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PersonalRecord" ADD CONSTRAINT "PersonalRecord_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "PlayerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PersonalRecord" ADD CONSTRAINT "PersonalRecord_definitionKey_fkey" FOREIGN KEY ("definitionKey") REFERENCES "ContractDefinition"("key") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeeklyChallenge" ADD CONSTRAINT "WeeklyChallenge_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "PlayerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EconomyTransaction" ADD CONSTRAINT "EconomyTransaction_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "PlayerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameplayEvent" ADD CONSTRAINT "GameplayEvent_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "PlayerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Safety nets below the application: even a bug in the game code cannot break these.
ALTER TABLE "PlayerWallet" ADD CONSTRAINT "wallet_never_negative" CHECK ("money" >= 0 AND "tokens" >= 0 AND "moneyEarned" >= 0);
ALTER TABLE "PlayerProgression" ADD CONSTRAINT "progression_in_range" CHECK ("level" BETWEEN 1 AND 100 AND "xp" >= 0 AND "reputation" >= 0);
ALTER TABLE "PlayerEquipment" ADD CONSTRAINT "equipment_tier_positive" CHECK ("tier" >= 1);

-- A bug has at most one live assignment.
CREATE UNIQUE INDEX "AgentAssignment_one_live_per_bug" ON "AgentAssignment"("bugId") WHERE "status" IN ('active', 'review');

-- Supabase exposes the public schema through its data API. The game server connects as the table
-- owner and is unaffected; everyone else gets nothing, because no policies are defined.
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Session" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RateLimit" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PlayerProfile" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PlayerProgression" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PlayerWallet" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PlayerSettings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TutorialProgress" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AgentDefinition" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ContractDefinition" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "EquipmentDefinition" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Achievement" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PlayerContract" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ProjectFile" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "BugInstance" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "BugRepair" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PlayerAgent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AgentAssignment" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PlayerEquipment" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "OfficeUpgrade" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PlayerAchievement" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "BugMastery" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PersonalRecord" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WeeklyChallenge" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "EconomyTransaction" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "GameplayEvent" ENABLE ROW LEVEL SECURITY;
