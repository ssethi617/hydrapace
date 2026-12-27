CREATE TABLE `container_presets` (
	`id` text PRIMARY KEY NOT NULL,
	`label` text NOT NULL,
	`volume_ml` integer NOT NULL,
	`beverage_type` text NOT NULL,
	`is_primary` integer DEFAULT false NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `daily_checkins` (
	`date` text PRIMARY KEY NOT NULL,
	`energy_level` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `drink_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`timestamp` text NOT NULL,
	`beverage_type` text NOT NULL,
	`raw_volume_ml` integer NOT NULL,
	`multiplier` real NOT NULL,
	`effective_volume_ml` integer NOT NULL,
	`source` text NOT NULL,
	`external_sync_id` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `drink_logs_external_sync_id_unique` ON `drink_logs` (`external_sync_id`);--> statement-breakpoint
CREATE TABLE `reminder_state` (
	`id` integer PRIMARY KEY DEFAULT 1 NOT NULL,
	`consecutive_ignores` integer DEFAULT 0 NOT NULL,
	`interval_multiplier` integer DEFAULT 1 NOT NULL,
	`paused_until_window` text,
	`snooze_until` text,
	`last_scheduled_at` text,
	`last_reason` text
);
--> statement-breakpoint
CREATE TABLE `user_profile` (
	`id` integer PRIMARY KEY DEFAULT 1 NOT NULL,
	`unit` text DEFAULT 'ml' NOT NULL,
	`weight_kg` real DEFAULT 70 NOT NULL,
	`wake_time` text DEFAULT '07:00' NOT NULL,
	`bedtime` text DEFAULT '23:00' NOT NULL,
	`cutoff_minutes_before_bed` integer DEFAULT 120 NOT NULL,
	`primary_container_ml` integer DEFAULT 750 NOT NULL,
	`streak_freezes` integer DEFAULT 0 NOT NULL,
	`is_pro` integer DEFAULT false NOT NULL,
	`onboarding_completed` integer DEFAULT false NOT NULL,
	`theme_mode` text DEFAULT 'system' NOT NULL
);
