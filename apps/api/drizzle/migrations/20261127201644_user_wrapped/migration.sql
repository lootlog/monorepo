CREATE TABLE "UserWrapped" (
	"userId" text,
	"year" integer,
	"payload" jsonb NOT NULL,
	"computedAt" timestamp(3) with time zone NOT NULL,
	"style" text,
	"shareToken" text,
	"sharedAt" timestamp(3) with time zone,
	CONSTRAINT "UserWrapped_pkey" PRIMARY KEY("userId","year")
);
--> statement-breakpoint
CREATE UNIQUE INDEX "UserWrapped_shareToken_key" ON "UserWrapped" ("shareToken");