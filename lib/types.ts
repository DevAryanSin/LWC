export type Milestone = 1 | 2;

export interface Participant {
  name: string;
  email: string;
  accessCode: string;
  milestone: Milestone;
  skillBadges: number;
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
