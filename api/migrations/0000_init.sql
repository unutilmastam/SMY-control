CREATE TABLE `audit_logs` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`user_id` bigint unsigned,
	`project_id` bigint unsigned,
	`action` varchar(60) NOT NULL,
	`entity` varchar(40) NOT NULL,
	`entity_id` varchar(40),
	`before` json,
	`after` json,
	`ip` varchar(45),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `audit_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `auth_throttle` (
	`key_hash` char(64) NOT NULL,
	`fails` int NOT NULL DEFAULT 0,
	`window_start` datetime(3) NOT NULL,
	`blocked_until` datetime(3),
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `auth_throttle_key_hash` PRIMARY KEY(`key_hash`)
);
--> statement-breakpoint
CREATE TABLE `passkeys` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`public_id` char(26) NOT NULL,
	`user_id` bigint unsigned NOT NULL,
	`credential_id` varchar(255) NOT NULL,
	`public_key` text NOT NULL,
	`counter` int unsigned NOT NULL DEFAULT 0,
	`transports` json,
	`label` varchar(120) NOT NULL,
	`last_used_at` datetime(3),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `passkeys_id` PRIMARY KEY(`id`),
	CONSTRAINT `passkeys_public_id_unique` UNIQUE(`public_id`),
	CONSTRAINT `passkeys_credential_id_unique` UNIQUE(`credential_id`)
);
--> statement-breakpoint
CREATE TABLE `project_events` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`project_id` bigint unsigned NOT NULL,
	`type` enum('EXTENDED','EXPIRING','GRACE','SUSPENDED','REACTIVATED','LOCKED','UNLOCKED','FEE_CHANGED','TAMPER_DETECTED') NOT NULL,
	`meta` json,
	`actor_id` bigint unsigned,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `project_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `project_payments` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`public_id` char(26) NOT NULL,
	`project_id` bigint unsigned NOT NULL,
	`amount` bigint NOT NULL,
	`months` tinyint unsigned NOT NULL,
	`method` enum('CASH','TRANSFER','CLICK','PAYME','OTHER') NOT NULL,
	`paid_at` datetime(3) NOT NULL,
	`period_from` date NOT NULL,
	`period_to` date NOT NULL,
	`note` varchar(500),
	`created_by` bigint unsigned,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `project_payments_id` PRIMARY KEY(`id`),
	CONSTRAINT `project_payments_public_id_unique` UNIQUE(`public_id`)
);
--> statement-breakpoint
CREATE TABLE `projects` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`public_id` char(26) NOT NULL,
	`slug` varchar(40) NOT NULL,
	`name` varchar(120) NOT NULL,
	`url` varchar(255),
	`connect_key_enc` varchar(255) NOT NULL,
	`is_active` boolean NOT NULL DEFAULT true,
	`install_id` char(26) NOT NULL,
	`client_name` varchar(160) NOT NULL,
	`plan` varchar(40) NOT NULL,
	`monthly_fee` bigint NOT NULL,
	`paid_until` datetime(3) NOT NULL,
	`grace_days` tinyint unsigned NOT NULL DEFAULT 3,
	`manual_lock` boolean NOT NULL DEFAULT false,
	`lock_reason` varchar(255),
	`nav_hidden` boolean NOT NULL DEFAULT false,
	`region` json,
	`about` json,
	`setup_controls` json,
	`reset_key_hash` char(64),
	`reset_key_created_at` datetime(3),
	`config_version` int unsigned NOT NULL DEFAULT 1,
	`last_sync_at` datetime(3),
	`last_sync_ip` varchar(45),
	`last_nonce` bigint NOT NULL DEFAULT 0,
	`app_version` varchar(60),
	`report` json,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `projects_id` PRIMARY KEY(`id`),
	CONSTRAINT `projects_public_id_unique` UNIQUE(`public_id`),
	CONSTRAINT `projects_slug_unique` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `refresh_tokens` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`user_id` bigint unsigned NOT NULL,
	`token_hash` char(64) NOT NULL,
	`user_agent` varchar(255),
	`ip` varchar(45),
	`expires_at` datetime(3) NOT NULL,
	`revoked_at` datetime(3),
	`device_id` bigint unsigned,
	`family_id` char(32),
	`parent_id` bigint unsigned,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `refresh_tokens_id` PRIMARY KEY(`id`),
	CONSTRAINT `refresh_tokens_token_hash_unique` UNIQUE(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`key` varchar(60) NOT NULL,
	`value` json NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `settings_key` PRIMARY KEY(`key`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`public_id` char(26) NOT NULL,
	`phone` varchar(16),
	`login` varchar(32),
	`email` varchar(254),
	`password_hash` varchar(72) NOT NULL,
	`full_name` varchar(120) NOT NULL,
	`role` enum('AGENT','ADMIN','MANAGER','ACCOUNTANT','OWNER','WAREHOUSE','COURIER','VENDOR') NOT NULL,
	`avatar_url` varchar(255),
	`prefs` json,
	`locale` enum('uz','uz-Cyrl','ru') NOT NULL DEFAULT 'uz',
	`is_active` boolean NOT NULL DEFAULT true,
	`must_change_password` boolean NOT NULL DEFAULT false,
	`last_seen_at` datetime(3),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_public_id_unique` UNIQUE(`public_id`),
	CONSTRAINT `users_phone_unique` UNIQUE(`phone`),
	CONSTRAINT `users_login_unique` UNIQUE(`login`),
	CONSTRAINT `users_email_unique` UNIQUE(`email`)
);
--> statement-breakpoint
ALTER TABLE `audit_logs` ADD CONSTRAINT `audit_logs_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `passkeys` ADD CONSTRAINT `passkeys_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `project_events` ADD CONSTRAINT `project_events_project_id_projects_id_fk` FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `project_events` ADD CONSTRAINT `project_events_actor_id_users_id_fk` FOREIGN KEY (`actor_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `project_payments` ADD CONSTRAINT `project_payments_project_id_projects_id_fk` FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `project_payments` ADD CONSTRAINT `project_payments_created_by_users_id_fk` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `refresh_tokens` ADD CONSTRAINT `refresh_tokens_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `audit_logs_entity_idx` ON `audit_logs` (`entity`,`entity_id`);--> statement-breakpoint
CREATE INDEX `audit_logs_created_idx` ON `audit_logs` (`created_at`);--> statement-breakpoint
CREATE INDEX `audit_logs_project_idx` ON `audit_logs` (`project_id`);--> statement-breakpoint
CREATE INDEX `auth_throttle_updated_idx` ON `auth_throttle` (`updated_at`);--> statement-breakpoint
CREATE INDEX `passkeys_user_idx` ON `passkeys` (`user_id`);--> statement-breakpoint
CREATE INDEX `project_events_project_idx` ON `project_events` (`project_id`,`id`);--> statement-breakpoint
CREATE INDEX `project_payments_project_paid_idx` ON `project_payments` (`project_id`,`paid_at`);--> statement-breakpoint
CREATE INDEX `projects_active_idx` ON `projects` (`is_active`);--> statement-breakpoint
CREATE INDEX `refresh_tokens_user_idx` ON `refresh_tokens` (`user_id`);--> statement-breakpoint
CREATE INDEX `refresh_tokens_expires_idx` ON `refresh_tokens` (`expires_at`);--> statement-breakpoint
CREATE INDEX `refresh_tokens_family_idx` ON `refresh_tokens` (`family_id`);--> statement-breakpoint
CREATE INDEX `refresh_tokens_parent_idx` ON `refresh_tokens` (`parent_id`);--> statement-breakpoint
CREATE INDEX `users_role_idx` ON `users` (`role`);