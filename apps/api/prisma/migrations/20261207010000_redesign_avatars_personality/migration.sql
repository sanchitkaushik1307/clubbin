-- AlterTable
ALTER TABLE "UserProfile" ADD COLUMN "avatarId" TEXT NOT NULL DEFAULT 'violet-aria',
ADD COLUMN "socialEnergy" TEXT,
ADD COLUMN "personalityAnswers" JSONB NOT NULL DEFAULT '[]';

-- AlterTable
ALTER TABLE "UserPreference" ADD COLUMN "preferredSocialEnergies" TEXT[] DEFAULT ARRAY[]::TEXT[],
ALTER COLUMN "budgetMinInr" SET DEFAULT 0,
ALTER COLUMN "budgetMaxInr" SET DEFAULT 0;

-- AlterTable
ALTER TABLE "VenueEntryPolicy" ADD COLUMN "registrationDeadline" TEXT,
ADD COLUMN "requiresConfirmation" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "ClubbingPlan" ALTER COLUMN "budgetPerPersonInr" SET DEFAULT 0;

-- AlterTable
ALTER TABLE "Group" ADD COLUMN "startTime" TEXT NOT NULL DEFAULT '22:00',
ADD COLUMN "requiresApproval" BOOLEAN NOT NULL DEFAULT true,
ALTER COLUMN "entryBudgetInr" SET DEFAULT 0;
