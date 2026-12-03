import React from 'react';
import { MediTrackProvider, useMediTrack } from './context/MediTrackContext';
import { AdminAuditPage } from './pages/AdminAuditPage';
import { AuthPortalPage } from './pages/AuthPortalPage';
import { DoctorLookupPage } from './pages/DoctorLookupPage';
import { DoctorPrescriptionsPage } from './pages/DoctorPrescriptionsPage';
import { HospitalOperationsPage } from './pages/HospitalOperationsPage';
import { PatientAppointmentsPage } from './pages/PatientAppointmentsPage';
import { PatientConsentPage } from './pages/PatientConsentPage';
import { PatientPrescriptionsPage } from './pages/PatientPrescriptionsPage';
import { PatientReportsPage } from './pages/PatientReportsPage';
import { PatientSosPage } from './pages/PatientSosPage';
import { PatientTimelinePage } from './pages/PatientTimelinePage';

function MediTrackRouter() {
  const { state } = useMediTrack();

  switch (state.activeRoute) {
    case 'auth':
      return <AuthPortalPage />;
    case 'patient-timeline':
      return <PatientTimelinePage />;
    case 'patient-reports':
      return <PatientReportsPage />;
    case 'patient-prescriptions':
      return <PatientPrescriptionsPage />;
    case 'patient-consent':
      return <PatientConsentPage />;
    case 'patient-appointments':
      return <PatientAppointmentsPage />;
    case 'patient-sos':
      return <PatientSosPage />;
    case 'doctor-lookup':
      return <DoctorLookupPage />;
    case 'doctor-prescriptions':
      return <DoctorPrescriptionsPage />;
    case 'hospital-operations':
      return <HospitalOperationsPage />;
    case 'admin-audit':
      return <AdminAuditPage />;
    default:
      return <AuthPortalPage />;
  }
}

export default function App() {
  return (
    <MediTrackProvider>
      <MediTrackRouter />
    </MediTrackProvider>
  );
}
