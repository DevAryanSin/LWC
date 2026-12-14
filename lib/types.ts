export type Milestone = 1 | 2;

export interface Participant {
  name: string;
  email: string;
  accessCode: string;
  milestone: Milestone;
  skillBadges: number;
}

export interface FullReportParticipant extends Participant {
  id: number;
  originalName: string;
  skillsProfileUrl: string;
  skillsProfileStatus: string;
  developerProfileUrl: string;
  developerProfileStatus: string;
  accessCodeRedeemed: boolean;
  accessCodeRedemptionStatus: string;
  milestoneLabel: string;
  gearDigitalBadges: string;
  skillBadgeNames: string[];
}

export interface ParticipantOverride {
  name?: string;
  accessCodeRedeemed?: boolean;
  cardRedeemed?: boolean;
  cardRedeemedAt?: string;
  signedInCount?: number;
  lastSignedInAt?: string;
  downloadCount?: number;
  lastDownloadedAt?: string;
  lastCustomCardName?: string;
  notes?: string;
  updatedAt?: string;
}

export interface AdminParticipantRecord extends FullReportParticipant {
  isNameEdited: boolean;
  isCodeStatusOverridden: boolean;
  cardRedeemed: boolean;
  cardRedeemedAt: string | null;
  signedInCount: number;
  lastSignedInAt: string | null;
  downloadCount: number;
  lastDownloadedAt: string | null;
  lastCustomCardName: string | null;
  notes: string;
  updatedAt: string | null;
}

export interface AdminStats {
  total: number;
  goldCount: number;
  diamondCount: number;
  accessCodeRedeemedCount: number;
  accessCodeUnredeemedCount: number;
  cardRedeemedCount: number;
  signedInOnlyCount: number;
  notClaimedCount: number;
  gearBadgeCount: number;
  developerProfileIssueCount: number;
  editedNamesCount: number;
}

export interface PhotoCrop {
  /** Zoom multiplier (>= 1), where 1 fits the image to cover the circle. */
  zoom: number;
  /** Horizontal center offset in circle-diameter units. */
  x: number;
  /** Vertical center offset in circle-diameter units. */
  y: number;
}

export interface UploadedPhoto {
  /** Object URL used for the live preview and the card export. */
  url: string;
  fileName: string;
  width: number;
  height: number;
  crop: PhotoCrop;
}
