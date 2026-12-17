CREATE TABLE `countries` (
	`country` text PRIMARY KEY NOT NULL,
	`amount` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `coverage` (
	`slot` integer PRIMARY KEY NOT NULL,
	`amount` integer NOT NULL
);
