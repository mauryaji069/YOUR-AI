import type {
  GeneratedVideoOutput,
  TranscriptSegment,
  VideoAnalysisResult,
  VideoEduSettings,
  VideoOutputId,
} from './videoParser';
import type {
  StructuredLectureAnalysis,
  StudyGeneratedOutput,
  StudyMaterialId,
  TopicModeInput,
} from './studyCatalog';

export interface SavedLectureProject {
  id: string;
  videoKey: string;
  sourceUrl: string;
  title: string;
  channelName: string;
  thumbnailUrl: string | null;
  transcriptSegments: TranscriptSegment[];
  analysis: VideoAnalysisResult;
  structuredAnalysis?: StructuredLectureAnalysis | null;
  sourceMode?: 'lecture' | 'topic';
  topicInput?: TopicModeInput | null;
  outputs: Partial<Record<VideoOutputId, GeneratedVideoOutput>>;
  studyOutputs?: Partial<Record<StudyMaterialId, StudyGeneratedOutput>>;
  settings: VideoEduSettings;
  createdAt: number;
  updatedAt: number;
}

function keyForUser(uid: string | null): string {
  const safe = (uid || 'guest').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  return `yourai_saved_lectures_${safe}`;
}

export function loadSavedLectures(uid: string | null): SavedLectureProject[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(keyForUser(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLectureProject(
  uid: string | null,
  project: SavedLectureProject
): SavedLectureProject[] {
  const existing = loadSavedLectures(uid).filter((p) => p.id !== project.id);
  const next = [project, ...existing].slice(0, 20);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(keyForUser(uid), JSON.stringify(next));
    }
  } catch {
    // handle localStorage quota safely by trimming transcript size if needed
    try {
      const compact = next.map((p) => ({
        ...p,
        transcriptSegments: p.transcriptSegments.slice(0, 250),
      }));
      localStorage.setItem(keyForUser(uid), JSON.stringify(compact));
      return compact;
    } catch {
      // ignore
    }
  }
  return next;
}

export function deleteLectureProject(uid: string | null, id: string): SavedLectureProject[] {
  const next = loadSavedLectures(uid).filter((p) => p.id !== id);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(keyForUser(uid), JSON.stringify(next));
    }
  } catch {
    // ignore
  }
  return next;
}
