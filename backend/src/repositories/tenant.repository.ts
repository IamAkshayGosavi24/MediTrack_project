import { Collection, Document } from 'mongodb';
import { DatabaseClient } from '../config/database';
import { DoctorStatus, HospitalStatus } from '../constants/domain';
import { DoctorRosterItem, HospitalTenant } from '../types';

interface HospitalRow extends Document, HospitalTenant {
  createdAt: string;
  updatedAt: string;
}

interface DoctorRow extends Document, DoctorRosterItem {
  createdAt: string;
  updatedAt: string;
}

export class TenantRepository {
  private readonly hospitals: Collection<HospitalRow>;
  private readonly doctors: Collection<DoctorRow>;

  constructor(private readonly client: DatabaseClient) {
    this.hospitals = client.collection<HospitalRow>('hospitals');
    this.doctors = client.collection<DoctorRow>('doctors');
  }

  async listHospitals(): Promise<HospitalTenant[]> {
    return this.hospitals
      .find({}, this.client.options())
      .sort({ id: 1 })
      .project<HospitalTenant>({ _id: 0 })
      .toArray();
  }

  async findHospitalById(id: string): Promise<HospitalTenant | null> {
    return this.hospitals.findOne(
      { id },
      { ...this.client.options(), projection: { _id: 0 } }
    );
  }

  async findHospitalByTenantId(tenantId: string): Promise<HospitalTenant | null> {
    return this.hospitals.findOne(
      { tenantId },
      { ...this.client.options(), projection: { _id: 0 } }
    );
  }

  async findActiveHospitalByNameOrTenant(nameOrTenant: string): Promise<HospitalTenant | null> {
    const needle = nameOrTenant.trim();
    const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return this.hospitals.findOne(
      {
        status: 'Active',
        $or: [{ tenantId: needle }, { name: { $regex: escaped, $options: 'i' } }],
      },
      { ...this.client.options(), projection: { _id: 0 } }
    );
  }

  async updateHospitalStatus(
    id: string,
    status: HospitalStatus
  ): Promise<HospitalTenant | null> {
    await this.hospitals.updateOne(
      { id },
      { $set: { status, updatedAt: new Date().toISOString() } },
      this.client.options()
    );
    return this.findHospitalById(id);
  }

  async incrementVerifiedRecordsCount(tenantId: string, delta: number): Promise<void> {
    await this.hospitals.updateOne(
      { tenantId },
      { $inc: { verifiedRecordsCount: delta }, $set: { updatedAt: new Date().toISOString() } },
      this.client.options()
    );
  }

  async listDoctorsByTenant(tenantId: string): Promise<DoctorRosterItem[]> {
    return this.doctors
      .find({ tenantId }, this.client.options())
      .sort({ createdAt: -1 })
      .project<DoctorRosterItem>({ _id: 0 })
      .toArray();
  }

  async listAllDoctors(): Promise<DoctorRosterItem[]> {
    return this.doctors
      .find({}, this.client.options())
      .sort({ createdAt: -1 })
      .project<DoctorRosterItem>({ _id: 0 })
      .toArray();
  }

  async listActiveDoctorsForDirectory(
    specialty?: string,
    query?: string
  ): Promise<DoctorRosterItem[]> {
    const hospitals = await this.hospitals
      .find({ status: 'Active' }, { ...this.client.options(), projection: { tenantId: 1 } })
      .toArray();
    const tenantIds = hospitals.map((hospital) => hospital.tenantId);
    const rows = await this.doctors
      .find(
        { status: 'Active', tenantId: { $in: tenantIds } },
        this.client.options()
      )
      .sort({ name: 1 })
      .project<DoctorRosterItem>({ _id: 0 })
      .toArray();

    return rows.filter((doctor) => {
      if (specialty && doctor.department.toLowerCase() !== specialty.trim().toLowerCase()) {
        return false;
      }
      if (query) {
        const q = query.trim().toLowerCase();
        return (
          doctor.name.toLowerCase().includes(q) ||
          doctor.hospitalName.toLowerCase().includes(q) ||
          doctor.department.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }

  async findDoctorById(id: string): Promise<DoctorRosterItem | null> {
    return this.doctors.findOne(
      { id },
      { ...this.client.options(), projection: { _id: 0 } }
    );
  }

  async findDoctorByRegistration(
    registrationNumber: string
  ): Promise<DoctorRosterItem | null> {
    return this.doctors.findOne(
      { registrationNumber: registrationNumber.trim().toUpperCase() },
      { ...this.client.options(), projection: { _id: 0 } }
    );
  }

  async createInvitedDoctor(input: {
    id: string;
    name: string;
    registrationNumber: string;
    department: string;
    hospitalName: string;
    tenantId: string;
    invitationExpiresAt: string;
  }): Promise<DoctorRosterItem> {
    const now = new Date().toISOString();
    const doctor: DoctorRow = {
      ...input,
      registrationNumber: input.registrationNumber.toUpperCase(),
      status: 'Pending',
      createdAt: now,
      updatedAt: now,
    };
    await this.doctors.insertOne(doctor, this.client.options());
    const { _id: _ignored, ...item } = doctor;
    return item;
  }

  async updateDoctorStatus(id: string, status: DoctorStatus): Promise<DoctorRosterItem | null> {
    await this.doctors.updateOne(
      { id },
      { $set: { status, updatedAt: new Date().toISOString() } },
      this.client.options()
    );
    return this.findDoctorById(id);
  }
}
