import React, { useEffect, useState } from 'react';
import {
  CalendarCheck2,
  Check,
  Clock,
  Copy,
  Download,
  Droplets,
  Moon,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { Language } from '../../types';
import {
  buildRoutineSchedule,
  formatRoutineAsText,
  STUDENT_LEVELS,
  STUDY_MEDIUMS,
  type ActivityPreferredTime,
  type ActivityPriority,
  type CustomActivityItem,
  type GeneratedRoutinePlan,
  type RoutineInput,
  type StudentLevel,
  type StudyMedium,
} from '../../utils/studyScope';
import { getStudyAidDisclaimer } from '../../utils/i18n';

interface StudyPlannerToolProps {
  language: Language;
  medium?: StudyMedium;
  studentLevel?: StudentLevel;
  uid?: string | null;
  initialTopic?: string;
  initialSubject?: string;
  onRequireLogin?: () => void;
}

const ROUTINE_STORAGE_PREFIX = 'your_ai_routine_plan_v1_';
const ACTIVITIES_STORAGE_PREFIX = 'your_ai_routine_activities_v1_';

const ACTIVITY_PRESETS = [
  'Content Creation',
  'YouTube Work',
  'Video Editing',
  'Graphic Designing',
  'Skill Development',
  'Personal Projects',
  'Other Activities',
] as const;

const CATEGORY_BADGE: Record<string, string> = {
  morning: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
  meal: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  school: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30',
  tuition: 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/30',
  study: 'bg-blue-50 text-[#004AC6] border-blue-200 dark:bg-blue-500/20 dark:text-[#93C5FD] dark:border-blue-500/30',
  revision: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  activity: 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200 dark:bg-fuchsia-500/15 dark:text-fuchsia-300 dark:border-fuchsia-500/30',
  exercise: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
  buffer: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  sleep: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-500/30',
};

export function StudyPlannerTool({
  language,
  medium,
  studentLevel = 'Class 9–10',
  uid,
  initialTopic = '',
  initialSubject = '',
}: StudyPlannerToolProps) {
  const effectiveMedium: StudyMedium = medium ?? language;
  const hi = effectiveMedium === 'hi';
  const hg = effectiveMedium === 'hinglish';

  const storageKey = `${ROUTINE_STORAGE_PREFIX}${uid || 'guest'}`;
  const activitiesStorageKey = `${ACTIVITIES_STORAGE_PREFIX}${uid || 'guest'}`;

  const [activities, setActivities] = useState<CustomActivityItem[]>(() => {
    try {
      const raw = localStorage.getItem(activitiesStorageKey);
      const parsed = raw ? (JSON.parse(raw) as CustomActivityItem[]) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [actName, setActName] = useState('');
  const [actDesc, setActDesc] = useState('');
  const [actDuration, setActDuration] = useState(60);
  const [actPreferred, setActPreferred] = useState<ActivityPreferredTime>('evening');
  const [actPriority, setActPriority] = useState<ActivityPriority>('Medium');

  const [form, setForm] = useState<RoutineInput>({
    level: studentLevel,
    wakeUpTime: '06:00',
    schoolStartTime: '08:00',
    schoolEndTime: '13:30',
    hasSchool: true,
    tuitionStartTime: '16:30',
    tuitionEndTime: '18:00',
    hasTuition: true,
    selfStudyHours: 3,
    revisionMinutes: 45,
    exerciseMinutes: 30,
    sleepHours: 8,
    subjects: initialSubject || 'Mathematics, Science, English',
    priorities: initialTopic || '',
    examDate: '',
    medium: effectiveMedium,
    activities,
  });

  const [variation, setVariation] = useState(0);
  const [plan, setPlan] = useState<GeneratedRoutinePlan | null>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      return raw ? (JSON.parse(raw) as GeneratedRoutinePlan) : null;
    } catch {
      return null;
    }
  });
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setForm((prev) => ({ ...prev, medium: effectiveMedium, level: studentLevel }));
  }, [effectiveMedium, studentLevel]);

  const persistActivities = (next: CustomActivityItem[]) => {
    setActivities(next);
    setForm((prev) => ({ ...prev, activities: next }));
    try {
      localStorage.setItem(activitiesStorageKey, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  };

  const handleAddActivity = () => {
    const cleanName = actName.trim();
    if (!cleanName) return;
    const item: CustomActivityItem = {
      id: `act_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName.slice(0, 60),
      description: actDesc.trim().slice(0, 140),
      durationMinutes: Math.max(15, Math.min(240, Math.round(Number(actDuration) || 45))),
      preferredTime: actPreferred,
      priority: actPriority,
    };
    persistActivities([...activities, item]);
    setActName('');
    setActDesc('');
  };

  const handleRemoveActivity = (id: string) => {
    persistActivities(activities.filter((a) => a.id !== id));
  };

  const savePlan = (next: GeneratedRoutinePlan) => {
    setPlan(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  };

  const handleGenerate = (e?: React.FormEvent, nextVar = variation) => {
    e?.preventDefault();
    const built = buildRoutineSchedule({ ...form, activities, medium: effectiveMedium }, nextVar);
    savePlan(built);
  };

  const handleRegenerate = () => {
    const nextVar = variation + 1;
    setVariation(nextVar);
    handleGenerate(undefined, nextVar);
  };

  const toggleChecklistTask = (dayIdx: number, taskId: string) => {
    if (!plan) return;
    const next: GeneratedRoutinePlan = {
      ...plan,
      weeklyChecklist: plan.weeklyChecklist.map((d, i) =>
        i === dayIdx
          ? {
              ...d,
              tasks: d.tasks.map((t) => (t.id === taskId ? { ...t, done: !t.done } : t)),
            }
          : d
      ),
    };
    savePlan(next);
  };

  const handleCopy = async () => {
    if (!plan) return;
    try {
      await navigator.clipboard.writeText(formatRoutineAsText(plan));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleExportTxt = () => {
    if (!plan) return;
    const content = formatRoutineAsText(plan);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `YourAI_Timetable_${plan.medium}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const totalTasks = plan ? plan.weeklyChecklist.reduce((acc, d) => acc + d.tasks.length, 0) : 0;
  const doneTasks = plan
    ? plan.weeklyChecklist.reduce((acc, d) => acc + d.tasks.filter((t) => t.done).length, 0)
    : 0;

  return (
    <div className="space-y-6">
      {/* Guided Routine Form */}
      <form
        onSubmit={(e) => handleGenerate(e, variation)}
        className="rounded-2xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0F172A] p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {hi
                ? 'मार्गदर्शित दिनचर्या फ़ॉर्म (Guided Routine)'
                : hg
                  ? 'Guided Routine Form'
                  : 'Guided Routine Form'}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {hi
                ? 'टकराव-रहित दैनिक टाइमटेबल, साप्ताहिक चेकलिस्ट और बफ़र स्लॉट तुरंत बनाएँ।'
                : 'Generates a conflict-free Daily Timetable, Weekly Checklist & Buffer/Revision slots immediately.'}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {STUDY_MEDIUMS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, medium: m.id }))}
                className={`rounded-lg px-2 py-1 text-[11px] font-semibold border transition-colors ${
                  form.medium === m.id
                    ? 'bg-[#004AC6] text-white border-[#004AC6]'
                    : 'border-[#DCE2F3] dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <label className="block">
            <span className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {hi ? 'छात्र स्तर' : 'Student Level'}
            </span>
            <select
              value={form.level}
              onChange={(e) => setForm((prev) => ({ ...prev, level: e.target.value as StudentLevel }))}
              className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#FAF8FF] dark:bg-[#091120] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            >
              {STUDENT_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {hi ? 'जागने का समय (Wake-up)' : 'Wake-up Time'}
            </span>
            <input
              type="time"
              value={form.wakeUpTime}
              onChange={(e) => setForm((prev) => ({ ...prev, wakeUpTime: e.target.value }))}
              className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#FAF8FF] dark:bg-[#091120] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
          </label>

          <label className="block">
            <span className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {hi ? 'स्व-अध्ययन (घंटे/दिन)' : 'Self-Study (hrs/day)'}
            </span>
            <input
              type="number"
              min={0.5}
              max={10}
              step={0.5}
              value={form.selfStudyHours}
              onChange={(e) => setForm((prev) => ({ ...prev, selfStudyHours: Number(e.target.value) || 2 }))}
              className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#FAF8FF] dark:bg-[#091120] px-3 py-2 text-xs tabular-nums text-slate-900 dark:text-slate-100"
            />
          </label>

          <label className="block">
            <span className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {hi ? 'नींद का लक्ष्य (घंटे)' : 'Sleep Target (hrs)'}
            </span>
            <input
              type="number"
              min={5}
              max={10}
              step={0.5}
              value={form.sleepHours}
              onChange={(e) => setForm((prev) => ({ ...prev, sleepHours: Number(e.target.value) || 8 }))}
              className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#FAF8FF] dark:bg-[#091120] px-3 py-2 text-xs tabular-nums text-slate-900 dark:text-slate-100"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* School / College Hours */}
          <div className="rounded-xl border border-[#E4E7F5] dark:border-slate-800 bg-[#FAF8FF] dark:bg-[#091120] p-3 space-y-2">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={form.hasSchool}
                onChange={(e) => setForm((prev) => ({ ...prev, hasSchool: e.target.checked }))}
                className="rounded border-slate-300 text-[#004AC6]"
              />
              <span>{hi ? 'स्कूल / कॉलेज / ग्रेजुएशन समय' : 'School / College / Graduation Hours'}</span>
            </label>
            {form.hasSchool && (
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="time"
                  aria-label="School or college start time"
                  value={form.schoolStartTime}
                  onChange={(e) => setForm((prev) => ({ ...prev, schoolStartTime: e.target.value }))}
                  className="rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0F172A] px-2.5 py-1.5 text-xs"
                />
                <input
                  type="time"
                  aria-label="School or college end time"
                  value={form.schoolEndTime}
                  onChange={(e) => setForm((prev) => ({ ...prev, schoolEndTime: e.target.value }))}
                  className="rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0F172A] px-2.5 py-1.5 text-xs"
                />
              </div>
            )}
          </div>

          {/* Tuition / Coaching / Lab Hours — Explicit Has Tuition / No Tuition toggle */}
          <div className="rounded-xl border border-[#E4E7F5] dark:border-slate-800 bg-[#FAF8FF] dark:bg-[#091120] p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                {hi ? 'ट्यूशन / कोचिंग समय' : 'Tuition / Coaching'}
              </span>
              <div
                role="radiogroup"
                aria-label="Tuition option"
                className="inline-flex rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0F172A] p-0.5 text-[11px] font-semibold"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={form.hasTuition}
                  data-testid="tuition-toggle-yes"
                  onClick={() => setForm((prev) => ({ ...prev, hasTuition: true }))}
                  className={`rounded-md px-2.5 py-1 transition-colors ${
                    form.hasTuition
                      ? 'bg-[#004AC6] text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {hi ? 'ट्यूशन है' : 'Has Tuition'}
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={!form.hasTuition}
                  data-testid="tuition-toggle-no"
                  onClick={() => setForm((prev) => ({ ...prev, hasTuition: false }))}
                  className={`rounded-md px-2.5 py-1 transition-colors ${
                    !form.hasTuition
                      ? 'bg-[#004AC6] text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {hi ? 'ट्यूशन नहीं' : 'No Tuition'}
                </button>
              </div>
            </div>
            <div className={`grid grid-cols-2 gap-2 ${!form.hasTuition ? 'opacity-50' : ''}`}>
              <input
                type="time"
                aria-label="Tuition or lab start time"
                disabled={!form.hasTuition}
                value={form.tuitionStartTime}
                onChange={(e) => setForm((prev) => ({ ...prev, tuitionStartTime: e.target.value }))}
                className="rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0F172A] px-2.5 py-1.5 text-xs disabled:cursor-not-allowed"
              />
              <input
                type="time"
                aria-label="Tuition or lab end time"
                disabled={!form.hasTuition}
                value={form.tuitionEndTime}
                onChange={(e) => setForm((prev) => ({ ...prev, tuitionEndTime: e.target.value }))}
                className="rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0F172A] px-2.5 py-1.5 text-xs disabled:cursor-not-allowed"
              />
            </div>
            {!form.hasTuition && (
              <p className="text-[11px] text-emerald-700 dark:text-emerald-300">
                {hi
                  ? 'कोई ट्यूशन समय आरक्षित नहीं — अतिरिक्त समय स्व-अध्ययन और आपकी गतिविधियों को मिलेगा।'
                  : 'Zero tuition time reserved — extra time is allocated to self-study, revision, and your activities.'}
              </p>
            )}
          </div>
        </div>

        {/* Other Activities & Personal Work Section */}
        <div
          data-testid="planner-activities-section"
          className="rounded-xl border border-[#DDD8F4] dark:border-slate-700 bg-[#F8F7FF] dark:bg-[#0E1629] p-3.5 space-y-3"
        >
          <div>
            <h4 className="text-xs font-bold text-slate-900 dark:text-white">
              {hi ? 'अन्य गतिविधियाँ व व्यक्तिगत कार्य' : 'Other Activities & Personal Work'}
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {hi
                ? 'कंटेंट क्रिएशन, वीडियो एडिटिंग, स्किल डेवलपमेंट या व्यक्तिगत प्रोजेक्ट जोड़ें — टाइमटेबल बिना टकराव के इन्हें शामिल करेगा।'
                : 'Add multiple custom activities (e.g., Content Creation, Video Editing, Skill Development) and the scheduler places them with zero overlaps.'}
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {ACTIVITY_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                data-testid={`activity-preset-${preset.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                onClick={() => setActName(preset)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  actName === preset
                    ? 'border-[#004AC6] bg-[#EFF5FF] text-[#004AC6] dark:bg-blue-500/20 dark:text-[#93C5FD]'
                    : 'border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0F172A] text-slate-700 dark:text-slate-300 hover:border-[#004AC6]/50'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input
              type="text"
              value={actName}
              onChange={(e) => setActName(e.target.value)}
              data-testid="activity-name-input"
              placeholder={hi ? 'गतिविधि का नाम' : 'Activity Name'}
              className="sm:col-span-3 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0F172A] px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
            />
            <input
              type="text"
              value={actDesc}
              onChange={(e) => setActDesc(e.target.value)}
              placeholder={hi ? 'विवरण (वैकल्पिक)' : 'Description (optional)'}
              className="sm:col-span-3 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0F172A] px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
            />
            <input
              type="number"
              min={15}
              max={240}
              step={15}
              value={actDuration}
              onChange={(e) => setActDuration(Number(e.target.value) || 45)}
              aria-label="Required Duration in minutes"
              data-testid="activity-duration-input"
              className="sm:col-span-2 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0F172A] px-2.5 py-1.5 text-xs tabular-nums text-slate-900 dark:text-white"
            />
            <select
              value={actPreferred}
              onChange={(e) => setActPreferred(e.target.value as ActivityPreferredTime)}
              aria-label="Preferred Time"
              className="sm:col-span-2 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0F172A] px-2 py-1.5 text-xs text-slate-900 dark:text-white"
            >
              <option value="morning">Morning</option>
              <option value="afternoon">Afternoon</option>
              <option value="evening">Evening</option>
              <option value="night">Night</option>
              <option value="flexible">Flexible</option>
            </select>
            <select
              value={actPriority}
              onChange={(e) => setActPriority(e.target.value as ActivityPriority)}
              aria-label="Priority"
              className="sm:col-span-1 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0F172A] px-1.5 py-1.5 text-xs text-slate-900 dark:text-white"
            >
              <option value="High">High</option>
              <option value="Medium">Med</option>
              <option value="Low">Low</option>
            </select>
            <button
              type="button"
              data-testid="add-activity-btn"
              onClick={handleAddActivity}
              disabled={!actName.trim()}
              className="sm:col-span-1 inline-flex items-center justify-center rounded-lg bg-[#004AC6] hover:bg-[#003CA3] disabled:opacity-45 text-white px-2.5 py-1.5 text-xs font-semibold transition-colors"
              aria-label="Add activity"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          {activities.length > 0 && (
            <div className="space-y-1.5" data-testid="added-activities-list">
              {activities.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0F172A] px-3 py-2 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold text-slate-900 dark:text-white">{item.name}</span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {item.durationMinutes} min · {item.preferredTime} · {item.priority}
                      </span>
                    </div>
                    {item.description && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{item.description}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveActivity(item.id)}
                    aria-label={`Remove ${item.name}`}
                    className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <label className="block">
            <span className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {hi ? 'रिवीज़न ब्लॉक (मिनट)' : 'Revision Block (min)'}
            </span>
            <input
              type="number"
              min={15}
              max={180}
              value={form.revisionMinutes}
              onChange={(e) => setForm((prev) => ({ ...prev, revisionMinutes: Number(e.target.value) || 30 }))}
              className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#FAF8FF] dark:bg-[#091120] px-3 py-2 text-xs tabular-nums"
            />
          </label>
          <label className="block">
            <span className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {hi ? 'व्यायाम / दौड़ / ब्रेक (मिनट)' : 'Exercise / Running (min)'}
            </span>
            <input
              type="number"
              min={0}
              max={120}
              value={form.exerciseMinutes}
              onChange={(e) => setForm((prev) => ({ ...prev, exerciseMinutes: Number(e.target.value) || 0 }))}
              className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#FAF8FF] dark:bg-[#091120] px-3 py-2 text-xs tabular-nums"
            />
          </label>
          <label className="block sm:col-span-2">
            <span className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {hi ? 'विषय (कॉमा से अलग करें)' : 'Subjects (comma-separated)'}
            </span>
            <input
              type="text"
              value={form.subjects}
              onChange={(e) => setForm((prev) => ({ ...prev, subjects: e.target.value }))}
              placeholder="e.g. Math, Physics, English, Coding"
              className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#FAF8FF] dark:bg-[#091120] px-3 py-2 text-xs"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <label className="block sm:col-span-2">
            <span className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {hi
                ? 'लक्ष्य परीक्षा / अध्याय / असाइनमेंट प्राथमिकताएँ'
                : 'Target Exam / Chapter / Assignment Priorities'}
            </span>
            <input
              type="text"
              value={form.priorities}
              onChange={(e) => setForm((prev) => ({ ...prev, priorities: e.target.value }))}
              placeholder={hi ? 'जैसे: यूनिट टेस्ट, चैप्टर 4 असाइनमेंट, रिवीज़न' : 'e.g. Unit test revision, Chapter 4 assignment'}
              className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#FAF8FF] dark:bg-[#091120] px-3 py-2 text-xs"
            />
          </label>
          <button
            type="submit"
            data-testid="build-timetable-btn"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#004AC6] hover:bg-[#003CA3] text-white px-4 py-2.5 text-xs font-bold shadow-sm transition-colors"
          >
            <Sparkles className="h-4 w-4" />
            <span>{hi ? 'टाइमटेबल बनाएँ' : 'Generate Timetable'}</span>
          </button>
        </div>
      </form>

      {/* Output */}
      {!plan ? (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] dark:border-slate-700 bg-white/70 dark:bg-[#0D1526]/70 py-12 px-6 text-center space-y-2">
          <div className="mx-auto h-11 w-11 rounded-2xl bg-[#EBF2FF] dark:bg-blue-500/15 text-[#004AC6] dark:text-[#60A5FA] flex items-center justify-center">
            <CalendarCheck2 className="h-6 w-6" />
          </div>
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            {hi
              ? 'अपनी दिनचर्या भरें और तुरंत टकराव-रहित टाइमटेबल पाएँ'
              : 'Fill your routine above to generate a conflict-free timetable instantly'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Includes Daily Timetable, Weekly Checklist, Buffer/Revision slots, meals, hydration & sleep targets.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Header & Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg text-slate-900 dark:text-white">{plan.title}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {plan.dailyBlocks.length} time blocks · {doneTasks}/{totalTasks} weekly tasks completed
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleRegenerate}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0F172A] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-[#EFF4FF]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{hi ? 'पुनः बनाएँ' : 'Regenerate'}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0F172A] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-[#EFF4FF]"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? (hi ? 'कॉपी हुआ' : 'Copied') : hi ? 'कॉपी' : 'Copy'}</span>
              </button>
              <button
                type="button"
                onClick={handleExportTxt}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#004AC6] hover:bg-[#003CA3] text-white px-3 py-1.5 text-xs font-semibold"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{hi ? 'एक्सपोर्ट (.txt)' : 'Export'}</span>
              </button>
            </div>
          </div>

          {/* Hydration & Sleep summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl border border-sky-200/80 dark:border-sky-500/30 bg-sky-50/70 dark:bg-sky-950/20 px-4 py-3 flex items-start gap-2.5 text-xs text-sky-900 dark:text-sky-200">
              <Droplets className="h-4 w-4 text-sky-600 shrink-0 mt-0.5" />
              <span>{plan.hydrationNote}</span>
            </div>
            <div className="rounded-xl border border-purple-200/80 dark:border-purple-500/30 bg-purple-50/70 dark:bg-purple-950/20 px-4 py-3 flex items-start gap-2.5 text-xs text-purple-900 dark:text-purple-200">
              <Moon className="h-4 w-4 text-purple-600 shrink-0 mt-0.5" />
              <span>{plan.sleepNote}</span>
            </div>
          </div>

          {/* Daily Timetable */}
          <div className="rounded-2xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0F172A] overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E4E7F5] dark:border-slate-800 text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#004AC6]" />
              <span>{hi ? 'दैनिक टाइमटेबल (टकराव-रहित)' : 'Conflict-Free Daily Timetable'}</span>
            </div>
            <div className="divide-y divide-[#EEF2FA] dark:divide-slate-800/80">
              {plan.dailyBlocks.map((b) => (
                <div key={b.id} className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 px-4 py-3">
                  <div className="text-xs font-semibold tabular-nums text-[#004AC6] dark:text-[#93C5FD] sm:w-40 shrink-0">
                    {b.startLabel} – {b.endLabel}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-slate-900 dark:text-white">{b.title}</span>
                      <span
                        className={`rounded-md border px-1.5 py-0.5 text-[10px] font-medium capitalize ${
                          CATEGORY_BADGE[b.category] || CATEGORY_BADGE.buffer
                        }`}
                      >
                        {b.category}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">{b.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Buffer & Revision Slots */}
          <div className="rounded-2xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0F172A] p-4 space-y-2">
            <h4 className="text-xs font-bold text-slate-900 dark:text-white">
              {hi ? 'बफ़र और पुनरावृत्ति स्लॉट' : 'Buffer & Revision Slots'}
            </h4>
            <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
              {plan.bufferSlots.map((slot, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
                  <span>{slot}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Weekly Checklist */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-bold text-slate-900 dark:text-white">
              {hi ? 'साप्ताहिक चेकलिस्ट (7 दिन)' : 'Weekly Checklist (7 Days)'}
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {plan.weeklyChecklist.map((day, dayIdx) => (
                <div
                  key={day.day}
                  className="rounded-2xl border border-[#E4E7F5] dark:border-slate-800 bg-white dark:bg-[#0F172A] p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">{day.day}</span>
                    <span className="text-[10px] font-medium text-[#004AC6] dark:text-[#93C5FD] truncate">
                      {day.focusSubject}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {day.tasks.map((task) => (
                      <label
                        key={task.id}
                        className="flex items-start gap-2 text-[11px] text-slate-700 dark:text-slate-300 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={task.done}
                          onChange={() => toggleChecklistTask(dayIdx, task.id)}
                          className="mt-0.5 rounded border-slate-300 text-[#004AC6]"
                        />
                        <span className={task.done ? 'line-through opacity-60' : ''}>{task.text}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <p className="text-center text-[11px] text-slate-500 dark:text-slate-400">
            {getStudyAidDisclaimer(effectiveMedium)}
          </p>
        </div>
      )}
    </div>
  );
}
