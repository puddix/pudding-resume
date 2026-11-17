import type { PersonalPhotoPosition } from '../../types/resume';

export interface PhotoSize {
  width: number;
  height: number;
}

export interface PaperSize {
  width: number;
  height: number;
}

/**
 * MVP coordinate model: an unscaled CSS-pixel position on the first A4 page.
 * Keeping this pure lets the pointer interaction and import path share the
 * same boundary behavior.
 */
export function clampPhotoPosition(
  position: PersonalPhotoPosition,
  photo: PhotoSize,
  paper: PaperSize,
): PersonalPhotoPosition {
  const maxX = Math.max(0, paper.width - photo.width);
  const maxY = Math.max(0, paper.height - photo.height);
  return {
    ...position,
    x: Math.round(Math.min(maxX, Math.max(0, position.x))),
    y: Math.round(Math.min(maxY, Math.max(0, position.y))),
    pageIndex: 0,
  };
}

export function paperScale(paper: HTMLElement): number {
  const rect = paper.getBoundingClientRect();
  const scale = paper.offsetWidth > 0 ? rect.width / paper.offsetWidth : 1;
  return Number.isFinite(scale) && scale > 0 ? scale : 1;
}

export function photoPositionFromElement(
  photo: HTMLElement,
  paper: HTMLElement,
  layoutId: string,
): PersonalPhotoPosition {
  const photoRect = photo.getBoundingClientRect();
  const paperRect = paper.getBoundingClientRect();
  const scale = paperScale(paper);
  return clampPhotoPosition(
    {
      x: (photoRect.left - paperRect.left) / scale,
      y: (photoRect.top - paperRect.top) / scale,
      pageIndex: 0,
      layoutId,
    },
    { width: photo.offsetWidth, height: photo.offsetHeight },
    { width: paper.offsetWidth, height: paper.offsetHeight },
  );
}

export function movePhotoPosition(
  start: PersonalPhotoPosition,
  clientDeltaX: number,
  clientDeltaY: number,
  scale: number,
  photo: PhotoSize,
  paper: PaperSize,
): PersonalPhotoPosition {
  const safeScale = Number.isFinite(scale) && scale > 0 ? scale : 1;
  return clampPhotoPosition(
    {
      ...start,
      x: start.x + clientDeltaX / safeScale,
      y: start.y + clientDeltaY / safeScale,
    },
    photo,
    paper,
  );
}

export function isActiveFloatingPhoto(
  layoutId: string,
  supportsFloatingPhoto: boolean,
  placement: 'flow' | 'floating' | undefined,
  position: PersonalPhotoPosition | undefined,
): position is PersonalPhotoPosition {
  return supportsFloatingPhoto
    && placement === 'floating'
    && position?.layoutId === layoutId
    && position.pageIndex === 0;
}
