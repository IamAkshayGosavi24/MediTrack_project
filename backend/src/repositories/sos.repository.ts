import { DatabaseClient } from '../config/database';
import { EmergencySOS } from '../types';

interface SosRow {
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
  constructor(private readonly client: DatabaseClient) {}

  listByPatient(patientMuhid: string): EmergencySOS[] {
    const rows = this.client.db
      .prepare(
        `SELECT * FROM emergency_sos WHERE upper(patientMuhid) = upper(?) ORDER BY dispatchedAt DESC`
      )
      .all(patientMuhid) as unknown as SosRow[];
    return rows.map(mapSos);
  }

  listByTenant(tenantId: string): EmergencySOS[] {
    const rows = this.client.db
      .prepare(
        `SELECT * FROM emergency_sos WHERE tenantId = ? ORDER BY dispatchedAt DESC`
      )
      .all(tenantId) as unknown as SosRow[];
    return rows.map(mapSos);
  }

  findById(id: string): EmergencySOS | null {
    const row = this.client.db
      .prepare('SELECT * FROM emergency_sos WHERE id = ?')
      .get(id) as SosRow | undefined;
    return row ? mapSos(row) : null;
  }

  create(sos: EmergencySOS): EmergencySOS {
    this.client.db
      .prepare(
        `INSERT INTO emergency_sos (id, patientMuhid, patientName, bloodGroup, allergiesJson, activeConditions, emergencyContact, receivingHospital, tenantId, dispatchedAt, status, acknowledgedBy, acknowledgedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL)`
      )
      .run(
        sos.id,
        sos.patientMuhid,
        sos.patientName,
        sos.bloodGroup,
        JSON.stringify(sos.allergies),
        sos.activeConditions,
        sos.emergencyContact,
        sos.receivingHospital,
        sos.tenantId,
        sos.dispatchedAt,
        sos.status
      );
    return sos;
  }

  acknowledge(id: string, actorName: string): EmergencySOS | null {
    this.client.db
      .prepare(
        `UPDATE emergency_sos SET status = 'Acknowledged', acknowledgedBy = ?, acknowledgedAt = ? WHERE id = ?`
      )
      .run(actorName, new Date().toISOString(), id);
    return this.findById(id);
  }
}
