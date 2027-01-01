CREATE TABLE `shared_groups` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`icon` text,
	`color` text,
	`category_id` text,
	`account_id` text,
	`split_history_json` text NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `shared_group_members` (
	`id` text PRIMARY KEY NOT NULL,
	`group_id` text NOT NULL,
	`name` text NOT NULL,
	`alias` text,
	`is_owner` integer DEFAULT false NOT NULL,
	`percentage` real NOT NULL,
	`color` text NOT NULL,
	`archived_at` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`group_id`) REFERENCES `shared_groups`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `shared_group_members_group_idx` ON `shared_group_members` (`group_id`);--> statement-breakpoint
ALTER TABLE `transaction_groups` ADD `shared_group_id` text;--> statement-breakpoint
ALTER TABLE `transaction_groups` ADD `shared_member_id` text;--> statement-breakpoint
ALTER TABLE `transaction_groups` ADD `consolidated_shared_group_id` text;--> statement-breakpoint
ALTER TABLE `transactions` ADD `shared_group_id` text;--> statement-breakpoint
ALTER TABLE `transactions` ADD `shared_member_id` text;--> statement-breakpoint
ALTER TABLE `transactions` ADD `consolidated_shared_group_id` text;--> statement-breakpoint
ALTER TABLE `transactions` ADD `consolidated_period` text;--> statement-breakpoint
CREATE INDEX `transactions_shared_group_idx` ON `transactions` (`shared_group_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `transactions_consolidated_group_period_idx` ON `transactions` (`consolidated_shared_group_id`,`consolidated_period`);