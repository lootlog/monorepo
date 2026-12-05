ALTER TABLE "PlatformFeature" ALTER COLUMN "updatedAt" SET DATA TYPE timestamp(3) with time zone USING "updatedAt" AT TIME ZONE 'UTC';
