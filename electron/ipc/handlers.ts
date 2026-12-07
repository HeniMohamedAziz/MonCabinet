import { ipcMain, dialog, shell, app } from 'electron';
import { db } from '../lib/db';
import * as schema from '../lib/schema';
import { eq, and, isNull, or } from 'drizzle-orm';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export const handlers: Record<string, (event: any, ...args: any[]) => Promise<any>> = {
  // Patients
  'patients:getAll': async () => {
    return db.select().from(schema.patients).all();
  },
  'patients:getById': async (_, id: string) => {
    return db.select().from(schema.patients).where(eq(schema.patients.id, id)).get();
  },
  'patients:create': async (_, patientMap: any) => {
    const newPatient = {
      ...patientMap,
      id: crypto.randomUUID(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    db.insert(schema.patients).values(newPatient).run();
    return newPatient;
  },
  'patients:update': async (_, { id, ...fields }: any) => {
    db.update(schema.patients)
      .set({ ...fields, updatedAt: new Date() })
      .where(eq(schema.patients.id, id))
      .run();
    return db.select().from(schema.patients).where(eq(schema.patients.id, id)).get();
  },

  'patients:delete': async (_, id: string) => {
    // Delete related data first to avoid FK constraint errors

    // 1. Get all visits for patient
    const visits = db.select().from(schema.visits).where(eq(schema.visits.patientId, id)).all();
    for (const v of visits) {
      // Delete prescriptions for each visit
      db.delete(schema.prescriptions).where(eq(schema.prescriptions.visitId, v.id)).run();
    }
    // Delete payments
    db.delete(schema.payments).where(eq(schema.payments.patientId, id)).run();
    // Delete visits
    db.delete(schema.visits).where(eq(schema.visits.patientId, id)).run();

    // 2. Delete patient fields
    db.delete(schema.patientFieldValues).where(eq(schema.patientFieldValues.patientId, id)).run();
    db.delete(schema.patientFieldDefinitions).where(eq(schema.patientFieldDefinitions.patientId, id)).run();

    // 3. Delete from queue and appointments
    db.delete(schema.queueEntries).where(eq(schema.queueEntries.patientId, id)).run();
    db.delete(schema.appointments).where(eq(schema.appointments.patientId, id)).run();

    // 4. Remove attachment files from disk
    const attachments = db.select().from(schema.patientAttachments).where(eq(schema.patientAttachments.patientId, id)).all();
    for (const att of attachments) {
      try { if (fs.existsSync(att.filePath)) fs.unlinkSync(att.filePath); } catch { /* ignore */ }
    }
    db.delete(schema.patientAttachments).where(eq(schema.patientAttachments.patientId, id)).run();
    
    // 5. Finally delete the patient
    db.delete(schema.patients).where(eq(schema.patients.id, id)).run();
    return { ok: true };
  },

  'patients:setFlag': async (_, { id, flag }: { id: string; flag: string | null }) => {
    db.update(schema.patients)
      .set({ flag, updatedAt: new Date(), updatedBy: 'doctor' })
      .where(eq(schema.patients.id, id))
      .run();
    return db.select().from(schema.patients).where(eq(schema.patients.id, id)).get();
  },

  // Visits
  'visits:getByPatient': async (_, patientId: string) => {
    return db.select().from(schema.visits)
      .where(eq(schema.visits.patientId, patientId))
      .all();
  },
  'visits:create': async (_, visitData: any) => {
    try {
      const { prescriptions: rxList, ...visitMap } = visitData;
      const visitId = crypto.randomUUID();
      const newVisit = {
        ...visitMap,
        id: visitId,
        paymentStatus: visitMap.paymentStatus ?? 'unpaid',
        totalAmount: visitMap.totalAmount ?? 0,
        amountPaid: visitMap.amountPaid ?? 0,
        visitDate: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      db.insert(schema.visits).values(newVisit).run();
      if (rxList && Array.isArray(rxList)) {
        for (const rx of rxList) {
          db.insert(schema.prescriptions).values({ ...rx, id: crypto.randomUUID(), visitId }).run();
        }
      }
      return newVisit;
    } catch (err) {
      console.error('[IPC ERROR] visits:create failed:', err);
      throw err;
    }
  },
  'visits:update': async (_, { id, ...fields }: any) => {
    db.update(schema.visits)
      .set({ ...fields, updatedAt: new Date() })
      .where(eq(schema.visits.id, id))
      .run();
    return db.select().from(schema.visits).where(eq(schema.visits.id, id)).get();
  },

  // Prescriptions
  'prescriptions:getByVisit': async (_, visitId: string) => {
    return db.select().from(schema.prescriptions)
      .where(eq(schema.prescriptions.visitId, visitId))
      .all();
  },
  'prescriptions:create': async (_, rxMap: any) => {
    const newRx = { ...rxMap, id: crypto.randomUUID() };
    db.insert(schema.prescriptions).values(newRx).run();
    return newRx;
  },
  'prescriptions:delete': async (_, id: string) => {
    db.delete(schema.prescriptions).where(eq(schema.prescriptions.id, id)).run();
    return { ok: true };
  },

  // Payments
  'payments:getAll': async () => {
    return db.select().from(schema.payments).all();
  },
  'payments:getByVisit': async (_, visitId: string) => {
    return db.select().from(schema.payments).where(eq(schema.payments.visitId, visitId)).all();
  },
  'payments:create': async (_, payMap: any) => {
    const newPayment = { ...payMap, id: crypto.randomUUID(), recordedAt: new Date() };
    db.insert(schema.payments).values(newPayment).run();
    const visit = db.select().from(schema.visits).where(eq(schema.visits.id, payMap.visitId)).get();
    if (visit) {
      const allPayments = db.select().from(schema.payments).where(eq(schema.payments.visitId, payMap.visitId)).all();
      const totalPaid = allPayments.reduce((s, p) => s + p.amount, 0);
      const status = totalPaid >= visit.totalAmount ? 'paid' : totalPaid > 0 ? 'partial' : 'unpaid';
      db.update(schema.visits).set({ amountPaid: totalPaid, paymentStatus: status, updatedAt: new Date() }).where(eq(schema.visits.id, payMap.visitId)).run();
    }
    return newPayment;
  },
  'payments:settleBatch': async (_, { patientId, amount, method }: any) => {
    const unpaidVisits = db.select().from(schema.visits).where(eq(schema.visits.patientId, patientId)).all().filter(v => v.paymentStatus !== 'paid').sort((a, b) => a.visitDate.getTime() - b.visitDate.getTime());
    let remaining = amount;
    const processedPayments = [];
    for (const visit of unpaidVisits) {
      if (remaining <= 0) break;
      const debt = visit.totalAmount - visit.amountPaid;
      const paymentAmount = Math.min(remaining, debt);
      if (paymentAmount > 0) {
        const payment = { id: crypto.randomUUID(), visitId: visit.id, patientId, amount: paymentAmount, method, recordedAt: new Date() };
        db.insert(schema.payments).values(payment).run();
        const newPaid = visit.amountPaid + paymentAmount;
        const newStatus = newPaid >= visit.totalAmount ? 'paid' : 'partial';
        db.update(schema.visits).set({ amountPaid: newPaid, paymentStatus: newStatus, updatedAt: new Date() }).where(eq(schema.visits.id, visit.id)).run();
        processedPayments.push(payment);
        remaining -= paymentAmount;
      }
    }
    return { ok: true, processedPayments, change: remaining };
  },

  // Appointments
  'appointments:getAll': async () => {
    return db.select().from(schema.appointments).all();
  },
  'appointments:create': async (_, apptMap: any) => {
    const newAppt = { ...apptMap, id: crypto.randomUUID(), scheduledDate: new Date(apptMap.scheduledDate) };
    db.insert(schema.appointments).values(newAppt).run();
    return newAppt;
  },
  'appointments:delete': async (_, id: string) => {
    db.delete(schema.appointments).where(eq(schema.appointments.id, id)).run();
    return { ok: true };
  },

  // Chat
  'chat:getHistory': async () => {
    return db.select().from(schema.messages).orderBy(schema.messages.timestamp).all();
  },

  // Custom fields
  /**
   * Get all active field definitions visible for a patient.
   * Returns global (patientId IS NULL) and patient-specific (patientId = X) fields.
   * If patientId is omitted, returns only global definitions.
   */
  'fields:getDefinitions': async (_, patientId?: string) => {
    if (patientId) {
      return db.select().from(schema.patientFieldDefinitions)
        .where(
          and(
            eq(schema.patientFieldDefinitions.isActive, 1),
            or(
              isNull(schema.patientFieldDefinitions.patientId),
              eq(schema.patientFieldDefinitions.patientId, patientId)
            )
          )
        )
        .orderBy(schema.patientFieldDefinitions.sortOrder)
        .all();
    }
    // Global only (for manager panel)
    return db.select().from(schema.patientFieldDefinitions)
      .where(
        and(
          isNull(schema.patientFieldDefinitions.patientId),
          eq(schema.patientFieldDefinitions.isActive, 1)
        )
      )
      .orderBy(schema.patientFieldDefinitions.sortOrder)
      .all();
  },

  /** Create a new field definition. Pass patientId to make it patient-specific. */
  'fields:createDefinition': async (_, defMap: any) => {
    const now = new Date();
    const newDef = {
      id: crypto.randomUUID(),
      doctorId: 'doctor-1',
      patientId: defMap.patientId ?? null,
      key: defMap.key ?? null,
      label: defMap.label,
      fieldType: defMap.fieldType,
      isRequired: defMap.isRequired ? 1 : 0,
      optionsJson: defMap.optionsJson ?? null,
      placeholder: defMap.placeholder ?? null,
      helpText: defMap.helpText ?? null,
      section: defMap.section ?? null,
      sortOrder: defMap.sortOrder ?? 0,
      isActive: 1,
      createdAt: now,
      updatedAt: now,
    };
    db.insert(schema.patientFieldDefinitions).values(newDef).run();
    return newDef;
  },

  /** Soft-delete (set isActive = 0) a field definition. */
  'fields:deleteDefinition': async (_, id: string) => {
    db.update(schema.patientFieldDefinitions)
      .set({ isActive: 0, updatedAt: new Date() })
      .where(eq(schema.patientFieldDefinitions.id, id))
      .run();
    return { ok: true };
  },

  /** Get all field values for a patient. */
  'fields:getValues': async (_, patientId: string) => {
    return db.select().from(schema.patientFieldValues)
      .where(eq(schema.patientFieldValues.patientId, patientId))
      .all();
  },

  /** Upsert a single field value for a patient (uses INSERT OR REPLACE via raw SQL). */
  'fields:upsertValue': async (_, { patientId, fieldDefinitionId, valueText }: any) => {
    // Check if value already exists
    const existing = db.select().from(schema.patientFieldValues)
      .where(
        and(
          eq(schema.patientFieldValues.patientId, patientId),
          eq(schema.patientFieldValues.fieldDefinitionId, fieldDefinitionId)
        )
      ).get();

    const now = new Date();
    if (existing) {
      db.update(schema.patientFieldValues)
        .set({ valueText, updatedAt: now })
        .where(eq(schema.patientFieldValues.id, existing.id))
        .run();
      return { ...existing, valueText, updatedAt: now };
    } else {
      const newVal = {
        id: crypto.randomUUID(),
        patientId,
        fieldDefinitionId,
        valueText,
        createdAt: now,
        updatedAt: now,
      };
      db.insert(schema.patientFieldValues).values(newVal).run();
      return newVal;
    }
  },

  /** Bulk upsert field values (used when registering a new patient). */
  'fields:bulkUpsertValues': async (_, { patientId, values }: { patientId: string; values: { fieldDefinitionId: string; valueText: string }[] }) => {
    const now = new Date();
    for (const v of values) {
      const existing = db.select().from(schema.patientFieldValues)
        .where(
          and(
            eq(schema.patientFieldValues.patientId, patientId),
            eq(schema.patientFieldValues.fieldDefinitionId, v.fieldDefinitionId)
          )
        ).get();
      if (existing) {
        db.update(schema.patientFieldValues)
          .set({ valueText: v.valueText, updatedAt: now })
          .where(eq(schema.patientFieldValues.id, existing.id))
          .run();
      } else {
        db.insert(schema.patientFieldValues).values({
          id: crypto.randomUUID(),
          patientId,
          fieldDefinitionId: v.fieldDefinitionId,
          valueText: v.valueText,
          createdAt: now,
          updatedAt: now,
        }).run();
      }
    }
    return { ok: true };
  },

  // Attachments
  'attachments:getByPatient': async (_, patientId: string) => {
    return db.select().from(schema.patientAttachments)
      .where(eq(schema.patientAttachments.patientId, patientId))
      .all();
  },

  /**
   * Opens the native OS file picker (PDF/PNG/SVG), copies the selected file
   * into userData/attachments/<patientId>/, saves record to DB.
   */
  'attachments:add': async (event, { patientId, uploadedBy }: { patientId: string; uploadedBy: string }) => {
    const win = (event.sender as any).getOwnerBrowserWindow?.() ?? null;
    const result = await dialog.showOpenDialog(win, {
      title: 'Select Attachment',
      filters: [{ name: 'Documents & Images', extensions: ['pdf', 'png', 'svg'] }],
      properties: ['openFile'],
    });
    if (result.canceled || result.filePaths.length === 0) return null;

    const srcPath = result.filePaths[0];
    const ext = path.extname(srcPath).slice(1).toLowerCase() as 'pdf' | 'png' | 'svg';
    const fileName = path.basename(srcPath);
    const destDir = path.join(app.getPath('userData'), 'attachments', patientId);
    if (!fs.existsSync(destDir)) fs.mkdirSync(destDir, { recursive: true });

    // Avoid name collision
    const uniqueName = `${Date.now()}_${fileName}`;
    const destPath = path.join(destDir, uniqueName);
    fs.copyFileSync(srcPath, destPath);

    const record = {
      id: crypto.randomUUID(),
      patientId,
      fileName,
      filePath: destPath,
      fileType: ext,
      uploadedBy,
      uploadedAt: new Date(),
    };
    db.insert(schema.patientAttachments).values(record).run();
    return record;
  },

  'attachments:delete': async (_, id: string) => {
    const att = db.select().from(schema.patientAttachments).where(eq(schema.patientAttachments.id, id)).get();
    if (att) {
      try { if (fs.existsSync(att.filePath)) fs.unlinkSync(att.filePath); } catch { /* ignore */ }
      db.delete(schema.patientAttachments).where(eq(schema.patientAttachments.id, id)).run();
    }
    return { ok: true };
  },

  'attachments:open': async (_, filePath: string) => {
    await shell.openPath(filePath);
    return { ok: true };
  },
};

export function setupIpcHandlers() {
  for (const [channel, handler] of Object.entries(handlers)) {
    ipcMain.handle(channel, handler);
  }
}


