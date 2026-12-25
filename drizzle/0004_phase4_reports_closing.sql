ALTER TYPE "public"."notification_type" ADD VALUE 'FUND_CLOSED';--> statement-breakpoint
CREATE TABLE "fund_closings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"fund_id" uuid NOT NULL,
	"ledger_balance" numeric(18, 2) NOT NULL,
	"total_confirmed_in" numeric(18, 2) NOT NULL,
	"total_confirmed_out" numeric(18, 2) NOT NULL,
	"actual_cash_balance" numeric(18, 2) NOT NULL,
	"variance_amount" numeric(18, 2) NOT NULL,
	"pending_approvals_count" integer DEFAULT 0 NOT NULL,
	"unsettled_balance_total" numeric(18, 2) DEFAULT '0.00' NOT NULL,
	"reconciliation_note" text,
	"report_snapshot_json" jsonb NOT NULL,
	"closed_by_user_id" uuid NOT NULL,
	"closed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "fund_closings" ADD CONSTRAINT "fund_closings_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fund_closings" ADD CONSTRAINT "fund_closings_fund_id_funds_id_fk" FOREIGN KEY ("fund_id") REFERENCES "public"."funds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fund_closings" ADD CONSTRAINT "fund_closings_closed_by_user_id_users_id_fk" FOREIGN KEY ("closed_by_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "fund_closings_fund_unique_idx" ON "fund_closings" USING btree ("fund_id");--> statement-breakpoint
CREATE INDEX "fund_closings_org_idx" ON "fund_closings" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "fund_closings_closed_at_idx" ON "fund_closings" USING btree ("closed_at");