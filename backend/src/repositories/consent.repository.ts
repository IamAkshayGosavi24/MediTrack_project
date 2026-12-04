import { Collection, Document } from 'mongodb';
import { DatabaseClient } from '../config/database';
import {
  ConsentGrantStatus,
  ConsentRequestStatus,
  RecordCategory,
} from '../constants/domain';
import { ConsentGrant, ConsentRequest } from '../types';

interface ConsentRequestRow extends Document {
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
  createdAt: string;
  updatedAt: string;
}

interface ConsentGrantRow extends Document {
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
  createdAt: string;
  revokedAt: string | null;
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
  private readonly requests: Collection<ConsentRequestRow>;
  private readonly grants: Collection<ConsentGrantRow>;

  constructor(private readonly client: DatabaseClient) {
    this.requests = client.collection<ConsentRequestRow>('consent_requests');
    this.grants = client.collection<ConsentGrantRow>('consent_grants');
  }

  async expireStaleGrants(): Promise<void> {
    await this.grants.updateMany(
      { status: 'Active', expiresAtIso: { $lte: new Date().toISOString() } },
      { $set: { status: 'Expired' } },
      this.client.options()
    );
  }

  async listRequestsForPatient(patientMuhid: string): Promise<ConsentRequest[]> {
    const rows = await this.requests
      .find(
        { patientMuhid: patientMuhid.trim().toUpperCase() },
        this.client.options()
      )
      .sort({ createdAt: -1 })
      .toArray();
    return rows.map(mapRequest);
  }

  async findRequestById(id: string): Promise<ConsentRequest | null> {
    const row = await this.requests.findOne({ id }, this.client.options());
    return row ? mapRequest(row) : null;
  }

  async findPendingRequestForTenant(
    patientMuhid: string,
    tenantId: string
  ): Promise<ConsentRequest | null> {
    const row = await this.requests.findOne(
      {
        patientMuhid: patientMuhid.trim().toUpperCase(),
        tenantId,
        status: 'Pending',
      },
      this.client.options()
    );
    return row ? mapRequest(row) : null;
  }

  async createRequest(req: ConsentRequest): Promise<ConsentRequest> {
    const now = new Date().toISOString();
    await this.requests.insertOne(
      {
        ...req,
        patientMuhid: req.patientMuhid.toUpperCase(),
        doctorId: req.doctorId ?? null,
        allowedCategoriesJson: JSON.stringify(req.allowedCategories),
        createdAt: now,
        updatedAt: now,
      },
      this.client.options()
    );
    return req;
  }

  async updateRequestStatus(
    id: string,
    status: ConsentRequestStatus
  ): Promise<ConsentRequest | null> {
    await this.requests.updateOne(
      { id },
      { $set: { status, updatedAt: new Date().toISOString() } },
      this.client.options()
    );
    return this.findRequestById(id);
  }

  async listGrantsForPatient(patientMuhid: string): Promise<ConsentGrant[]> {
    await this.expireStaleGrants();
    const rows = await this.grants
      .find(
        { patientMuhid: patientMuhid.trim().toUpperCase() },
        this.client.options()
      )
      .sort({ createdAt: -1 })
      .toArray();
    return rows.map(mapGrant);
  }

  async findGrantById(id: string): Promise<ConsentGrant | null> {
    const row = await this.grants.findOne({ id }, this.client.options());
    return row ? mapGrant(row) : null;
  }

  async findActiveGrantsForTenant(
    patientMuhid: string,
    tenantId: string
  ): Promise<ConsentGrant[]> {
    await this.expireStaleGrants();
    const rows = await this.grants
      .find(
        {
          patientMuhid: patientMuhid.trim().toUpperCase(),
          tenantId,
          status: 'Active',
          expiresAtIso: { $gt: new Date().toISOString() },
        },
        this.client.options()
      )
      .sort({ createdAt: -1 })
      .toArray();
    return rows.map(mapGrant);
  }

  async createGrant(grant: ConsentGrant & { expiresAtIso: string }): Promise<ConsentGrant> {
    await this.grants.insertOne(
      {
        ...grant,
        patientMuhid: grant.patientMuhid.toUpperCase(),
        allowedCategoriesJson: JSON.stringify(grant.allowedCategories),
        recordId: grant.recordId ?? null,
        createdAt: new Date().toISOString(),
        revokedAt: null,
      },
      this.client.options()
    );
    return grant;
  }

  async revokeGrant(id: string): Promise<ConsentGrant | null> {
    await this.grants.updateOne(
      { id },
      { $set: { status: 'Revoked', revokedAt: new Date().toISOString() } },
      this.client.options()
    );
    return this.findGrantById(id);
  }

  async revokeAllActiveForPatient(patientMuhid: string): Promise<number> {
    const result = await this.grants.updateMany(
      {
        patientMuhid: patientMuhid.trim().toUpperCase(),
        status: 'Active',
      },
      { $set: { status: 'Revoked', revokedAt: new Date().toISOString() } },
      this.client.options()
    );
    return result.modifiedCount;
  }
}
