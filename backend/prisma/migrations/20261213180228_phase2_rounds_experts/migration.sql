-- CreateEnum
CREATE TYPE "RoundStatus" AS ENUM ('DRAFT', 'ACTIVE', 'CLOSED');

-- CreateEnum
CREATE TYPE "ExpertSector" AS ENUM ('PODER', 'COMUNIDAD', 'SABER', 'PRODUCTIVO', 'AMBIENTAL');

-- CreateEnum
CREATE TYPE "InvitationStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'COMPLETED');

-- CreateEnum
CREATE TYPE "RegnierRating" AS ENUM ('MP', 'P', 'D', 'IP', 'MIP', 'SR');

-- CreateEnum
CREATE TYPE "ScaleLevel" AS ENUM ('HIGH', 'MEDIUM', 'LOW');

-- CreateTable
CREATE TABLE "EvaluationRound" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "objective" TEXT,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "status" "RoundStatus" NOT NULL DEFAULT 'DRAFT',
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EvaluationRound_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RoundMacroTrend" (
    "id" TEXT NOT NULL,
    "roundId" TEXT NOT NULL,
    "sourceMacroTrendId" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RoundMacroTrend_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RoundTrend" (
    "id" TEXT NOT NULL,
    "roundMacroTrendId" TEXT NOT NULL,
    "sourceTrendId" TEXT,
    "name" TEXT NOT NULL,
    "shortName" TEXT,
    "description" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RoundTrend_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExpertInvitation" (
    "id" TEXT NOT NULL,
    "roundId" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "sector" "ExpertSector" NOT NULL,
    "position" TEXT,
    "experience" TEXT,
    "token" TEXT NOT NULL,
    "status" "InvitationStatus" NOT NULL DEFAULT 'PENDING',
    "emailSentAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExpertInvitation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EvaluationResponse" (
    "id" TEXT NOT NULL,
    "invitationId" TEXT NOT NULL,
    "roundTrendId" TEXT NOT NULL,
    "rating" "RegnierRating" NOT NULL,
    "importance" "ScaleLevel" NOT NULL,
    "governability" "ScaleLevel" NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EvaluationResponse_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EvaluationRound_createdById_idx" ON "EvaluationRound"("createdById");

-- CreateIndex
CREATE INDEX "RoundMacroTrend_roundId_idx" ON "RoundMacroTrend"("roundId");

-- CreateIndex
CREATE INDEX "RoundTrend_roundMacroTrendId_idx" ON "RoundTrend"("roundMacroTrendId");

-- CreateIndex
CREATE UNIQUE INDEX "ExpertInvitation_token_key" ON "ExpertInvitation"("token");

-- CreateIndex
CREATE INDEX "ExpertInvitation_roundId_idx" ON "ExpertInvitation"("roundId");

-- CreateIndex
CREATE UNIQUE INDEX "ExpertInvitation_roundId_email_key" ON "ExpertInvitation"("roundId", "email");

-- CreateIndex
CREATE INDEX "EvaluationResponse_invitationId_idx" ON "EvaluationResponse"("invitationId");

-- CreateIndex
CREATE UNIQUE INDEX "EvaluationResponse_invitationId_roundTrendId_key" ON "EvaluationResponse"("invitationId", "roundTrendId");

-- AddForeignKey
ALTER TABLE "EvaluationRound" ADD CONSTRAINT "EvaluationRound_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoundMacroTrend" ADD CONSTRAINT "RoundMacroTrend_roundId_fkey" FOREIGN KEY ("roundId") REFERENCES "EvaluationRound"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoundMacroTrend" ADD CONSTRAINT "RoundMacroTrend_sourceMacroTrendId_fkey" FOREIGN KEY ("sourceMacroTrendId") REFERENCES "MacroTrend"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoundTrend" ADD CONSTRAINT "RoundTrend_roundMacroTrendId_fkey" FOREIGN KEY ("roundMacroTrendId") REFERENCES "RoundMacroTrend"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoundTrend" ADD CONSTRAINT "RoundTrend_sourceTrendId_fkey" FOREIGN KEY ("sourceTrendId") REFERENCES "Trend"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExpertInvitation" ADD CONSTRAINT "ExpertInvitation_roundId_fkey" FOREIGN KEY ("roundId") REFERENCES "EvaluationRound"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvaluationResponse" ADD CONSTRAINT "EvaluationResponse_invitationId_fkey" FOREIGN KEY ("invitationId") REFERENCES "ExpertInvitation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvaluationResponse" ADD CONSTRAINT "EvaluationResponse_roundTrendId_fkey" FOREIGN KEY ("roundTrendId") REFERENCES "RoundTrend"("id") ON DELETE CASCADE ON UPDATE CASCADE;
