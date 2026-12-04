import { Collection, Document } from 'mongodb';
import { DatabaseClient } from '../config/database';
import { EmergencySOS } from '../types';

interface SosRow extends Document {
  id: string;
  patientMuhid: string;
  patientName: string;
  bloodGroup: string;
  allergiesJson: string;
  activeConditions: string;
  emergencyContact: string;
  receivingHospital: string;
  tenantId: string;
  dispatchedAt: string;
  status: 'Active' | 'Acknowledged';
  acknowledgedBy: string | null;
  acknowledgedAt: string | null;
}

function mapSos(row: SosRow): EmergencySOS {
  return {
    id: row.id,
    patientMuhid: row.patientMuhid,
    patientName: row.patientName,
    bloodGroup: row.bloodGroup,
    allergies: JSON.parse(row.allergiesJson) as string[],
    activeConditions: row.activeConditions,
    emergencyContact: row.emergencyContact,
    receivingHospital: row.receivingHospital,
    tenantId: row.tenantId,
    dispatchedAt: row.dispatchedAt,
    status: row.status,
    acknowledgedBy: row.acknowledgedBy,
    acknowledgedAt: row.acknowledgedAt,
  };
}

export class SosRepository {
  private readonly events: Collection<SosRow>;

  constructor(private readonly client: DatabaseClient) {
    this.events = client.collection<SosRow>('emergency_sos');
  }

  async listByPatient(patientMuhid: string): Promise<EmergencySOS[]> {
    const rows = await this.events
      .find({ patientMuhid: patientMuhid.trim().toUpperCase() }, this.client.options())
      .sort({ dispatchedAt: -1 })
      .toArray();
    return rows.map(mapSos);
  }

  async listByTenant(tenantId: string): Promise<EmergencySOS[]> {
    const rows = await this.events
      .find({ tenantId }, this.client.options())
      .sort({ dispatchedAt: -1 })
      .toArray();
    return rows.map(mapSos);
  }

  async findById(id: string): Promise<EmergencySOS | null> {
    const row = await this.events.findOne({ id }, this.client.options());
    return row ? mapSos(row) : null;
  }

  async create(sos: EmergencySOS): Promise<EmergencySOS> {
    await this.events.insertOne(
      {
        ...sos,
        patientMuhid: sos.patientMuhid.toUpperCase(),
        allergiesJson: JSON.stringify(sos.allergies),
        acknowledgedBy: sos.acknowledgedBy ?? null,
        acknowledgedAt: sos.acknowledgedAt ?? null,
      },
      this.client.options()
    );
    return sos;
  }

  async acknowledge(id: string, actorName: string): Promise<EmergencySOS | null> {
    await this.events.updateOne(
      { id },
      {
        $set: {
          status: 'Acknowledged',
          acknowledgedBy: actorName,
          acknowledgedAt: new Date().toISOString(),
        },
      },
      this.client.options()
    );
    return this.findById(id);
  }
}
