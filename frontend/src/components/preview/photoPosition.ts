import type { PersonalPhotoPosition } from '../../types/resume';

export interface PhotoSize {
  width: number;
  height: number;
}

export interface PaperSize {
  width: number;
  height: number;
}

export interface PhotoSnapBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export type PhotoHorizontalAlignment = 'left' | 'center' | 'right';
export type PhotoVerticalAlignment = 'top' | 'center' | 'bottom';

export interface PhotoAlignmentGuide {
  position: number;
  alignment: PhotoHorizontalAlignment | PhotoVerticalAlignment;
}

export interface PhotoAlignmentGuides {
  vertical?: PhotoAlignmentGuide;
  horizontal?: PhotoAlignmentGuide;
}

export interface SnappedPhotoPosition {
  position: PersonalPhotoPosition;
  guides: PhotoAlignmentGuides;
}

export type PhotoResizeCorner = 'top-right' | 'bottom-left';

export interface ResizedPhoto {
  position: PersonalPhotoPosition;
  size: PhotoSize;
}

interface SnapCandidate<T extends string> {
  value: number;
  guidePosition: number;
  alignment: T;
}

function findSnapCandidate<T extends string>(
  value: number,
  candidates: SnapCandidate<T>[],
  threshold: number,
): SnapCandidate<T> | undefined {
  if (!Number.isFinite(threshold) || threshold < 0) return undefined;

  let nearest: SnapCandidate<T> | undefined;
  let nearestDistance = Number.POSITIVE_INFINITY;
  candidates.forEach((candidate) => {
    const distance = Math.abs(value - candidate.value);
    if (distance <= threshold && distance < nearestDistance) {
      nearest = candidate;
      nearestDistance = distance;
    }
  });
  return nearest;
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

/**
 * Resizes a portrait from either visible selection handle while keeping the
 * diagonally opposite corner fixed. Pointer movement is projected onto the
 * portrait diagonal so horizontal and vertical movement both contribute to
 * one aspect-ratio-preserving scale value.
 */
export function resizePhotoFromCorner(
  startPosition: PersonalPhotoPosition,
  startSize: PhotoSize,
  clientDeltaX: number,
  clientDeltaY: number,
  scale: number,
  paper: PaperSize,
  corner: PhotoResizeCorner,
  minSize: number,
  maxSize: number,
): ResizedPhoto {
  const safeScale = Number.isFinite(scale) && scale > 0 ? scale : 1;
  const deltaX = clientDeltaX / safeScale;
  const deltaY = clientDeltaY / safeScale;
  const width = Math.max(1, startSize.width);
  const height = Math.max(1, startSize.height);
  const widthDelta = corner === 'top-right' ? deltaX : -deltaX;
  const heightDelta = corner === 'top-right' ? -deltaY : deltaY;
  const diagonalSquared = width * width + height * height;
  const requestedScale = 1 + (widthDelta * width + heightDelta * height) / diagonalSquared;
  const minimumScale = Math.max(minSize / width, minSize / height);
  const sizeLimitScale = Math.min(maxSize / width, maxSize / height);
  const paperLimitScale = corner === 'top-right'
    ? Math.min(
        (paper.width - startPosition.x) / width,
        (startPosition.y + height) / height,
      )
    : Math.min(
        (startPosition.x + width) / width,
        (paper.height - startPosition.y) / height,
      );
  const maximumScale = Math.max(minimumScale, Math.min(sizeLimitScale, paperLimitScale));
  const nextScale = Math.min(maximumScale, Math.max(minimumScale, requestedScale));
  const nextSize = {
    width: Math.round(width * nextScale),
    height: Math.round(height * nextScale),
  };
  const anchorX = corner === 'top-right'
    ? startPosition.x
    : startPosition.x + width;
  const anchorY = corner === 'top-right'
    ? startPosition.y + height
    : startPosition.y;

  return {
    position: clampPhotoPosition(
      {
        ...startPosition,
        x: corner === 'top-right' ? anchorX : anchorX - nextSize.width,
        y: corner === 'top-right' ? anchorY - nextSize.height : anchorY,
      },
      nextSize,
      paper,
    ),
    size: nextSize,
  };
}

/**
 * Snaps the portrait to the configured page-margin bounds or their centre.
 * The threshold and bounds use unscaled paper coordinates.
 */
export function snapPhotoPosition(
  position: PersonalPhotoPosition,
  photo: PhotoSize,
  paper: PaperSize,
  bounds: PhotoSnapBounds,
  threshold: number,
): SnappedPhotoPosition {
  const clamped = clampPhotoPosition(position, photo, paper);
  const left = Math.min(paper.width, Math.max(0, bounds.left));
  const top = Math.min(paper.height, Math.max(0, bounds.top));
  const right = Math.min(paper.width, Math.max(left, bounds.right));
  const bottom = Math.min(paper.height, Math.max(top, bounds.bottom));
  const contentCenterX = (left + right) / 2;
  const contentCenterY = (top + bottom) / 2;
  const horizontalSnap = findSnapCandidate(clamped.x, [
    { value: left, guidePosition: left, alignment: 'left' },
    { value: contentCenterX - photo.width / 2, guidePosition: contentCenterX, alignment: 'center' },
    { value: right - photo.width, guidePosition: right, alignment: 'right' },
  ] satisfies SnapCandidate<PhotoHorizontalAlignment>[], threshold);
  const verticalSnap = findSnapCandidate(clamped.y, [
    { value: top, guidePosition: top, alignment: 'top' },
    { value: contentCenterY - photo.height / 2, guidePosition: contentCenterY, alignment: 'center' },
    { value: bottom - photo.height, guidePosition: bottom, alignment: 'bottom' },
  ] satisfies SnapCandidate<PhotoVerticalAlignment>[], threshold);

  return {
    position: {
      ...clamped,
      x: horizontalSnap ? Math.round(horizontalSnap.value) : clamped.x,
      y: verticalSnap ? Math.round(verticalSnap.value) : clamped.y,
    },
    guides: {
      ...(horizontalSnap ? {
        vertical: {
          position: horizontalSnap.guidePosition,
          alignment: horizontalSnap.alignment,
        },
      } : {}),
      ...(verticalSnap ? {
        horizontal: {
          position: verticalSnap.guidePosition,
          alignment: verticalSnap.alignment,
        },
      } : {}),
    },
  };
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
