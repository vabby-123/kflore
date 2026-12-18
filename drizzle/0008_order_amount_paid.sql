ALTER TABLE "orders" ADD COLUMN "amount_paid" numeric(10, 2) DEFAULT '0' NOT NULL;--> statement-breakpoint
UPDATE "orders" SET "amount_paid" = "subtotal" WHERE "payment_status" = 'PAID';
