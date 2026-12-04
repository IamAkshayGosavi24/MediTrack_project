import { Collection, Document } from 'mongodb';
import { DatabaseClient } from '../config/database';
import { PatientProfile } from '../types';

interface PatientRow extends Document {
  id: string;
  muhid: string;
  name: string;
  initials: string;
  ageGender: string;
  dob: string;
  bloodGroup: string;
  allergiesJson: string;
  chronicConditions: string;
  emergencyContact: string;
  email: string;
  abhaLinked: boolean | number;
}

function mapPatient(row: PatientRow): PatientProfile {
  return {
    id: row.id,
    muhid: row.muhid,
    name: row.name,
    initials: row.initials,
    ageGender: row.ageGender,
    dob: row.dob,
    bloodGroup: row.bloodGroup,
    allergies: JSON.parse(row.allergiesJson) as string[],
    chronicConditions: row.chronicConditions,
    emergencyContact: row.emergencyContact,
    email: row.email,
    abhaLinked: Boolean(row.abhaLinked),
  };
}

export class PatientRepository {
  private readonly patients: Collection<PatientRow>;

  constructor(private readonly client: DatabaseClient) {
    this.patients = client.collection<PatientRow>('patients');
  }

  async findByMuhid(muhid: string): Promise<PatientProfile | null> {
    const row = await this.patients.findOne(
      { muhid: muhid.trim().toUpperCase() },
      this.client.options()
    );
    return row ? mapPatient(row) : null;
  }

  async findDuplicate(
    email: string,
    name: string,
    dob: string
  ): Promise<PatientProfile | null> {
    const row = await this.patients.findOne(
      {
        $or: [
          { email: email.trim().toLowerCase() },
          { name: name.trim(), dob },
        ],
      },
      {
        ...this.client.options(),
        collation: { locale: 'en', strength: 2 },
      }
    );
    return row ? mapPatient(row) : null;
  }

  async muhidExists(muhid: string): Promise<boolean> {
    const row = await this.patients.findOne(
      { muhid: muhid.trim().toUpperCase() },
      { ...this.client.options(), projection: { _id: 1 } }
    );
    return Boolean(row);
  }

  async create(profile: PatientProfile): Promise<PatientProfile> {
    const now = new Date().toISOString();
    const { allergies, ...patientFields } = profile;
    const patient: PatientRow & { createdAt: string; updatedAt: string } = {
      ...patientFields,
      muhid: profile.muhid.toUpperCase(),
      allergiesJson: JSON.stringify(allergies),
      abhaLinked: profile.abhaLinked,
      createdAt: now,
      updatedAt: now,
    };
    await this.patients.insertOne(patient, this.client.options());
    return profile;
  }
}
