import React, { useMemo, useState } from 'react';
import { PortalShell } from '../components/PortalShell';
import { useMediTrack } from '../context/MediTrackContext';

const CLINICIAN_OPTIONS = [
  { specialty: 'Cardiology', label: 'Dr. Meera Nair · Fortis Memorial' },
  { specialty: 'Pulmonology', label: "Dr. Arvind Kulkarni · St. John's" },
  { specialty: 'Internal Medicine', label: 'Dr. R. Subramanian · Manipal Hospital' },
  { specialty: 'Orthopedics', label: 'Dr. Vikram Sethi · Manipal Hospital' },
];

export function PatientAppointmentsPage() {
  const { state, activePatient, navigate, bookAppointment, cancelAppointment } = useMediTrack();

  const [specialty, setSpecialty] = useState('Cardiology');
  const [doctorOption, setDoctorOption] = useState(CLINICIAN_OPTIONS[0].label);
  const [date, setDate] = useState('2026-12-10');
  const [slot, setSlot] = useState('11:00');
  const [bookedFeedback, setBookedFeedback] = useState(false);
  const [appointmentError, setAppointmentError] = useState<string | null>(null);
  const [isBooking, setIsBooking] = useState(false);
  const [cancellingAppointmentId, setCancellingAppointmentId] = useState<string | null>(null);

  const patientAppointments = useMemo(
    () => state.appointments.filter((a) => a.patientMuhid === activePatient.muhid),
    [state.appointments, activePatient.muhid]
  );

  const handleBook = async () => {
    setAppointmentError(null);
    setBookedFeedback(false);
    setIsBooking(true);
    try {
      await bookAppointment({ specialty, doctorOption, date, slot });
      setBookedFeedback(true);
    } catch (error) {
      setAppointmentError(
        error instanceof Error ? error.message : 'Appointment could not be saved.'
      );
    } finally {
      setIsBooking(false);
    }
  };

  const handleCancel = async (appointmentId: string) => {
    setAppointmentError(null);
    setCancellingAppointmentId(appointmentId);
    try {
      await cancelAppointment(appointmentId);
    } catch (error) {
      setAppointmentError(
        error instanceof Error ? error.message : 'Appointment could not be cancelled.'
      );
    } finally {
      setCancellingAppointmentId(null);
    }
  };

  return (
    <PortalShell portal="patient">
      <main className="flex-1 min-w-0 flex flex-col">
        <header className="px-gutter-lg py-gutter-md bg-light-surface-container-lowest border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-md text-light-on-surface">
              Doctor Appointments
            </h1>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Search verified specialists across participating hospitals and manage consultations
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('patient-timeline', 'patient')}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:border-light-primary font-label text-label-md transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              arrow_back
            </span>
            <span>Back to Timeline</span>
          </button>
        </header>

        <div className="p-gutter-lg grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          {/* Left: Search & Book */}
          <section
            aria-label="Book Appointment"
            className="lg:col-span-5 p-gutter-md rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-gutter-md"
          >
            <h2 className="font-title text-title-lg text-light-on-surface">Book Consultation</h2>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">Specialty</span>
              <select
                value={specialty}
                onChange={(e) => {
                  const nextSpec = e.target.value;
                  setSpecialty(nextSpec);
                  const matched = CLINICIAN_OPTIONS.find((c) => c.specialty === nextSpec);
                  if (matched) setDoctorOption(matched.label);
                }}
                className="w-full px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-on-surface font-body text-body-md border border-light-outline-variant"
              >
                <option>Cardiology</option>
                <option>Pulmonology</option>
                <option>Internal Medicine</option>
                <option>Orthopedics</option>
              </select>
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Verified Clinician
              </span>
              <select
                value={doctorOption}
                onChange={(e) => setDoctorOption(e.target.value)}
                className="w-full px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-on-surface font-body text-body-md border border-light-outline-variant"
              >
                {CLINICIAN_OPTIONS.map((c) => (
                  <option key={c.label} value={c.label}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-2 gap-gutter-sm">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  Preferred Date
                </span>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-on-surface font-mono text-mono-md border border-light-outline-variant"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">Slot</span>
                <select
                  value={slot}
                  onChange={(e) => setSlot(e.target.value)}
                  className="w-full px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-on-surface font-mono text-mono-md border border-light-outline-variant"
                >
                  <option>09:30</option>
                  <option>11:00</option>
                  <option>14:15</option>
                  <option>16:45</option>
                </select>
              </label>
            </div>

            <button
              type="button"
              onClick={() => void handleBook()}
              disabled={isBooking}
              className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                event_available
              </span>
              <span>{isBooking ? 'Saving Appointment…' : 'Confirm Appointment'}</span>
            </button>

            {appointmentError && (
              <div
                className="p-gutter-sm rounded-sm bg-light-error-container text-light-on-error-container font-body text-body-sm"
                role="alert"
              >
                {appointmentError}
              </div>
            )}

            {bookedFeedback && (
              <div
                className="p-gutter-sm rounded-sm bg-success-container text-on-success-container font-body text-body-sm"
                role="status"
              >
                Appointment saved to your account. Consent prompt will appear before consultation.
              </div>
            )}
          </section>

          {/* Right: Upcoming & Past Consultations */}
          <section
            aria-label="Scheduled Appointments"
            className="lg:col-span-7 flex flex-col gap-gutter-sm"
          >
            <h2 className="font-title text-title-lg text-light-on-surface">
              Scheduled Consultations
            </h2>

            {patientAppointments.map((appt) => {
              const isConfirmed = appt.status === 'Confirmed';
              const isCancelled = appt.status === 'Cancelled';
              return (
                <article
                  key={appt.id}
                  className={`p-gutter-md rounded bg-light-surface-container-lowest border flex flex-wrap items-center justify-between gap-gutter-md ${
                    isConfirmed ? 'border-light-primary' : 'border-light-outline-variant'
                  }`}
                >
                  <div className="flex flex-col gap-gutter-xs">
                    <div className="flex flex-wrap items-center gap-gutter-sm">
                      <h3 className="font-title text-title-md text-light-on-surface">
                        {appt.doctorName} · {appt.specialty}
                      </h3>
                      <span
                        className={`px-gutter-sm py-0.5 rounded-sm font-label text-label-sm ${
                          isConfirmed
                            ? 'bg-success-container text-on-success-container'
                            : isCancelled
                              ? 'bg-light-error-container text-light-on-error-container'
                              : 'bg-light-surface-container text-light-on-surface-variant'
                        }`}
                      >
                        {appt.status}
                      </span>
                    </div>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      {appt.hospital} · {appt.dateDisplay}
                    </p>
                  </div>

                  <div className="flex items-center gap-gutter-xs">
                    {isConfirmed ? (
                      <>
                        <button
                          type="button"
                          onClick={() => navigate('patient-consent', 'patient')}
                          className="px-gutter-sm py-gutter-xs rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md"
                        >
                          Manage Consent
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleCancel(appt.id)}
                          disabled={cancellingAppointmentId === appt.id}
                          className="px-gutter-sm py-gutter-xs rounded-sm bg-light-surface-container-low border border-light-outline-variant text-light-on-surface hover:border-light-tertiary font-label text-label-md"
                        >
                          {cancellingAppointmentId === appt.id ? 'Cancelling…' : 'Cancel'}
                        </button>
                      </>
                    ) : appt.status === 'Completed' ? (
                      <button
                        type="button"
                        onClick={() => navigate('patient-prescriptions', 'patient')}
                        className="px-gutter-sm py-gutter-xs rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary font-label text-label-md text-light-on-surface"
                      >
                        View Rx
                      </button>
                    ) : (
                      <span className="font-mono text-mono-sm text-light-on-surface-variant">
                        Cancelled
                      </span>
                    )}
                  </div>
                </article>
              );
            })}
          </section>
        </div>
      </main>
    </PortalShell>
  );
}
