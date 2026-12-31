import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRoutineSchedule,
  formatMinutesToTime,
  formatRoutineAsText,
  getMediumLockInstruction,
  hasScheduleOverlap,
  mediumToApiName,
  normalizeStudentLevel,
  normalizeStudyMedium,
  STUDENT_LEVELS,
  STUDY_MEDIUMS,
} from './studyScope.ts';

test('STUDENT_LEVELS covers Class 1 to Graduation without board restrictions', () => {
  assert.ok(STUDENT_LEVELS.includes('Class 1–5'));
  assert.ok(STUDENT_LEVELS.includes('Class 11–12'));
  assert.ok(STUDENT_LEVELS.includes('College / UG'));
  assert.ok(STUDENT_LEVELS.includes('Graduation / General'));
  assert.equal(normalizeStudentLevel('CBSE Class 10'), 'Class 9–10');
});

test('medium helpers strictly normalize English, Hindi, and Hinglish', () => {
  assert.equal(normalizeStudyMedium('हिंदी'), 'hi');
  assert.equal(normalizeStudyMedium('Hinglish'), 'hinglish');
  assert.equal(normalizeStudyMedium('English'), 'en');
  assert.equal(mediumToApiName('hi'), 'Hindi');
  assert.equal(mediumToApiName('hinglish'), 'Hinglish');
  assert.match(getMediumLockInstruction('hi'), /Devanagari/i);
  assert.match(getMediumLockInstruction('hinglish'), /Roman/i);
  assert.deepEqual(
    STUDY_MEDIUMS.map((m) => m.id),
    ['en', 'hi']
  );
});

test('buildRoutineSchedule produces a conflict-free Daily Timetable and 7-day checklist', () => {
  const plan = buildRoutineSchedule({
    level: 'College / UG',
    wakeUpTime: '06:00',
    schoolStartTime: '09:00',
    schoolEndTime: '14:00',
    hasSchool: true,
    tuitionStartTime: '16:30',
    tuitionEndTime: '18:00',
    hasTuition: true,
    selfStudyHours: 3,
    revisionMinutes: 45,
    exerciseMinutes: 30,
    sleepHours: 7.5,
    subjects: 'Algorithms, DBMS, Operating Systems',
    priorities: 'Mid-semester exams',
    examDate: '2027-02-15',
    medium: 'en',
  });

  assert.equal(hasScheduleOverlap(plan.dailyBlocks), false, 'Daily timetable must have zero overlaps');
  assert.equal(plan.weeklyChecklist.length, 7);
  assert.ok(plan.bufferSlots.length >= 2);
  assert.ok(plan.dailyBlocks.some((b) => b.category === 'sleep'));
  assert.ok(plan.dailyBlocks.some((b) => b.category === 'study'));
  assert.ok(formatRoutineAsText(plan).includes('DAILY TIMETABLE'));
});

test('buildRoutineSchedule localizes cleanly to Hindi and Hinglish', () => {
  const hiPlan = buildRoutineSchedule({
    level: 'Class 9–10',
    wakeUpTime: '06:00',
    schoolStartTime: '08:00',
    schoolEndTime: '13:30',
    hasSchool: true,
    tuitionStartTime: '16:00',
    tuitionEndTime: '17:30',
    hasTuition: true,
    selfStudyHours: 2.5,
    revisionMinutes: 30,
    exerciseMinutes: 30,
    sleepHours: 8,
    subjects: 'गणित, विज्ञान',
    priorities: '',
    examDate: '',
    medium: 'hi',
  });
  assert.equal(hasScheduleOverlap(hiPlan.dailyBlocks), false);
  assert.match(hiPlan.title, /[\u0900-\u097F]/);
  assert.equal(formatMinutesToTime(360), '6:00 AM');
  assert.equal(formatMinutesToTime(840), '2:00 PM');
});

test('buildRoutineSchedule respects No Tuition and schedules Other Activities without overlap', () => {
  const noTuition = buildRoutineSchedule({
    level: 'Class 9–10',
    wakeUpTime: '06:00',
    schoolStartTime: '08:00',
    schoolEndTime: '13:30',
    hasSchool: true,
    tuitionStartTime: '16:30',
    tuitionEndTime: '18:00',
    hasTuition: false,
    selfStudyHours: 3,
    revisionMinutes: 45,
    exerciseMinutes: 30,
    sleepHours: 8,
    subjects: 'Math, Science',
    priorities: '',
    examDate: '',
    medium: 'en',
    activities: [
      {
        id: 'act1',
        name: 'Content Creation',
        description: 'Script writing, AI image generation and video editing.',
        durationMinutes: 60,
        preferredTime: 'evening',
        priority: 'High',
      },
      {
        id: 'act2',
        name: 'Skill Development',
        description: 'Practice coding exercises.',
        durationMinutes: 45,
        preferredTime: 'night',
        priority: 'Medium',
      },
    ],
  });

  assert.equal(hasScheduleOverlap(noTuition.dailyBlocks), false, 'Schedule with activities must not overlap');
  assert.equal(
    noTuition.dailyBlocks.some((b) => b.category === 'tuition'),
    false,
    'No Tuition must never reserve a tuition slot'
  );
  const ccBlock = noTuition.dailyBlocks.find((b) => b.title === 'Content Creation');
  assert.ok(ccBlock, 'Content Creation activity must be scheduled');
  assert.equal(ccBlock.endMin - ccBlock.startMin, 60);
  assert.match(ccBlock.detail, /Script writing/i);
  assert.ok(
    noTuition.dailyBlocks.some((b) => b.title === 'Skill Development'),
    'Multiple custom activities must be scheduled'
  );
});

