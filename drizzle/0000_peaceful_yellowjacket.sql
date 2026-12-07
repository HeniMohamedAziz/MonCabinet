CREATE TABLE `appointments` (
	`id` text PRIMARY KEY NOT NULL,
	`patient_id` text NOT NULL,
	`scheduled_date` integer NOT NULL,
	`reason` text,
	`doctor_notes` text,
	FOREIGN KEY (`patient_id`) REFERENCES `patients`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `patients` (
	`id` text PRIMARY KEY NOT NULL,
	`national_id` text,
	`first_name` text NOT NULL,
	`last_name` text NOT NULL,
	`dob` integer,
	`gender` text,
	`blood_type` text,
	`phone` text,
	`address` text,
	`allergies` text,
	`chronic_conditions` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `patients_national_id_unique` ON `patients` (`national_id`);--> statement-breakpoint
CREATE TABLE `payments` (
	`id` text PRIMARY KEY NOT NULL,
	`visit_id` text NOT NULL,
	`patient_id` text NOT NULL,
	`amount` real NOT NULL,
	`method` text NOT NULL,
	`recorded_at` integer NOT NULL,
	FOREIGN KEY (`visit_id`) REFERENCES `visits`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`patient_id`) REFERENCES `patients`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `prescriptions` (
	`id` text PRIMARY KEY NOT NULL,
	`visit_id` text NOT NULL,
	`medication_name` text NOT NULL,
	`dosage` text NOT NULL,
	`duration` text NOT NULL,
	`instructions` text,
	FOREIGN KEY (`visit_id`) REFERENCES `visits`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `queue_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`patient_id` text NOT NULL,
	`added_at` integer NOT NULL,
	`status` text NOT NULL,
	`priority` integer DEFAULT false,
	`position` integer NOT NULL,
	FOREIGN KEY (`patient_id`) REFERENCES `patients`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`role` text NOT NULL,
	`email` text NOT NULL,
	`password_hash` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);--> statement-breakpoint
CREATE TABLE `visits` (
	`id` text PRIMARY KEY NOT NULL,
	`patient_id` text NOT NULL,
	`doctor_id` text NOT NULL,
	`visit_date` integer NOT NULL,
	`chief_complaint` text,
	`clinical_notes` text,
	`diagnosis` text,
	`payment_status` text NOT NULL,
	`total_amount` real NOT NULL,
	`amount_paid` real NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`patient_id`) REFERENCES `patients`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`doctor_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
















--> statement-breakpoint
CREATE TABLE patient_field_definitions (
  id TEXT PRIMARY KEY NOT NULL,
  doctor_id TEXT NOT NULL,
  patient_id TEXT, -- null = global, filled = patient-specific
  key TEXT,
  label TEXT NOT NULL,
  field_type TEXT NOT NULL,
  is_required INTEGER NOT NULL DEFAULT 0,
  options_json TEXT,
  placeholder TEXT,
  help_text TEXT,
  section TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  FOREIGN KEY (doctor_id) REFERENCES users(id) ON DELETE NO ACTION ON UPDATE NO ACTION,
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE NO ACTION ON UPDATE NO ACTION
);
--> statement-breakpoint
CREATE TABLE patient_field_values (
  id TEXT PRIMARY KEY NOT NULL,
  patient_id TEXT NOT NULL,
  field_definition_id TEXT NOT NULL,
  value_text TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE NO ACTION ON UPDATE NO ACTION,
  FOREIGN KEY (field_definition_id) REFERENCES patient_field_definitions(id) ON DELETE NO ACTION ON UPDATE NO ACTION
);
--> statement-breakpoint
CREATE UNIQUE INDEX patient_field_values_patient_field_unique
ON patient_field_values (patient_id, field_definition_id);



