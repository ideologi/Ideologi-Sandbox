ALTER TABLE "evaluation_pairs" DROP CONSTRAINT "evaluation_pairs_hyperlogue_id_hyperlogues_id_fk";
--> statement-breakpoint
ALTER TABLE "evaluation_pairs" DROP CONSTRAINT "evaluation_pairs_submission_id_1_submissions_id_fk";
--> statement-breakpoint
ALTER TABLE "evaluation_pairs" DROP CONSTRAINT "evaluation_pairs_submission_id_2_submissions_id_fk";
--> statement-breakpoint
ALTER TABLE "evaluations" DROP CONSTRAINT "evaluations_evaluation_pair_id_evaluation_pairs_id_fk";
--> statement-breakpoint
ALTER TABLE "evaluations" DROP CONSTRAINT "evaluations_user_id_users_privy_id_fk";
--> statement-breakpoint
ALTER TABLE "feedbacks" DROP CONSTRAINT "feedbacks_user_id_users_privy_id_fk";
--> statement-breakpoint
ALTER TABLE "feedbacks" DROP CONSTRAINT "feedbacks_submission_id_1_submissions_id_fk";
--> statement-breakpoint
ALTER TABLE "feedbacks" DROP CONSTRAINT "feedbacks_submission_id_2_submissions_id_fk";
--> statement-breakpoint
ALTER TABLE "hyperlogue_bookmarks" DROP CONSTRAINT "hyperlogue_bookmarks_user_id_users_privy_id_fk";
--> statement-breakpoint
ALTER TABLE "hyperlogue_bookmarks" DROP CONSTRAINT "hyperlogue_bookmarks_hyperlogue_id_hyperlogues_id_fk";
--> statement-breakpoint
ALTER TABLE "hyperlogue_flags" DROP CONSTRAINT "hyperlogue_flags_user_id_users_privy_id_fk";
--> statement-breakpoint
ALTER TABLE "hyperlogue_flags" DROP CONSTRAINT "hyperlogue_flags_hyperlogue_id_hyperlogues_id_fk";
--> statement-breakpoint
ALTER TABLE "hyperlogue_flags" DROP CONSTRAINT "hyperlogue_flags_flagged_insight_id_submissions_id_fk";
--> statement-breakpoint
ALTER TABLE "hyperlogues" DROP CONSTRAINT "hyperlogues_user_id_users_privy_id_fk";
--> statement-breakpoint
ALTER TABLE "insight_bookmarks" DROP CONSTRAINT "insight_bookmarks_user_id_users_privy_id_fk";
--> statement-breakpoint
ALTER TABLE "insight_bookmarks" DROP CONSTRAINT "insight_bookmarks_submission_id_submissions_id_fk";
--> statement-breakpoint
ALTER TABLE "notifications" DROP CONSTRAINT "notifications_user_id_users_privy_id_fk";
--> statement-breakpoint
ALTER TABLE "reports" DROP CONSTRAINT "reports_reporter_id_users_privy_id_fk";
--> statement-breakpoint
ALTER TABLE "reports" DROP CONSTRAINT "reports_reported_user_id_users_privy_id_fk";
--> statement-breakpoint
ALTER TABLE "submissions" DROP CONSTRAINT "submissions_hyperlogue_id_hyperlogues_id_fk";
--> statement-breakpoint
ALTER TABLE "submissions" DROP CONSTRAINT "submissions_user_id_users_privy_id_fk";
--> statement-breakpoint
ALTER TABLE "support_ticket_comments" DROP CONSTRAINT "support_ticket_comments_ticket_id_support_tickets_id_fk";
--> statement-breakpoint
ALTER TABLE "support_ticket_comments" DROP CONSTRAINT "support_ticket_comments_user_id_users_privy_id_fk";
--> statement-breakpoint
ALTER TABLE "support_tickets" DROP CONSTRAINT "support_tickets_user_id_users_privy_id_fk";
--> statement-breakpoint
ALTER TABLE "transactions" DROP CONSTRAINT "transactions_user_id_users_privy_id_fk";
--> statement-breakpoint
ALTER TABLE "evaluation_pairs" ADD CONSTRAINT "evaluation_pairs_hyperlogue_id_hyperlogues_id_fk" FOREIGN KEY ("hyperlogue_id") REFERENCES "public"."hyperlogues"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evaluation_pairs" ADD CONSTRAINT "evaluation_pairs_submission_id_1_submissions_id_fk" FOREIGN KEY ("submission_id_1") REFERENCES "public"."submissions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evaluation_pairs" ADD CONSTRAINT "evaluation_pairs_submission_id_2_submissions_id_fk" FOREIGN KEY ("submission_id_2") REFERENCES "public"."submissions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evaluations" ADD CONSTRAINT "evaluations_evaluation_pair_id_evaluation_pairs_id_fk" FOREIGN KEY ("evaluation_pair_id") REFERENCES "public"."evaluation_pairs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evaluations" ADD CONSTRAINT "evaluations_user_id_users_privy_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("privy_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedbacks" ADD CONSTRAINT "feedbacks_user_id_users_privy_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("privy_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedbacks" ADD CONSTRAINT "feedbacks_submission_id_1_submissions_id_fk" FOREIGN KEY ("submission_id_1") REFERENCES "public"."submissions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedbacks" ADD CONSTRAINT "feedbacks_submission_id_2_submissions_id_fk" FOREIGN KEY ("submission_id_2") REFERENCES "public"."submissions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hyperlogue_bookmarks" ADD CONSTRAINT "hyperlogue_bookmarks_user_id_users_privy_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("privy_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hyperlogue_bookmarks" ADD CONSTRAINT "hyperlogue_bookmarks_hyperlogue_id_hyperlogues_id_fk" FOREIGN KEY ("hyperlogue_id") REFERENCES "public"."hyperlogues"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hyperlogue_flags" ADD CONSTRAINT "hyperlogue_flags_user_id_users_privy_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("privy_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hyperlogue_flags" ADD CONSTRAINT "hyperlogue_flags_hyperlogue_id_hyperlogues_id_fk" FOREIGN KEY ("hyperlogue_id") REFERENCES "public"."hyperlogues"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hyperlogue_flags" ADD CONSTRAINT "hyperlogue_flags_flagged_insight_id_submissions_id_fk" FOREIGN KEY ("flagged_insight_id") REFERENCES "public"."submissions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hyperlogues" ADD CONSTRAINT "hyperlogues_user_id_users_privy_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("privy_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "insight_bookmarks" ADD CONSTRAINT "insight_bookmarks_user_id_users_privy_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("privy_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "insight_bookmarks" ADD CONSTRAINT "insight_bookmarks_submission_id_submissions_id_fk" FOREIGN KEY ("submission_id") REFERENCES "public"."submissions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_users_privy_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("privy_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_reporter_id_users_privy_id_fk" FOREIGN KEY ("reporter_id") REFERENCES "public"."users"("privy_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_reported_user_id_users_privy_id_fk" FOREIGN KEY ("reported_user_id") REFERENCES "public"."users"("privy_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_hyperlogue_id_hyperlogues_id_fk" FOREIGN KEY ("hyperlogue_id") REFERENCES "public"."hyperlogues"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_user_id_users_privy_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("privy_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_ticket_comments" ADD CONSTRAINT "support_ticket_comments_ticket_id_support_tickets_id_fk" FOREIGN KEY ("ticket_id") REFERENCES "public"."support_tickets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_ticket_comments" ADD CONSTRAINT "support_ticket_comments_user_id_users_privy_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("privy_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_user_id_users_privy_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("privy_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_user_id_users_privy_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("privy_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_content_moderation_moderator_id" ON "content_moderation" USING btree ("moderator_id");--> statement-breakpoint
CREATE INDEX "idx_evaluation_pairs_hyperlogue_id" ON "evaluation_pairs" USING btree ("hyperlogue_id");--> statement-breakpoint
CREATE INDEX "idx_evaluation_pairs_submission_id_1" ON "evaluation_pairs" USING btree ("submission_id_1");--> statement-breakpoint
CREATE INDEX "idx_evaluation_pairs_submission_id_2" ON "evaluation_pairs" USING btree ("submission_id_2");--> statement-breakpoint
CREATE INDEX "idx_evaluation_pairs_evaluator_id" ON "evaluation_pairs" USING btree ("evaluator_id");--> statement-breakpoint
CREATE INDEX "idx_evaluations_evaluation_pair_id" ON "evaluations" USING btree ("evaluation_pair_id");--> statement-breakpoint
CREATE INDEX "idx_evaluations_user_id" ON "evaluations" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_feedbacks_user_id" ON "feedbacks" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_feedbacks_submission_id_1" ON "feedbacks" USING btree ("submission_id_1");--> statement-breakpoint
CREATE INDEX "idx_feedbacks_submission_id_2" ON "feedbacks" USING btree ("submission_id_2");--> statement-breakpoint
CREATE INDEX "idx_hyperlogue_bookmarks_user_id" ON "hyperlogue_bookmarks" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_hyperlogue_bookmarks_hyperlogue_id" ON "hyperlogue_bookmarks" USING btree ("hyperlogue_id");--> statement-breakpoint
CREATE INDEX "idx_hyperlogue_flags_user_id" ON "hyperlogue_flags" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_hyperlogue_flags_hyperlogue_id" ON "hyperlogue_flags" USING btree ("hyperlogue_id");--> statement-breakpoint
CREATE INDEX "idx_hyperlogue_flags_flagged_insight_id" ON "hyperlogue_flags" USING btree ("flagged_insight_id");--> statement-breakpoint
CREATE INDEX "idx_hyperlogues_user_id" ON "hyperlogues" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_insight_bookmarks_user_id" ON "insight_bookmarks" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_insight_bookmarks_submission_id" ON "insight_bookmarks" USING btree ("submission_id");--> statement-breakpoint
CREATE INDEX "idx_notifications_user_id" ON "notifications" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_platform_settings_updated_by" ON "platform_settings" USING btree ("updated_by");--> statement-breakpoint
CREATE INDEX "idx_reports_reporter_id" ON "reports" USING btree ("reporter_id");--> statement-breakpoint
CREATE INDEX "idx_reports_reported_user_id" ON "reports" USING btree ("reported_user_id");--> statement-breakpoint
CREATE INDEX "idx_reports_resolved_by" ON "reports" USING btree ("resolved_by");--> statement-breakpoint
CREATE INDEX "idx_submissions_hyperlogue_id" ON "submissions" USING btree ("hyperlogue_id");--> statement-breakpoint
CREATE INDEX "idx_submissions_user_id" ON "submissions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_support_ticket_comments_ticket_id" ON "support_ticket_comments" USING btree ("ticket_id");--> statement-breakpoint
CREATE INDEX "idx_support_ticket_comments_user_id" ON "support_ticket_comments" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_support_tickets_user_id" ON "support_tickets" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_support_tickets_assigned_to" ON "support_tickets" USING btree ("assigned_to");--> statement-breakpoint
CREATE INDEX "idx_transactions_user_id" ON "transactions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_transactions_hyperlogue_id" ON "transactions" USING btree ("hyperlogue_id");--> statement-breakpoint
CREATE INDEX "idx_user_relationships_follower_id" ON "user_relationships" USING btree ("follower_id");--> statement-breakpoint
CREATE INDEX "idx_user_relationships_following_id" ON "user_relationships" USING btree ("following_id");