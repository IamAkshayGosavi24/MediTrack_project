import { DatabaseClient } from '../config/database';
import { DoctorStatus, HospitalStatus } from '../constants/domain';
import { DoctorRosterItem, HospitalTenant } from '../types';

export class TenantRepository {
  constructor(private readonly client: DatabaseClient) {}

  listHospitals(): HospitalTenant[] {
    return this.client.db
      .prepare(
        `SELECT id, tenantId, name, city, accreditation, status, verifiedRecordsCount
         FROM hospitals ORDER BY id ASC`
      )
      .all() as unknown as HospitalTenant[];
  }

  findHospitalById(id: string): HospitalTenant | null {
    const row = this.client.db
      .prepare(
        `SELECT id, tenantId, name, city, accreditation, status, verifiedRecordsCount
         FROM hospitals WHERE id = ?`
      )
      .get(id) as HospitalTenant | undefined;
    return row ?? null;
  }

  findHospitalByTenantId(tenantId: string): HospitalTenant | null {
    const row = this.client.db
      .prepare(
        `SELECT id, tenantId, name, city, accreditation, status, verifiedRecordsCount
         FROM hospitals WHERE tenantId = ?`
      )
      .get(tenantId) as HospitalTenant | undefined;
    return row ?? null;
  }

  findActiveHospitalByNameOrTenant(nameOrTenant: string): HospitalTenant | null {
    const needle = nameOrTenant.trim();
    const row = this.client.db
      .prepare(
        `SELECT id, tenantId, name, city, accreditation, status, verifiedRecordsCount
         FROM hospitals
         WHERE status = 'Active' AND (tenantId = ? OR lower(?) LIKE '%' || lower(substr(name, 1, 8)) || '%')
         LIMIT 1`
      )
      .get(needle, needle) as HospitalTenant | undefined;
    return row ?? null;
  }

  updateHospitalStatus(id: string, status: HospitalStatus): HospitalTenant | null {
    this.client.db
      .prepare('UPDATE hospitals SET status = ?, updatedAt = ? WHERE id = ?')
      .run(status, new Date().toISOString(), id);
    return this.findHospitalById(id);
  }

  incrementVerifiedRecordsCount(tenantId: string, delta: number): void {
    this.client.db
      .prepare(
        'UPDATE hospitals SET verifiedRecordsCount = verifiedRecordsCount + ?, updatedAt = ? WHERE tenantId = ?'
      )
      .run(delta, new Date().toISOString(), tenantId);
  }

  listDoctorsByTenant(tenantId: string): DoctorRosterItem[] {
    return this.client.db
      .prepare(
        `SELECT id, name, registrationNumber, department, hospitalName, tenantId, status, invitationExpiresAt
         FROM doctors WHERE tenantId = ? ORDER BY createdAt DESC`
      )
      .all(tenantId) as unknown as DoctorRosterItem[];
  }

  listAllDoctors(): DoctorRosterItem[] {
    return this.client.db
      .prepare(
        `SELECT id, name, registrationNumber, department, hospitalName, tenantId, status, invitationExpiresAt
         FROM doctors ORDER BY createdAt DESC`
      )
      .all() as unknown as DoctorRosterItem[];
  }

  listActiveDoctorsForDirectory(specialty?: string, query?: string): DoctorRosterItem[] {
    const rows = this.client.db
      .prepare(
        `SELECT d.id, d.name, d.registrationNumber, d.department, d.hospitalName, d.tenantId, d.status
         FROM doctors d
         JOIN hospitals h ON h.tenantId = d.tenantId
         WHERE d.status = 'Active' AND h.status = 'Active'
         ORDER BY d.name ASC`
      )
      .all() as unknown as DoctorRosterItem[];

    return rows.filter((d) => {
      if (specialty && d.department.toLowerCase() !== specialty.trim().toLowerCase()) {
        return false;
      }
      if (query) {
        const q = query.trim().toLowerCase();
        return (
          d.name.toLowerCase().includes(q) ||
          d.hospitalName.toLowerCase().includes(q) ||
          d.department.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }

  findDoctorById(id: string): DoctorRosterItem | null {
    const row = this.client.db
      .prepare(
        `SELECT id, name, registrationNumber, department, hospitalName, tenantId, status, invitationExpiresAt
         FROM doctors WHERE id = ?`
      )
      .get(id) as DoctorRosterItem | undefined;
    return row ?? null;
  }

  findDoctorByRegistration(registrationNumber: string): DoctorRosterItem | null {
    const row = this.client.db
      .prepare(
        `SELECT id, name, registrationNumber, department, hospitalName, tenantId, status, invitationExpiresAt
         FROM doctors WHERE upper(registrationNumber) = upper(?)`
      )
      .get(registrationNumber.trim()) as DoctorRosterItem | undefined;
    return row ?? null;
  }

  createInvitedDoctor(input: {
    id: string;
    name: string;
    registrationNumber: string;
    department: string;
    hospitalName: string;
    tenantId: string;
    invitationExpiresAt: string;
  }): DoctorRosterItem {
    const now = new Date().toISOString();
    this.client.db
      .prepare(
        `INSERT INTO doctors (id, name, registrationNumber, department, hospitalName, tenantId, status, invitationExpiresAt, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, 'Pending', ?, ?, ?)`
      )
      .run(
        input.id,
        input.name,
        input.registrationNumber.toUpperCase(),
        input.department,
        input.hospitalName,
        input.tenantId,
        input.invitationExpiresAt,
        now,
        now
      );
    return this.findDoctorById(input.id)!;
  }

  updateDoctorStatus(id: string, status: DoctorStatus): DoctorRosterItem | null {
    this.client.db
      .prepare('UPDATE doctors SET status = ?, updatedAt = ? WHERE id = ?')
      .run(status, new Date().toISOString(), id);
    return this.findDoctorById(id);
  }
}
