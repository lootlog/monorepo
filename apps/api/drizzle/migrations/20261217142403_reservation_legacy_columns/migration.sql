DROP TRIGGER IF EXISTS "Reservation_rollout_bridge_trigger" ON "Reservation";--> statement-breakpoint
DROP FUNCTION IF EXISTS "Reservation_rollout_bridge"();--> statement-breakpoint
ALTER TABLE "Reservation" DROP COLUMN "reservationId";--> statement-breakpoint
ALTER TABLE "Reservation" DROP COLUMN "createdDate";--> statement-breakpoint
ALTER TABLE "Reservation" DROP COLUMN "fromDate";--> statement-breakpoint
ALTER TABLE "Reservation" DROP COLUMN "toDate";--> statement-breakpoint
ALTER TABLE "Reservation" DROP COLUMN "createdBy";--> statement-breakpoint
ALTER TABLE "Reservation" ALTER COLUMN "createdByUserId" SET NOT NULL;