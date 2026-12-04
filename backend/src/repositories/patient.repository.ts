import { DatabaseClient } from '../config/database';
import { PatientProfile } from '../types';

interface PatientRow {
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
  abhaLinked: number;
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
  constructor(private readonly client: DatabaseClient) {}

  findByMuhid(muhid: string): PatientProfile | null {
    const row = this.client.db
      .prepare('SELECT * FROM patients WHERE upper(muhid) = upper(?)')
      .get(muhid.trim()) as PatientRow | undefined;
    return row ? mapPatient(row) : null;
  }

  findDuplicate(email: string, name: string, dob: string): PatientProfile | null {
    const row = this.client.db
      .prepare(
        `SELECT * FROM patients
         WHERE lower(email) = lower(?) OR (lower(name) = lower(?) AND dob = ?)
         LIMIT 1`
      )
      .get(email.trim(), name.trim(), dob) as PatientRow | undefined;
    return row ? mapPatient(row) : null;
  }

  muhidExists(muhid: string): boolean {
    const row = this.client.db
      .prepare('SELECT 1 AS found FROM patients WHERE upper(muhid) = upper(?)')
      .get(muhid) as { found: number } | undefined;
    return Boolean(row);
  }

  create(profile: PatientProfile): PatientProfile {
    const now = new Date().toISOString();
    this.client.db
      .prepare(
        `INSERT INTO patients (id, muhid, name, initials, ageGender, dob, bloodGroup, allergiesJson, chronicConditions, emergencyContact, email, abhaLinked, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        profile.id,
        profile.muhid,
        profile.name,
        profile.initials,
        profile.ageGender,
        profile.dob,
        profile.bloodGroup,
        JSON.stringify(profile.allergies),
        profile.chronicConditions,
        profile.emergencyContact,
        profile.email,
        profile.abhaLinked ? 1 : 0,
        now,
        now
      );
    return profile;
  }
}
