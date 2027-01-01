import { integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const drinkLogsTable = sqliteTable('drink_logs', {
  id: text('id').primaryKey(),
  timestamp: text('timestamp').notNull(),
  beverageType: text('beverage_type').notNull(),
  rawVolumeMl: integer('raw_volume_ml').notNull(),
  multiplier: real('multiplier').notNull(),
  effectiveVolumeMl: integer('effective_volume_ml').notNull(),
  source: text('source').notNull(),
  externalSyncId: text('external_sync_id').unique(),
});

export const userProfileTable = sqliteTable('user_profile', {
  id: integer('id').primaryKey().default(1),
  unit: text('unit').notNull().default('ml'),
  weightKg: real('weight_kg').notNull().default(70),
  wakeTime: text('wake_time').notNull().default('07:00'),
  bedtime: text('bedtime').notNull().default('23:00'),
  cutoffMinutesBeforeBed: integer('cutoff_minutes_before_bed').notNull().default(120),
  primaryContainerMl: integer('primary_container_ml').notNull().default(750),
  streakFreezes: integer('streak_freezes').notNull().default(0),
  isPro: integer('is_pro', { mode: 'boolean' }).notNull().default(false),
  onboardingCompleted: integer('onboarding_completed', { mode: 'boolean' }).notNull().default(false),
  themeMode: text('theme_mode').notNull().default('system'),
  tankTheme: text('tank_theme').notNull().default('reef'),
  soundPack: text('sound_pack').notNull().default('crystal_stream'),
  reducedMotion: integer('reduced_motion', { mode: 'boolean' }).notNull().default(false),
});

export const containerPresetsTable = sqliteTable('container_presets', {
  id: text('id').primaryKey(),
  label: text('label').notNull(),
  volumeMl: integer('volume_ml').notNull(),
  beverageType: text('beverage_type').notNull(),
  isPrimary: integer('is_primary', { mode: 'boolean' }).notNull().default(false),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const reminderStateTable = sqliteTable('reminder_state', {
  id: integer('id').primaryKey().default(1),
  consecutiveIgnores: integer('consecutive_ignores').notNull().default(0),
  intervalMultiplier: integer('interval_multiplier').notNull().default(1),
  pausedUntilWindow: text('paused_until_window'),
  snoozeUntil: text('snooze_until'),
  lastScheduledAt: text('last_scheduled_at'),
  lastReason: text('last_reason'),
});
