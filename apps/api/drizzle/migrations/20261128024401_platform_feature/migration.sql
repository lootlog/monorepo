CREATE TABLE "PlatformFeature" (
	"feature" text PRIMARY KEY,
	"enabled" boolean NOT NULL,
	"updatedByUserId" text NOT NULL,
	"updatedByName" text NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
