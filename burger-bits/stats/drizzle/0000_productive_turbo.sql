CREATE TABLE `limits` (
	`key` text PRIMARY KEY NOT NULL,
	`hits` integer NOT NULL,
	`until` integer NOT NULL,
	`level` integer NOT NULL,
	`expiry` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `expiry` ON `limits` (`expiry`);--> statement-breakpoint
CREATE TABLE `recipes` (
	`code` integer PRIMARY KEY NOT NULL,
	`hits` integer NOT NULL,
	`created` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `most_picked` ON `recipes` (`hits`,`code`);--> statement-breakpoint
CREATE TABLE `tokens` (
	`key` text PRIMARY KEY NOT NULL,
	`expiry` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `tokenexpiry` ON `tokens` (`expiry`);--> statement-breakpoint
CREATE TABLE `totals` (
	`day` integer PRIMARY KEY NOT NULL,
	`uniques` integer NOT NULL,
	`claims` integer NOT NULL
);
