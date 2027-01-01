DROP TABLE `daily_checkins`;--> statement-breakpoint
ALTER TABLE `user_profile` ADD `tank_theme` text DEFAULT 'reef' NOT NULL;--> statement-breakpoint
ALTER TABLE `user_profile` ADD `sound_pack` text DEFAULT 'crystal_stream' NOT NULL;--> statement-breakpoint
ALTER TABLE `user_profile` ADD `reduced_motion` integer DEFAULT false NOT NULL;