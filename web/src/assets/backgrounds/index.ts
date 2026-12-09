import kickBg from './kick-bg.jpg';

export const BACKGROUNDS = {
  kick: kickBg,
} as const;

export type BackgroundKey = keyof typeof BACKGROUNDS;
