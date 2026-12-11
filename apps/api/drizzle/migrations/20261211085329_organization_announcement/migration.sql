CREATE TABLE "OrganizationAnnouncement" (
	"guildId" text PRIMARY KEY,
	"text" text NOT NULL,
	"enabled" boolean NOT NULL,
	"updatedByUserId" text NOT NULL,
	"updatedAt" timestamp(3) NOT NULL,
	CONSTRAINT "OrganizationAnnouncement_text_length_check" CHECK (char_length("text") BETWEEN 1 AND 500)
);
--> statement-breakpoint
ALTER TABLE "OrganizationAnnouncement" ADD CONSTRAINT "OrganizationAnnouncement_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild"("id") ON DELETE RESTRICT ON UPDATE CASCADE;