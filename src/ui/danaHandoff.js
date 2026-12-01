import { useRef, useState } from 'react';

export const DANA_ID = 'G-301';
const STAFF = 'RPh-07';

export function newEntry(patient, day, enteredAt) {
  return {
    eventId: [patient.id, day, 'prescriber-fax'].join('/'),
    caseId: patient.id,
    encounterDate: day,
    enteredAt,
    role: 'Pharmacist',
    staffId: STAFF,
    channel: 'Fax',
    recipient: [patient.prescriber.name, patient.prescriber.practice].join(', '),
    question: patient.analysis.action.ask,
    checkDay: Math.max(0, patient.analysis.nextFillDay - 1),
    runoutDay: patient.analysis.nextFillDay,
  };
}

// Accept only this fictional encounter and its fixed fields from browser storage.
function readEntry(key, patient, day) {
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(key));
    if (!saved || typeof saved.enteredAt !== 'string') return null;
    const time = new Date(saved.enteredAt);
    if (!Number.isFinite(time.getTime()) || time.toISOString() !== saved.enteredAt) return null;
    const entry = newEntry(patient, day, saved.enteredAt);
    return Object.keys(entry).every(field => saved[field] === entry[field]) ? entry : null;
  } catch {
    return null;
  }
}

export function useDanaHandoff(data) {
  const patient = data.patients[DANA_ID];
  const day = data.store.today;
  const key = 'glp1:fax-handoff:v1:' + patient.id + ':' + day;
  const [entry, setEntry] = useState(() => readEntry(key, patient, day));
  const current = useRef(entry);
  const [savedInTab, setSavedInTab] = useState(Boolean(entry));
  function record() {
    if (current.current) return;
    const fax = newEntry(patient, day, new Date().toISOString());
    current.current = fax;
    try {
      window.sessionStorage.setItem(key, JSON.stringify(fax));
      setSavedInTab(true);
    } catch {
      setSavedInTab(false);
    }
    setEntry(fax);
  }
  return { entry, record, savedInTab };
}
