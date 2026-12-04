import { DatabaseClient } from '../config/database';
import {
  ConsentGrantStatus,
  ConsentRequestStatus,
  RecordCategory,
} from '../constants/domain';
import { ConsentGrant, ConsentRequest } from '../types';

interface ConsentRequestRow {
  id: string;
  patientMuhid: string;
  doctorId: string | null;
  doctorName: string;
  specialty: string;
  hospital: string;
  tenantId: string;
  windowLabel: string;
  scopeLabel: string;
  allowedCategoriesJson: string;
  status: ConsentRequestStatus;
}

interface ConsentGrantRow {
  id: string;
  patientMuhid: string;
  recipientLabel: string;
  tenantId: string;
  scopeLabel: string;
  allowedCategoriesJson: string;
  expiryDisplay: string;
  expiresAtIso: string;
  status: ConsentGrantStatus;
  recordId: string | null;
}

function mapRequest(row: ConsentRequestRow): ConsentRequest {
  return {
    id: row.id,
    patientMuhid: row.patientMuhid,
    doctorId: row.doctorId ?? undefined,
    doctorName: row.doctorName,
    specialty: row.specialty,
    hospital: row.hospital,
    tenantId: row.tenantId,
    windowLabel: row.windowLabel,
    scopeLabel: row.scopeLabel,
    allowedCategories: JSON.parse(row.allowedCategoriesJson) as RecordCategory[],
    status: row.status,
  };
}

function mapGrant(row: ConsentGrantRow): ConsentGrant {
  return {
    id: row.id,
    patientMuhid: row.patientMuhid,
    recipientLabel: row.recipientLabel,
    tenantId: row.tenantId,
    scopeLabel: row.scopeLabel,
    allowedCategories: JSON.parse(row.allowedCategoriesJson) as RecordCategory[],
    expiryDisplay: row.expiryDisplay,
    expiresAtIso: row.expiresAtIso,
    status: row.status,
    recordId: row.recordId ?? undefined,
  };
}

export class ConsentRepository {
  constructor(private readonly client: DatabaseClient) {}

  expireStaleGrants(): void {
    this.client.db
      .prepare(
        `UPDATE consent_grants SET status = 'Expired'
         WHERE status = 'Active' AND expiresAtIso <= ?`
      )
      .run(new Date().toISOString());
  }

  listRequestsForPatient(patientMuhid: string): ConsentRequest[] {
    const rows = this.client.db
      .prepare(
        `SELECT * FROM consent_requests WHERE upper(patientMuhid) = upper(?) ORDER BY createdAt DESC`
      )
      .all(patientMuhid) as unknown as ConsentRequestRow[];
    return rows.map(mapRequest);
  }

  findRequestById(id: string): ConsentRequest | null {
    const row = this.client.db
      .prepare('SELECT * FROM consent_requests WHERE id = ?')
      .get(id) as ConsentRequestRow | undefined;
    return row ? mapRequest(row) : null;
  }

  findPendingRequestForTenant(patientMuhid: string, tenantId: string): ConsentRequest | null {
    const row = this.client.db
      .prepare(
        `SELECT * FROM consent_requests
         WHERE upper(patientMuhid) = upper(?) AND tenantId = ? AND status = 'Pending'
         LIMIT 1`
      )
      .get(patientMuhid, tenantId) as ConsentRequestRow | undefined;
    return row ? mapRequest(row) : null;
  }

  createRequest(req: ConsentRequest): ConsentRequest {
    const now = new Date().toISOString();
    this.client.db
      .prepare(
        `INSERT INTO consent_requests (id, patientMuhid, doctorId, doctorName, specialty, hospital, tenantId, windowLabel, scopeLabel, allowedCategoriesJson, status, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        req.id,
        req.patientMuhid,
        req.doctorId ?? null,
        req.doctorName,
        req.specialty,
        req.hospital,
        req.tenantId,
        req.windowLabel,
        req.scopeLabel,
        JSON.stringify(req.allowedCategories),
        req.status,
        now,
        now
      );
    return req;
  }

  updateRequestStatus(id: string, status: ConsentRequestStatus): ConsentRequest | null {
    this.client.db
      .prepare('UPDATE consent_requests SET status = ?, updatedAt = ? WHERE id = ?')
      .run(status, new Date().toISOString(), id);
    return this.findRequestById(id);
  }

  listGrantsForPatient(patientMuhid: string): ConsentGrant[] {
    this.expireStaleGrants();
    const rows = this.client.db
      .prepare(
        `SELECT * FROM consent_grants WHERE upper(patientMuhid) = upper(?) ORDER BY createdAt DESC`
      )
      .all(patientMuhid) as unknown as ConsentGrantRow[];
    return rows.map(mapGrant);
  }

  findGrantById(id: string): ConsentGrant | null {
    const row = this.client.db
      .prepare('SELECT * FROM consent_grants WHERE id = ?')
      .get(id) as ConsentGrantRow | undefined;
    return row ? mapGrant(row) : null;
  }

  findActiveGrantsForTenant(patientMuhid: string, tenantId: string): ConsentGrant[] {
    this.expireStaleGrants();
    const rows = this.client.db
      .prepare(
        `SELECT * FROM consent_grants
         WHERE upper(patientMuhid) = upper(?) AND tenantId = ? AND status = 'Active' AND expiresAtIso > ?
         ORDER BY createdAt DESC`
      )
      .all(patientMuhid, tenantId, new Date().toISOString()) as unknown as ConsentGrantRow[];
    return rows.map(mapGrant);
  }

  createGrant(grant: ConsentGrant & { expiresAtIso: string }): ConsentGrant {
    const now = new Date().toISOString();
    this.client.db
      .prepare(
        `INSERT INTO consent_grants (id, patientMuhid, recipientLabel, tenantId, scopeLabel, allowedCategoriesJson, expiryDisplay, expiresAtIso, status, recordId, createdAt, revokedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`
      )
      .run(
        grant.id,
        grant.patientMuhid,
        grant.recipientLabel,
        grant.tenantId,
        grant.scopeLabel,
        JSON.stringify(grant.allowedCategories),
        grant.expiryDisplay,
        grant.expiresAtIso,
        grant.status,
        grant.recordId ?? null,
        now
      );
    return grant;
  }

  revokeGrant(id: string): ConsentGrant | null {
    this.client.db
      .prepare(`UPDATE consent_grants SET status = 'Revoked', revokedAt = ? WHERE id = ?`)
      .run(new Date().toISOString(), id);
    return this.findGrantById(id);
  }

  revokeAllActiveForPatient(patientMuhid: string): number {
    const result = this.client.db
      .prepare(
        `UPDATE consent_grants SET status = 'Revoked', revokedAt = ?
         WHERE upper(patientMuhid) = upper(?) AND status = 'Active'`
      )
      .run(new Date().toISOString(), patientMuhid);
    return Number(result.changes);
  }
}
