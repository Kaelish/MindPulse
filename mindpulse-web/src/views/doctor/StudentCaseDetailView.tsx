import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { StudentCase } from './StudentCasesView';
import { DoctorEmpty, DoctorError, DoctorLoading, DoctorNotifications } from '../../components/doctor/DoctorChrome';
import { ConsultationSummaryView } from '../../components/ConsultationSummaryView';
import './StudentCaseDetailView.css';
import {
  fetchStudentConsultationNotes,
  fetchStudentConsultations,
  fetchStudentSessions,
  StudentAppointmentRecord,
  StudentConsultationNoteRecord,
  StudentSessionRecord,
} from '../../services/studentCases';
import { ConsultationSummaryForm } from '../../components/ConsultationSummaryForm';
import { formatStressFactors } from '../../services/stressFactors';
import type { WebConsultationItem } from '../../services/consultations';
import {
  createRecommendation,
  deleteRecommendation,
  DoctorRecommendation,
  fetchDoctorRecommendations,
  updateRecommendation,
} from '../../services/recommendations';
import {
  PATIENT_FILE_CATEGORIES,
  PatientFileCategory,
  PatientFileRecord,
  createStudentFileUrl,
  deleteStudentFile,
  fetchStudentFiles,
  formatPatientFileSize,
  uploadStudentFile,
} from '../../services/patientFiles';
import { bandForScore } from '../../services/admin';
import type { RecommendationPriority } from '../../types/supabase';

interface StudentCaseDetailViewProps {
  onBack: () => void;
  student: StudentCase;
}

type DetailTab = 'Overview' | 'Assessment Results' | 'Consultations' | 'Files' | 'Recommendations';

const CATEGORIES = ['General', 'Therapy', 'Academic', 'Lifestyle', 'Wellness'];
const PRIORITIES: RecommendationPriority[] = ['Low', 'Medium', 'High'];

const bandLabel = (score: number) => {
  const band = bandForScore(score);
  return band === 'high' ? 'High' : band === 'moderate' ? 'Moderate' : 'Low';
};

