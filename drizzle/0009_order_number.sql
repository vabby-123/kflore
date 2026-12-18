ALTER TABLE "orders" ADD COLUMN "order_number" serial NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "receipt_amount" numeric(10, 2);--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_order_number_unique" UNIQUE("order_number");--> statement-breakpoint
UPDATE "orders" o SET "order_number" = 1000000 + r.rn FROM (SELECT "id", row_number() OVER (ORDER BY "created_at", "id") AS rn FROM "orders") r WHERE o."id" = r."id";
--> statement-breakpoint
SELECT setval(pg_get_serial_sequence('orders', 'order_number'), 1000000 + GREATEST((SELECT count(*) FROM "orders"), 0) + 1, false);
