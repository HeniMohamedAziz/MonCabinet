CREATE TABLE `messages` (
	`id` text PRIMARY KEY NOT NULL,
	`sender_role` text NOT NULL,
	`content` text NOT NULL,
	`timestamp` integer NOT NULL
);