const formatDate = (value: string | Date) => {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

const formatDateTime = (value: string | Date) => {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
};

/** Builds a WebConsultationItem from the lightweight appointment record so the
 *  after-visit progress notes editor can open for this patient's booking. */
const toWebConsultationItem = (student: StudentCase, c: StudentAppointmentRecord): WebConsultationItem => {
  const statusMap: Record<string, WebConsultationItem['status']> = {
    scheduled: 'Scheduled',
    awaiting_payment: 'Awaiting Payment',
    declined: 'Declined',
    confirmed: 'Confirmed',
    completed: 'Completed',
    cancelled: 'Cancelled',
  };
  return {
    id: c.id,
    patientId: student.userId,
    patientName: student.name,
    studentId: student.id,
    scheduledTime: c.scheduledFor || formatDateTime(c.createdAt),
    status: statusMap[c.status] ?? 'Scheduled',
    rawStatus: c.status as WebConsultationItem['rawStatus'],
    notes: c.notes ?? undefined,
    avatarInitials: student.initials,
    avatarUrl: student.avatarUrl,
    patientEmail: student.email,
    consultationMode: 'online',
  };
};

const clampPercent = (value: number) => Math.max(0, Math.min(100, value));

export const StudentCaseDetailView: React.FC<StudentCaseDetailViewProps> = ({ onBack, student }) => {
  const [activeTab, setActiveTab] = useState<DetailTab>('Overview');
  const [saved, setSaved] = useState(false);
  const [sessions, setSessions] = useState<StudentSessionRecord[]>([]);
  const [consultations, setConsultations] = useState<StudentAppointmentRecord[]>([]);
  const [consultNotes, setConsultNotes] = useState<Record<string, StudentConsultationNoteRecord>>({});
  /** The appointment whose after-visit progress notes are being edited in the popup. */
  const [editingSummaryId, setEditingSummaryId] = useState<string | null>(null);
  const [editingConsultation, setEditingConsultation] = useState<StudentAppointmentRecord | null>(null);
  const [recommendations, setRecommendations] = useState<DoctorRecommendation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  /** Session id whose raw survey answers are expanded (Assessment Results tab). */
  const [openAnswers, setOpenAnswers] = useState<string | null>(null);
  const [category, setCategory] = useState('General');
  const [priority, setPriority] = useState<RecommendationPriority>('Medium');
  const [note, setNote] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [files, setFiles] = useState<PatientFileRecord[]>([]);
  const [filesError, setFilesError] = useState('');
  const [fileCategory, setFileCategory] = useState<PatientFileCategory>('prescription');
  const [fileTitle, setFileTitle] = useState('');
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [fileError, setFileError] = useState('');
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setLoadError('');
    Promise.all([
      fetchStudentSessions(student.userId),
      fetchStudentConsultations(student.userId),
      fetchStudentConsultationNotes(student.userId),
      fetchDoctorRecommendations(student.userId),
    ])
      .then(([sessionRows, consultationRows, noteRows, recommendationRows]) => {
        if (!active) return;
        setSessions(sessionRows);
        setConsultations(consultationRows);
        setRecommendations(recommendationRows);
        setConsultNotes(
          noteRows.reduce<Record<string, StudentConsultationNoteRecord>>((lookup, note) => {
            lookup[note.appointmentId] = note;
            return lookup;
          }, {}),
        );
      })
      .catch((error) => {
        if (active) setLoadError(error instanceof Error ? error.message : 'Unable to load this patient case.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [student.userId, reloadKey]);

  useEffect(() => {
    let active = true;
    setFilesError('');
    fetchStudentFiles(student.userId)
      .then((rows) => {
        if (active) setFiles(rows);
      })
      .catch((error) => {
        if (!active) return;
        setFiles([]);
        setFilesError(error instanceof Error ? error.message : 'Unable to load this patient’s files.');
      });
    return () => {
      active = false;
    };
  }, [student.userId, reloadKey]);

  useEffect(() => {
    if (!saved) return;
    const timer = window.setTimeout(() => setSaved(false), 4000);
    return () => window.clearTimeout(timer);
  }, [saved]);

  const contactTimes = useMemo(() => {
    const times: number[] = [];
    consultations.forEach((consultation) => {
      const at = new Date(consultation.createdAt).getTime();
      if (!Number.isNaN(at)) times.push(at);
    });
    sessions.forEach((session) => {
      const at = new Date(session.createdAt).getTime();
      if (!Number.isNaN(at)) times.push(at);
    });
    return times;
  }, [consultations, sessions]);

  const assignedDate = contactTimes.length ? formatDate(new Date(Math.min(...contactTimes))) : '—';
  const lastContact = contactTimes.length ? formatDate(new Date(Math.max(...contactTimes))) : 'No contact yet';

  const trendPoints = useMemo(() => {
    // Trend chart shows daily assessments only — supplementary sessions feed the
    // average but not the patient's current stress trajectory.
    const daily = sessions.filter((session) => session.assessmentType === 'daily');
    const scored = daily.filter((session) => session.score != null).slice(0, 7).reverse();
    return scored.map((session, index, list) => {
      const score = session.score ?? 0;
      return {
        id: session.id,
        label: new Date(session.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        x: list.length > 1 ? (index * 500) / (list.length - 1) : 0,
        y: 170 - (score / 100) * 150,
      };
    });
  }, [sessions]);

  const trendPath = trendPoints
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`)
    .join(' ');

  // Risk indicators and score tone reflect the latest DAILY assessment —
  // supplementary sessions feed averages but not the patient's current status.
  const latestDailySession = sessions.find((session) => session.assessmentType === 'daily');

  const statusText = (student.status || '').toLowerCase();
  const riskTone = statusText.includes('high')
    ? 'critical'
    : statusText.includes('moderate')
      ? 'watch'
      : statusText.includes('unassessed')
        ? 'neutral'
        : 'low';
  const scoreTone = latestDailySession && latestDailySession.score != null
    ? (bandForScore(latestDailySession.score) === 'low' ? 'good' : bandForScore(latestDailySession.score) === 'moderate' ? 'warn' : 'bad')
    : 'neutral';
  const heartTone = !latestDailySession || latestDailySession.heartRate == null
    ? 'neutral'
    : latestDailySession.heartRate >= 60 && latestDailySession.heartRate <= 100 ? 'good' : 'bad';
  const reactionTone = !latestDailySession || latestDailySession.reactionTimeMs == null
    ? 'neutral'
    : latestDailySession.reactionTimeMs <= 1500 ? 'good' : 'bad';
  const facialTone = !latestDailySession || latestDailySession.emotion == null
    ? 'neutral'
    : latestDailySession.emotion === 'happy' ? 'good'
      : latestDailySession.emotion === 'neutral' ? 'warn'
      : 'bad';

  const saveRecommendation = async () => {
    if (!note.trim()) {
      setSaveError('Enter a recommendation before saving.');
      return;
    }
    setIsSaving(true);
    setSaveError('');
    try {
      await createRecommendation({ studentId: student.userId, category, priority, note: note.trim() });
      setNote('');
      setSaved(true);
      fetchDoctorRecommendations(student.userId)
        .then(setRecommendations)
        .catch(() => {
          /* the list is cosmetic here — the save already succeeded */
        });
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Unable to save the recommendation.');
    } finally {
      setIsSaving(false);
    }
  };

  const clearForm = () => {
    setCategory('General');
    setPriority('Medium');
    setNote('');
    setSaved(false);
    setSaveError('');
  };

  const completeRecommendation = async (id: string) => {
    setSaveError('');
    try {
      await updateRecommendation(id, { status: 'Completed' });
      setRecommendations(await fetchDoctorRecommendations(student.userId));
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Unable to update the recommendation.');
    }
  };

  /**
   * The issuing doctor withdraws their own recommendation (RLS
   * `recommendations_update` already scopes it to doctor_id = auth.uid()).
   * Completed entries stay withdrawable: a typo-ridden recommendation should
   * not haunt the record just because it was ticked off. Soft-delete: the row
   * is preserved, just hidden from the list.
   */
  const removeRecommendation = async (id: string) => {
    if (!window.confirm('Hide this recommendation? It will be removed from the list but kept on record.')) return;
    setSaveError('');
    try {
      await deleteRecommendation(id);
      setRecommendations(await fetchDoctorRecommendations(student.userId));
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Unable to hide the recommendation.');
    }
  };

  const resetFileForm = () => {
    setFileCategory('prescription');
    setFileTitle('');
    setPendingFile(null);
    setFileError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleUploadFile = async () => {
    if (!pendingFile) {
      setFileError('Choose a file to upload.');
      return;
    }
    setIsUploading(true);
    setFileError('');
    try {
      const created = await uploadStudentFile({
        patientId: student.userId,
        category: fileCategory,
        title: fileTitle,
        file: pendingFile,
      });
      setFiles((prev) => [created, ...prev]);
      resetFileForm();
    } catch (error) {
      setFileError(error instanceof Error ? error.message : 'Unable to upload the file.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteFile = async (file: PatientFileRecord) => {
    setFileError('');
    try {
      await deleteStudentFile(file);
      setFiles((prev) => prev.filter((row) => row.id !== file.id));
    } catch (error) {
      setFileError(error instanceof Error ? error.message : 'Unable to hide the file.');
    }
  };

  const handleOpenFile = async (file: PatientFileRecord) => {
    setFileError('');
    try {
      const url = await createStudentFileUrl(file.storagePath);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (error) {
      setFileError(error instanceof Error ? error.message : 'Unable to open this file.');
    }
  };

  const retry = useCallback(() => setReloadKey((key) => key + 1), []);

  return (
    <main className="main-panel student-detail-main">
      <header className="student-detail-topbar"><strong>Patient Cases</strong><DoctorNotifications /></header>
      <button type="button" className="back-to-cases" onClick={onBack}>← Back to Cases</button>
      <section className="student-profile-card">
        <div className="student-profile-heading"><div className="student-initials">
                          {student.avatarUrl
                            ? <img src={student.avatarUrl} alt="" className="avatar-img" />
                            : student.initials}
                        </div><div><h1>{student.name}</h1><span>{student.id}</span><p>{student.age || '—'} years, {student.sex}&nbsp;&nbsp; · &nbsp;&nbsp;{student.program}&nbsp;&nbsp; · &nbsp;&nbsp;{student.year}</p></div><div className={`student-risk tone-${riskTone}`}><span>{student.status}</span><strong>{student.score}%</strong><small>Current Stress Level</small></div></div>
        <div className="student-contact-row"><span>{student.email}</span><span>{student.phone}</span><span>{student.location}</span></div>
      </section>
      <nav className="student-detail-tabs" aria-label="Patient case sections">{(['Overview', 'Assessment Results', 'Consultations', 'Files', 'Recommendations'] as DetailTab[]).map((tab) => <button type="button" key={tab} className={activeTab === tab ? 'active' : ''} aria-current={activeTab === tab ? 'page' : undefined} onClick={() => { setActiveTab(tab); setSaved(false); }}>{tab}</button>)}</nav>
      {isLoading && <DoctorLoading label="Loading case data…" />}
      {!isLoading && loadError && <DoctorError message={loadError} onRetry={retry} />}
      {!isLoading && !loadError && <>
        {activeTab === 'Overview' && <div className="student-detail-content">
          <div className="detail-stat-grid">
            <DetailStat label="Assigned Date" value={assignedDate} />
            <DetailStat label="Consultations" value={String(consultations.length)} />
            <DetailStat label="Last Contact" value={lastContact} />
            <DetailStat label="Trend" value={student.trend} danger={student.trend === 'Increasing'} />
          </div>
          <div className="detail-panels">
            <section className="detail-panel">
              <h2>Stress Trend (Last 7 Assessments)</h2>
              {trendPoints.length === 0 ? (
                <p className="empty-table">No assessment sessions yet.</p>
              ) : (
                <div className="trend-chart">
                  <span className="chart-y-label top">100</span>
                  <span className="chart-y-label middle">75</span>
                  <span className="chart-y-label lower">50</span>
                  <span className="chart-y-label bottom">25</span>
                  <svg viewBox="0 0 500 170" preserveAspectRatio="none" aria-label={`Stress trend across ${trendPoints.length} assessments`} role="img">
                    <path d={trendPath} />
                    {trendPoints.map((point) => <circle key={point.id} cx={point.x} cy={point.y} r={3} />)}
                  </svg>
                  <div className="chart-x-labels">{trendPoints.map((point) => <span key={point.id}>{point.label}</span>)}</div>
                </div>
              )}
            </section>
            <section className="detail-panel">
              <h2>Risk Indicators</h2>
              {!latestDailySession ? (
                <p className="empty-table">No daily assessment yet</p>
              ) : (
                <>
                  <RiskIndicator
                    label="Overall score"
                    tone={scoreTone}
                    level={latestDailySession.score == null ? 'No score' : `${latestDailySession.score}% · ${bandLabel(latestDailySession.score)}`}
                    value={latestDailySession.score == null ? '0%' : `${clampPercent(latestDailySession.score)}%`}
                  />
                  <RiskIndicator
                    label="Heart rate"
                    tone={heartTone}
                    level={latestDailySession.heartRate == null ? '—' : `${latestDailySession.heartRate} bpm · ${latestDailySession.heartRate >= 60 && latestDailySession.heartRate <= 100 ? 'in 60–100 range' : 'outside 60–100'}`}
                    value={`${latestDailySession.heartRate == null ? 0 : clampPercent(latestDailySession.heartRate)}%`}
                  />
                  <RiskIndicator
                    label="Survey score"
                    tone="neutral"
                    level={latestDailySession.surveyScore == null ? '—' : String(latestDailySession.surveyScore)}
                    value={`${latestDailySession.surveyScore == null ? 0 : clampPercent(latestDailySession.surveyScore)}%`}
                  />
                  <RiskIndicator
                    label="Reaction time"
                    tone={reactionTone}
                    level={latestDailySession.reactionTimeMs == null ? '—' : `${latestDailySession.reactionTimeMs} ms · ${latestDailySession.reactionTimeMs <= 1500 ? 'within 1500 ms' : 'over 1500 ms'}`}
                    value={`${latestDailySession.reactionTimeMs == null ? 0 : clampPercent(latestDailySession.reactionTimeMs / 30)}%`}
                  />
                  <RiskIndicator
                    label="Facial expression"
                    tone={facialTone}
                    level={latestDailySession.emotion == null ? '—' : `${latestDailySession.emotion.charAt(0).toUpperCase() + latestDailySession.emotion.slice(1)} · ${latestDailySession.faceConfidence == null ? '—' : latestDailySession.faceConfidence}% confidence`}
                    value={`${latestDailySession.faceConfidence == null ? 0 : latestDailySession.faceConfidence}%`}
                  />
                </>
              )}
            </section>
          </div>
          <section className="detail-panel health-background-panel">
            <h2>Health Background</h2>
            <p className="health-background-note">Self-reported by the patient during onboarding.</p>
            <div className="health-background-groups">
              <ConditionGroup label="Mental health" values={student.mentalConditions} />
              <ConditionGroup label="Physical health" values={student.physicalConditions} />
            </div>
          </section>
        </div>}
        {activeTab === 'Assessment Results' && <div className="student-detail-content">
          {sessions.length === 0 && <DoctorEmpty title="No assessment results yet" description="Completed stress assessments for this patient will be listed here." />}
          {sessions.map((session) => {
            const band = session.score == null ? null : bandForScore(session.score);
            const riskLabel = session.stressLevel ?? (session.score == null ? '—' : bandLabel(session.score));
            const riskClass = (session.stressLevel ?? band ?? '').toLowerCase();
            /** Daily = multi-modal PSS-10 check-in; supplementary = questionnaire-only. Falls back to the
             *  legacy reaction-time/notes heuristic for rows saved before migration 0034. */
            const daily = session.assessmentType === 'daily'
              || (session.assessmentType == null && (session.reactionTimeMs != null || (session.notes && session.notes.includes('(multi-modal)'))));
            return (
              <section className="detail-assessment-card" key={session.id}>
                <div><h2>{formatDateTime(session.createdAt)} <span className={`risk-badge ${riskClass}`}>{riskLabel}</span>{daily ? <span className="daily-pill">Daily assessment</span> : <span className="supplementary-pill">Supplementary assessment</span>}</h2></div>
                <strong className={band ? `score-${band}` : ''}>{session.score == null ? '—' : `${session.score}%`}<small>Stress Level</small></strong>
                <div className="detail-emotion-bars">
                  <SessionMetric label="Heart rate" value={session.heartRate == null ? '—' : `${session.heartRate} bpm`} />
                  <SessionMetric label="Survey score" value={session.surveyScore == null ? '—' : String(session.surveyScore)} />
                  <SessionMetric label="Reaction time" value={session.reactionTimeMs == null ? '—' : `${session.reactionTimeMs} ms`} />
                  <SessionMetric label="Facial confidence" value={session.faceConfidence == null ? '—' : `${session.faceConfidence}%`} />
                </div>
                {session.surveyAnswers && (
                  <>
                    <button
                      type="button"
                      className="survey-answers-toggle"
                      aria-expanded={openAnswers === session.id}
                      onClick={() => setOpenAnswers((current) => (current === session.id ? null : session.id))}
                    >
                      {openAnswers === session.id
                        ? 'Hide survey answers'
                        : `View survey answers (${session.surveyAnswers.items.length})`}
                    </button>
                    {openAnswers === session.id && (
                      <div className="survey-answers">
                        {session.surveyAnswers.toolTitle && <h3>{session.surveyAnswers.toolTitle}</h3>}
                        {session.surveyAnswers.stressFactors && (
                          <div className="survey-factors">
                            <h3>Reported stress factors</h3>
                            <div className="survey-answer-row">
                              <span>
                                {session.surveyAnswers.stressFactors.declined
                                  ? 'The student preferred not to say.'
                                  : formatStressFactors(session.surveyAnswers.stressFactors)}
                              </span>
                            </div>
                          </div>
                        )}
                        <ol>
                          {session.surveyAnswers.items.map((item) => (
                            <li className="survey-answer-row" key={item.id}>
                              <span>
                                {item.text}
                                {item.reverse && <em> · reverse-scored item</em>}
                              </span>
                              <strong>{item.label}</strong>
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}
                  </>
                )}
                <footer>Emotion: {session.emotion ?? '—'}{session.notes ? ` · ${session.notes}` : ''}</footer>
              </section>
            );
          })}
        </div>}
        {activeTab === 'Consultations' && <div className="student-detail-content">
          {consultations.length === 0 && <DoctorEmpty title="No consultations booked yet" description="Booked sessions with this patient will appear here with their status and notes." />}
          {consultations.map((consultation) => {
            const statusLabel = consultation.status ? consultation.status.charAt(0).toUpperCase() + consultation.status.slice(1) : 'Scheduled';
            const pillClass = consultation.status === 'completed'
              ? 'status-pill-green'
              : consultation.status === 'cancelled'
                ? 'status-pill status-critical'
                : 'status-pill status-confirmed';
            const note = consultNotes[consultation.id];
            return (
              <section className="detail-panel consultation-detail" key={consultation.id}>
                <h2>{consultation.scheduledFor || formatDateTime(consultation.createdAt)} <span className={pillClass}>{statusLabel}</span></h2>
                {consultation.notes && (
                  <>
                    <h3>Booking note</h3>
                    <p>{consultation.notes}</p>
                  </>
                )}
                {note && editingSummaryId !== consultation.id ? (
                  <div className="consult-summary">
                    <ConsultationSummaryView note={note} />
                  </div>
                ) : null}
                {editingSummaryId === consultation.id ? null : (
                  <>
                    {consultation.status === 'completed' && !note && (
                      <p className="consult-summary-pending">This consultation is completed, but no after-visit summary has been written yet.</p>
                    )}
                    <button
                      type="button"
                      className="ghost-button"
                      onClick={() => { setEditingConsultation(consultation); setEditingSummaryId(consultation.id); }}
                    >
                      {note ? 'Edit progress notes' : 'Write progress notes'}
                    </button>
                  </>
                )}
              </section>
            );
          })}
        </div>}
        {activeTab === 'Files' && <div className="student-detail-content">
          <section className="detail-panel file-upload-panel">
            <h2>Upload a file</h2>
            <label htmlFor="patient-file-category">Category</label>
            <select id="patient-file-category" value={fileCategory} onChange={(event) => setFileCategory(event.target.value as PatientFileCategory)}>
              {PATIENT_FILE_CATEGORIES.map((option) => <option key={option.key} value={option.key}>{option.label}</option>)}
            </select>
            <label htmlFor="patient-file-title">Title (optional)</label>
            <input
              id="patient-file-title"
              type="text"
              placeholder="e.g. Fluconazole 150mg — 1 dose"
              value={fileTitle}
              onChange={(event) => setFileTitle(event.target.value)}
            />
            <label htmlFor="patient-file-input">File</label>
            <input
              id="patient-file-input"
              ref={fileInputRef}
              type="file"
              accept="image/*,.pdf,.doc,.docx,.txt"
              onChange={(event) => setPendingFile(event.target.files?.[0] ?? null)}
            />
            <div>
              <button type="button" className="primary-button" disabled={isUploading || !pendingFile} onClick={handleUploadFile}>
                {isUploading ? 'Uploading…' : 'Upload File'}
              </button>
              <button type="button" className="ghost-button" onClick={resetFileForm}>Clear</button>
            </div>
            {fileError && <p className="case-load-error is-error" role="alert">{fileError}</p>}
          </section>
          <section className="detail-panel">
            <h2>Patient files ({files.length})</h2>
            {filesError && <p className="case-load-error is-error" role="alert">{filesError}</p>}
            {!filesError && files.length === 0 && <p className="empty-table">Nothing uploaded yet. Files added here appear in the patient app under My Files.</p>}
            {files.length > 0 && (
              <ul className="patient-file-list">
                {files.map((file) => {
                  const label = PATIENT_FILE_CATEGORIES.find((option) => option.key === file.category)?.label ?? 'File';
                  return (
                    <li className="patient-file-row" key={file.id}>
                      <div className="patient-file-info">
                        <strong>{file.title}</strong>
                        <span>
                          {label} · {file.fileName}
                          {file.sizeBytes != null ? ` · ${formatPatientFileSize(file.sizeBytes)}` : ''}
                        </span>
                        <small>{formatDateTime(file.createdAt)}</small>
                      </div>
                      <div className="patient-file-actions">
                        <button type="button" className="ghost-button" onClick={() => handleOpenFile(file)}>Open</button>
                        <button type="button" className="ghost-button is-danger" onClick={() => handleDeleteFile(file)}>Hide</button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>}
        {activeTab === 'Recommendations' && <div className="student-detail-content">
          <section className="detail-panel">
            <h2>Past recommendations ({recommendations.length})</h2>
            {recommendations.length === 0 ? (
              <p className="empty-table">No recommendations yet for this patient. They appear here after you save one.</p>
            ) : (
              <ul className="patient-file-list">
                {recommendations.map((item) => (
                  <li className="patient-file-row" key={item.id}>
                    <div className="patient-file-info">
                      <strong>{item.category} · {item.priority}</strong>
                      <span>{item.note}</span>
                      <small>
                        {formatDateTime(item.createdAt)}
                        {item.status === 'Completed' ? ' · Completed' : ' · Active'}
                      </small>
                    </div>
                    <div className="patient-file-actions">
                      {item.status !== 'Completed' && (
                        <button type="button" className="ghost-button" onClick={() => void completeRecommendation(item.id)}>
                          Mark completed
                        </button>
                      )}
                      <button type="button" className="ghost-button" onClick={() => void removeRecommendation(item.id)}>
                        Hide
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="detail-panel notes-detail">
            <h2>Add recommendation</h2>
            <label htmlFor="recommendation-category">Category</label>
            <select id="recommendation-category" value={category} onChange={(event) => setCategory(event.target.value)}>{CATEGORIES.map((value) => <option key={value}>{value}</option>)}</select>
            <label htmlFor="recommendation-priority">Priority</label>
            <select id="recommendation-priority" value={priority} onChange={(event) => setPriority(event.target.value as RecommendationPriority)}>{PRIORITIES.map((value) => <option key={value}>{value}</option>)}</select>
            <label htmlFor="recommendation-note">Recommendation</label>
            <textarea id="recommendation-note" placeholder="Enter recommendations and action items..." value={note} onChange={(event) => setNote(event.target.value)} />
            <div>
              <button type="button" className="primary-button" disabled={isSaving} onClick={saveRecommendation}>{isSaving ? 'Saving…' : 'Save Recommendation'}</button>
              <button type="button" className="ghost-button" onClick={clearForm}>Clear</button>
              {saved && <span className="save-confirmation">Saved</span>}
            </div>
            {saveError && <p className="case-load-error is-error" role="alert">{saveError}</p>}
          </section>
        </div>}
      </>}

      {/* AFTER-VISIT PROGRESS NOTES POPUP */}
      {editingSummaryId && editingConsultation && (
        <div className="web-chat-modal-overlay summary-modal-overlay" onClick={() => setEditingSummaryId(null)}>
          <div className="web-chat-modal-box summary-modal" onClick={(event) => event.stopPropagation()}>
            <div className="web-chat-modal-header">
              <div>
                <h3>After-visit summary</h3>
                <p>
                  {student.name} &middot; {editingConsultation.scheduledFor || formatDateTime(editingConsultation.createdAt)}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close summary"
                style={{
                  background: 'none',
                  border: 'none',
                  fontSize: '1.3rem',
                  cursor: 'pointer',
                  color: 'var(--doc-muted)',
                }}
                onClick={() => setEditingSummaryId(null)}
              >
                &times;
              </button>
            </div>
            <div className="web-chat-modal-body">
              <ConsultationSummaryForm
                key={`${editingSummaryId}`}
                appointment={toWebConsultationItem(student, editingConsultation)}
                onDone={() => setEditingSummaryId(null)}
              />
            </div>
          </div>
        </div>
      )}
    </main>
  );
};

const DetailStat: React.FC<{ label: string; value: string; danger?: boolean }> = ({ label, value, danger }) => <article className="detail-stat"><span>{label}</span><strong className={danger ? 'danger-text' : ''}>{value}</strong></article>;
const RiskIndicator: React.FC<{ label: string; level: string; value: string; tone?: 'good' | 'warn' | 'bad' | 'neutral' }> = ({ label, level, value, tone = 'neutral' }) => <div className={`risk-indicator tone-${tone}`}><div><span>{label}</span><b>{level}</b></div><i style={{ width: value }} /></div>;
const SessionMetric: React.FC<{ label: string; value: string }> = ({ label, value }) => <div className="detail-emotion"><span>{label}</span><b>{value}</b></div>;

/** One column of the Health Background panel: declared labels, or the honest empty state. */
const ConditionGroup: React.FC<{ label: string; values: string[] }> = ({ label, values }) => (
  <div className="health-background-group">
    <span>{label}</span>
    {values.length === 0 ? (
      <p className="empty-table">None recorded</p>
    ) : (
      <ul>
        {values.map((value) => (
          <li key={value} className="condition-chip">{value}</li>
        ))}
      </ul>
    )}
  </div>
);
