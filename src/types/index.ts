import type { SessionTypeId } from '../utils/sessionTypes';

export interface Session {
  id: string;
  startTime: string;
  type?: SessionTypeId;
  endTime?: string | null;
  preSessionData: PreSessionData;
  postSessionNotes?: string;
  postSessionReview?: PostSessionReview;
  duration?: number; // in minutes
  problems: SessionProblem[];
}

export interface PostSessionReview {
  rpe: number | null; // 1-10
  energyAfter: number | null; // 1-10
  accomplishments: string[];
  workOn: string[];
  achievedGoals: number[]; // indexes into preSessionData.goals
}

export interface PreSessionData {
  sleepQuality?: number;
  energyLevel?: number;
  fingerSoreness?: number;
  motivation?: number;
  restDays?: number;
  nutrition?: 'poor' | 'moderate' | 'good';
  stress?: 'low' | 'medium' | 'high';
  goals: string[];
  additionalNotes: string;
}

export interface SessionProblem {
  id: string;
  name: string;
  frenchGrade: string;
  colorGrade: string;
  attempts: Attempt[];
  flash?: boolean; // Completed on first attempt
  send?: boolean; // Completed after multiple attempts
  sessionId: string;
  projectId?: string;
  createdAt: string;
}

type ProjectStatus = 'wishlist' | 'projecting' | 'sent' | 'shelved';

export interface Project {
  id: string;
  name: string;
  frenchGrade: string;
  colorGrade: string;
  status: ProjectStatus;
  gym?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

type StrengthProtocol = 'max-hang-5s';
type Grip = 'half-crimp' | 'open' | 'full-crimp';
type Hands = 'two' | 'one-left' | 'one-right';

export interface StrengthTest {
  id: string;
  testedAt: string;
  protocol: StrengthProtocol;
  edgeMm: number;
  grip: Grip;
  bodyweightKg: number;
  /** Negative means assisted. */
  addedKg: number;
  hands: Hands;
  notes?: string;
}

export enum AttemptType {
  ATTEMPT = 'attempt',
  FLASH = 'flash',
  SEND = 'send',
}

export interface Attempt {
  id: string;
  problemId: string;
  sessionId: string;
  timestamp: string;
  type: AttemptType;
  notes?: string;
}

export interface IntervalWorkout {
  id: string;
  name: string;
  workSeconds: number;
  restSeconds: number;
  intervals: number;
  muted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface IntervalRun {
  id: string;
  workoutId: string;
  workoutName: string;
  workSeconds: number;
  restSeconds: number;
  intervals: number;
  completedIntervals: number;
  startedAt: string;
  completedAt?: string;
  status: 'completed' | 'aborted';
  notes?: string;
}
