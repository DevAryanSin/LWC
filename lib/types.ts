export type Milestone = 1 | 2;

export interface Participant {
  name: string;
  email: string;
  accessCode: string;
  milestone: Milestone;
  skillBadges: number;
}

export interface UploadedPhoto {
  /** Object URL used for the live preview and the card export. */
  url: string;
  fileName: string;
  width: number;
  height: number;
}
