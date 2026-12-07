import { sqliteTable, text, integer, real } from 'drizzle-orm/sqlite-core';

export const users = sqliteTable('users', {
  id: text('id').primaryKey(), // UUID string
  role: text('role').notNull(), // 'doctor' | 'secretary'
  email: text('email').unique().notNull(),
  passwordHash: text('password_hash').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
});

export const patients = sqliteTable('patients', {
  id: text('id').primaryKey(),
  nationalId: text('national_id').unique(),
  firstName: text('first_name').notNull(),
  lastName: text('last_name').notNull(),
  dob: integer('dob', { mode: 'timestamp' }),
  gender: text('gender'),
  bloodType: text('blood_type'),
  phone: text('phone'),
  address: text('address'),
  allergies: text('allergies'),
  chronicConditions: text('chronic_conditions'),
  /** 'doctor' | 'secretary' - who last modified the record */
  updatedBy: text('updated_by'),
  /** Short 2-4 word flag set by doctor, e.g. 'Needs follow up' */
  flag: text('flag'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
});

export const visits = sqliteTable('visits', {
  id: text('id').primaryKey(),
  patientId: text('patient_id').references(() => patients.id).notNull(),
  doctorId: text('doctor_id').references(() => users.id).notNull(),
  visitDate: integer('visit_date', { mode: 'timestamp' }).notNull(),
  chiefComplaint: text('chief_complaint'),
  clinicalNotes: text('clinical_notes'),
  diagnosis: text('diagnosis'),
  paymentStatus: text('payment_status').notNull(), // 'unpaid' | 'partial' | 'paid'
  totalAmount: real('total_amount').notNull(),
  amountPaid: real('amount_paid').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
});

export const prescriptions = sqliteTable('prescriptions', {
  id: text('id').primaryKey(),
  visitId: text('visit_id').references(() => visits.id).notNull(),
  medicationName: text('medication_name').notNull(),
  dosage: text('dosage').notNull(),
  duration: text('duration').notNull(),
  instructions: text('instructions'),
});

export const queueEntries = sqliteTable('queue_entries', {
  id: text('id').primaryKey(),
  patientId: text('patient_id').references(() => patients.id).notNull(),
  addedAt: integer('added_at', { mode: 'timestamp' }).notNull(),
  status: text('status').notNull(), // 'waiting' | 'in_consultation' | 'done'
  priority: integer('priority', { mode: 'boolean' }).default(false),
  position: integer('position').notNull(),
});

export const appointments = sqliteTable('appointments', {
  id: text('id').primaryKey(),
  patientId: text('patient_id').references(() => patients.id).notNull(),
  scheduledDate: integer('scheduled_date', { mode: 'timestamp' }).notNull(),
  reason: text('reason'),
  doctorNotes: text('doctor_notes'),
});

export const payments = sqliteTable('payments', {
  id: text('id').primaryKey(),
  visitId: text('visit_id').references(() => visits.id).notNull(),
  patientId: text('patient_id').references(() => patients.id).notNull(),
  amount: real('amount').notNull(),
  method: text('method').notNull(), // 'cash' | 'card' | 'insurance'
  recordedAt: integer('recorded_at', { mode: 'timestamp' }).notNull(),
});

export const messages = sqliteTable('messages', {
  id: text('id').primaryKey(),
  senderRole: text('sender_role').notNull(), // 'doctor' | 'secretary'
  content: text('content').notNull(),
  timestamp: integer('timestamp', { mode: 'timestamp' }).notNull(),
});

// Custom patient fields

export const patientFieldDefinitions = sqliteTable('patient_field_definitions', {
  id: text('id').primaryKey(),
  doctorId: text('doctor_id').references(() => users.id).notNull(),
  /** null = global (all patients),  filled = only one patient */
  patientId: text('patient_id').references(() => patients.id),
  key: text('key'),
  label: text('label').notNull(),
  /** 'text' | 'number' | 'textarea' | 'select' | 'date' | 'boolean' */
  fieldType: text('field_type').notNull(),
  isRequired: integer('is_required').notNull().default(0),
  /** JSON array of strings for 'select' type */
  optionsJson: text('options_json'),
  placeholder: text('placeholder'),
  helpText: text('help_text'),
  section: text('section'),
  sortOrder: integer('sort_order').notNull().default(0),
  isActive: integer('is_active').notNull().default(1),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
});

export const patientFieldValues = sqliteTable('patient_field_values', {
  id: text('id').primaryKey(),
  patientId: text('patient_id').references(() => patients.id).notNull(),
  fieldDefinitionId: text('field_definition_id').references(() => patientFieldDefinitions.id).notNull(),
  valueText: text('value_text'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
});

export const patientAttachments = sqliteTable('patient_attachments', {
  id: text('id').primaryKey(),
  patientId: text('patient_id').references(() => patients.id).notNull(),
  fileName: text('file_name').notNull(),
  /** Absolute path on disk inside app userData */
  filePath: text('file_path').notNull(),
  /** 'pdf' | 'png' | 'svg' */
  fileType: text('file_type').notNull(),
  /** 'doctor' | 'secretary' */
  uploadedBy: text('uploaded_by').notNull(),
  uploadedAt: integer('uploaded_at', { mode: 'timestamp' }).notNull(),
});

