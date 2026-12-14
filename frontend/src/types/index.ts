export type Role = 'ADMIN' | 'TEACHER' | 'STUDENT' | 'USER';
export type UserStatus = 'ACTIVE' | 'INACTIVE';
export type AuthProvider = 'LOCAL' | 'MICROSOFT' | 'BOTH';

export interface User {
  id: string;
  fullName: string;
  email: string;
  role: Role;
  status: UserStatus;
  authProvider: AuthProvider;
  createdAt?: string;
  updatedAt?: string;
}

export interface Trend {
  id: string;
  macroTrendId: string;
  name: string;
  shortName: string | null;
  description: string | null;
  order: number;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface MacroTrend {
  id: string;
  name: string;
  description: string | null;
  order: number;
  isActive: boolean;
  trends: Trend[];
  createdAt?: string;
  updatedAt?: string;
}

export type RoundStatus = 'DRAFT' | 'ACTIVE' | 'CLOSED';
export type ExpertSector =
  | 'PODER'
  | 'COMUNIDAD'
  | 'SABER'
  | 'PRODUCTIVO'
  | 'AMBIENTAL';
export type InvitationStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED';
export type RegnierRating = 'MP' | 'P' | 'D' | 'IP' | 'MIP' | 'SR';
export type ScaleLevel = 'HIGH' | 'MEDIUM' | 'LOW';

export interface RoundSummary {
  id: string;
  title: string;
  objective: string | null;
  startDate: string;
  endDate: string;
  status: RoundStatus;
  createdBy: { id: string; fullName: string };
  counts: {
    macroTrends: number;
    trends: number;
    totalExperts: number;
    completedExperts: number;
  };
}

export interface RoundTrend {
  id: string;
  roundMacroTrendId: string;
  sourceTrendId: string | null;
  name: string;
  shortName: string | null;
  description: string | null;
  order: number;
}

export interface RoundMacroTrend {
  id: string;
  roundId: string;
  sourceMacroTrendId: string | null;
  name: string;
  description: string | null;
  order: number;
  roundTrends: RoundTrend[];
}

export interface ExpertInvitation {
  id: string;
  roundId: string;
  fullName: string;
  email: string;
  sector: ExpertSector;
  position: string | null;
  experience: string | null;
  token: string;
  status: InvitationStatus;
  emailSentAt: string | null;
  completedAt: string | null;
}

export interface RoundDetail {
  id: string;
  title: string;
  objective: string | null;
  startDate: string;
  endDate: string;
  status: RoundStatus;
  createdBy: { id: string; fullName: string; email: string };
  roundMacroTrends: RoundMacroTrend[];
  invitations: ExpertInvitation[];
}

export interface EvaluationResponseItem {
  roundTrendId: string;
  rating: RegnierRating;
  importance: ScaleLevel;
  governability: ScaleLevel;
}
