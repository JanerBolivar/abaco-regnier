-- AlterTable
ALTER TABLE "EvaluationRound" ADD COLUMN     "selectedScatterIds" TEXT[] DEFAULT ARRAY[]::TEXT[];
