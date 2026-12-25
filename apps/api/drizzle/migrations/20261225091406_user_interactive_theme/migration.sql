CREATE TABLE "UserPremiumAudit" (
	"id" serial PRIMARY KEY,
	"userId" text NOT NULL,
	"operatorUserId" text NOT NULL,
	"granted" boolean NOT NULL,
	"createdAt" timestamp(3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "UserSettings" ADD COLUMN "premium" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "UserSettings" ADD COLUMN "interactiveThemeActive" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "UserSettings" ADD COLUMN "interactiveThemeSettings" jsonb;--> statement-breakpoint
CREATE INDEX "UserPremiumAudit_userId_id_idx" ON "UserPremiumAudit" ("userId","id");--> statement-breakpoint
CREATE INDEX "UserSettings_premium_idx" ON "UserSettings" ("userId") WHERE "premium";