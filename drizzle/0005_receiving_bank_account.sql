ALTER TABLE "funds" ADD COLUMN "receiving_bank_name" varchar(100);--> statement-breakpoint
ALTER TABLE "funds" ADD COLUMN "receiving_account_no" varchar(64);--> statement-breakpoint
ALTER TABLE "funds" ADD COLUMN "receiving_account_name" varchar(160);