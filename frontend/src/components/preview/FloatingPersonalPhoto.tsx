import { useEffect,useRef,useState,type PointerEvent as ReactPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { PHOTO_STYLE_LIMITS } from '../editor/photoStyle';
import { useAppUI,useResume } from '../../context/ResumeContext';
import { resolveLayout,resolvePhotoStyle } from '../../registry/layouts';
import type { PersonalPhotoPosition } from '../../types/resume';
import { resolvePersonalPhotoStyle } from './PreviewShared';
import { usePhotoInteraction } from './PhotoInteractionContext';
import { MM_TO_PX } from './pagination';
import {
  isActiveFloatingPhoto,
  movePhotoPosition,
  paperScale,
  resizePhotoFromCorner,
  snapPhotoPosition,
  type PhotoAlignmentGuides,
  type PhotoResizeCorner,
  type PhotoSnapBounds,
  type ResizedPhoto,
  type SnappedPhotoPosition,
} from './photoPosition';

const PHOTO_SNAP_DISTANCE_PX = 8;
const GUIDE_EXTENSION_PX = 12;
const GUIDE_COLOR = 'rgba(225, 84, 58, 0.9)';
const GUIDE_DASH_PX = 4;

interface DragStart {
  pointerId: number;
  clientX: number;
  clientY: number;
  position: PersonalPhotoPosition;
  scale: number;
  paperWidth: number;
  paperHeight: number;
  snapBounds: PhotoSnapBounds;
  paper: HTMLElement;
}

interface ResizeStart {
  pointerId: number;
  clientX: number;
  clientY: number;
  position: PersonalPhotoPosition;
  width: number;
  height: number;
  borderRadius: number;
  scale: number;
  paperWidth: number;
  paperHeight: number;
  corner: PhotoResizeCorner;
}

export function FloatingPersonalPhoto({ pageIndex }: { pageIndex: number }) {
  const { t } = useTranslation('resume');
  const { data } = useResume();
  const { ui, uiDispatch } = useAppUI();
  const interaction = usePhotoInteraction();
  const layout = resolveLayout(ui.theme.layoutId);
  const position = ui.theme.personalHeader.photoPosition;
  const photoStyle = resolvePersonalPhotoStyle(resolvePhotoStyle(
    layout.id,
    ui.theme.personalHeader.photoStyle,
    ui.theme.personalHeader.photoStyleCustomized,
  ));
  const [draftPosition, setDraftPosition] = useState<PersonalPhotoPosition | null>(null);
  const [draftResize, setDraftResize] = useState<ResizedPhoto | null>(null);
  const [alignmentGuides, setAlignmentGuides] = useState<PhotoAlignmentGuides>({});
  const [photoError, setPhotoError] = useState(false);
  const dragStartRef = useRef<DragStart | null>(null);
  const resizeStartRef = useRef<ResizeStart | null>(null);

  const isFloating = isActiveFloatingPhoto(
    layout.id,
    !!layout.supportsFloatingPhoto,
    ui.theme.personalHeader.photoPlacement,
    position,
  );
  const isHidden = data.personalInfo.fieldConfig.hidden.includes('photo');
  const visiblePosition = draftResize?.position ?? draftPosition ?? position;
  const visiblePhotoStyle = draftResize
    ? { ...photoStyle, width: draftResize.size.width, height: draftResize.size.height }
    : photoStyle;

  useEffect(() => {
    setPhotoError(false);
  }, [data.personalInfo.photoUrl]);

  useEffect(() => {
    if (!interaction.enabled) {
      dragStartRef.current = null;
      resizeStartRef.current = null;
      setDraftPosition(null);
      setDraftResize(null);
      setAlignmentGuides({});
    }
  }, [interaction.enabled]);

  if (
    pageIndex !== 0
    || !isFloating
    || !visiblePosition
    || !data.personalInfo.photoUrl
    || isHidden
    || photoError
  ) {
    return null;
  }

  const positionForPointer = (
    event: ReactPointerEvent<HTMLDivElement>,
    start: DragStart,
  ): SnappedPhotoPosition => {
    const photoSize = { width: photoStyle.width, height: photoStyle.height };
    const paperSize = { width: start.paperWidth, height: start.paperHeight };
    const movedPosition = movePhotoPosition(
      start.position,
      event.clientX - start.clientX,
      event.clientY - start.clientY,
      start.scale,
      photoSize,
      paperSize,
    );
    return snapPhotoPosition(
      movedPosition,
      photoSize,
      paperSize,
      start.snapBounds,
      PHOTO_SNAP_DISTANCE_PX / start.scale,
    );
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!interaction.enabled || event.button !== 0) return;
    event.stopPropagation();
    interaction.select();
    if (!interaction.selected) return;

    const paper = event.currentTarget.closest<HTMLElement>('.resume-paper');
    if (!paper) return;
    event.preventDefault();
    const pageMargin = Math.max(0, ui.theme.pageMargin * MM_TO_PX);
    const horizontalMargin = Math.min(pageMargin, paper.offsetWidth / 2);
    const verticalMargin = Math.min(pageMargin, paper.offsetHeight / 2);
    let leftInset = horizontalMargin;
    let rightInset = horizontalMargin;
    if (layout.contentMode === 'sidebar') {
      // The two columns span the paper and set their own horizontal text insets.
      const sidebar = paper.querySelector('.left-sidebar-two-column-sidebar');
      const main = paper.querySelector('.left-sidebar-two-column-main');
      if (sidebar && main) {
        const left = parseFloat(getComputedStyle(sidebar).paddingLeft);
        const right = parseFloat(getComputedStyle(main).paddingRight);
        if (Number.isFinite(left)) leftInset = left;
        if (Number.isFinite(right)) rightInset = right;
      }
    }
    dragStartRef.current = {
      pointerId: event.pointerId,
      clientX: event.clientX,
      clientY: event.clientY,
      position: visiblePosition,
      scale: paperScale(paper),
      paperWidth: paper.offsetWidth,
      paperHeight: paper.offsetHeight,
      paper,
      snapBounds: {
        left: leftInset,
        top: verticalMargin,
        right: paper.offsetWidth - rightInset,
        bottom: paper.offsetHeight - verticalMargin,
      },
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    if (!start || start.pointerId !== event.pointerId) return;
    event.preventDefault();
    event.stopPropagation();
    const snapped = positionForPointer(event, start);
    setDraftPosition(snapped.position);
    setAlignmentGuides(snapped.guides);
  };

  const finishDrag = (event: ReactPointerEvent<HTMLDivElement>, commit: boolean) => {
    const start = dragStartRef.current;
    if (!start || start.pointerId !== event.pointerId) return;
    event.preventDefault();
    event.stopPropagation();
    const pointerMoved = event.clientX !== start.clientX || event.clientY !== start.clientY;
    const nextPosition = commit
      ? pointerMoved ? positionForPointer(event, start).position : start.position
      : null;
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Pointer capture can already be released by the browser.
    }
    dragStartRef.current = null;
    setDraftPosition(null);
    setAlignmentGuides({});
    if (nextPosition) {
      uiDispatch({
        type: 'SET_PERSONAL_HEADER',
        payload: { photoPlacement: 'floating', photoPosition: nextPosition },
      });
    }
  };

  const resizeForPointer = (
    event: ReactPointerEvent<HTMLButtonElement>,
    start: ResizeStart,
  ) => resizePhotoFromCorner(
    start.position,
    { width: start.width, height: start.height },
    event.clientX - start.clientX,
    event.clientY - start.clientY,
    start.scale,
    { width: start.paperWidth, height: start.paperHeight },
    start.corner,
    PHOTO_STYLE_LIMITS.minSize,
    PHOTO_STYLE_LIMITS.maxSize,
  );

  const handleResizePointerDown = (
    event: ReactPointerEvent<HTMLButtonElement>,
    corner: PhotoResizeCorner,
  ) => {
    if (!interaction.enabled || !interaction.selected || event.button !== 0) return;
    const paper = event.currentTarget.closest<HTMLElement>('.resume-paper');
    if (!paper) return;
    event.preventDefault();
    event.stopPropagation();
    dragStartRef.current = null;
    resizeStartRef.current = {
      pointerId: event.pointerId,
      clientX: event.clientX,
      clientY: event.clientY,
      position: visiblePosition,
      width: visiblePhotoStyle.width,
      height: visiblePhotoStyle.height,
      borderRadius: visiblePhotoStyle.borderRadius,
      scale: paperScale(paper),
      paperWidth: paper.offsetWidth,
      paperHeight: paper.offsetHeight,
      corner,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleResizePointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const start = resizeStartRef.current;
    if (!start || start.pointerId !== event.pointerId) return;
    event.preventDefault();
    event.stopPropagation();
    setDraftResize(resizeForPointer(event, start));
  };

  const finishResize = (event: ReactPointerEvent<HTMLButtonElement>, commit: boolean) => {
    const start = resizeStartRef.current;
    if (!start || start.pointerId !== event.pointerId) return;
    event.preventDefault();
    event.stopPropagation();
    const pointerMoved = event.clientX !== start.clientX || event.clientY !== start.clientY;
    const next = commit && pointerMoved ? resizeForPointer(event, start) : null;
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Pointer capture can already be released by the browser.
    }
    resizeStartRef.current = null;
    setDraftResize(null);
    if (next) {
      uiDispatch({
        type: 'SET_PERSONAL_HEADER',
        payload: {
          photoPlacement: 'floating',
          photoPosition: next.position,
          photoStyle: {
            width: next.size.width,
            height: next.size.height,
            borderRadius: start.borderRadius,
          },
          photoStyleCustomized: true,
        },
      });
    }
  };

  const isDragging = draftPosition !== null;
  const isResizing = draftResize !== null || resizeStartRef.current !== null;
  const activeDrag = dragStartRef.current;
  const paperRect = activeDrag?.paper.getBoundingClientRect();
  const alignmentGuideLayer = isDragging && activeDrag && paperRect
    ? createPortal(
        <div
          aria-hidden="true"
          data-export-exclude="floating-photo-alignment-guides"
          className="pointer-events-none fixed inset-0"
          style={{ zIndex: 80 }}
        >
          {alignmentGuides.vertical && (
            <div
              data-photo-alignment={alignmentGuides.vertical.alignment}
              className="absolute"
              style={{
                left: paperRect.left
                  + alignmentGuides.vertical.position * activeDrag.scale
                  - 0.5,
                top: paperRect.top - GUIDE_EXTENSION_PX,
                width: 1,
                height: paperRect.height + GUIDE_EXTENSION_PX * 2,
                backgroundImage: `repeating-linear-gradient(to bottom, ${GUIDE_COLOR} 0, ${GUIDE_COLOR} ${GUIDE_DASH_PX}px, transparent ${GUIDE_DASH_PX}px, transparent ${GUIDE_DASH_PX * 2}px)`,
              }}
            />
          )}
          {alignmentGuides.horizontal && (
            <div
              data-photo-alignment={alignmentGuides.horizontal.alignment}
              className="absolute"
              style={{
                left: paperRect.left - GUIDE_EXTENSION_PX,
                top: paperRect.top
                  + alignmentGuides.horizontal.position * activeDrag.scale
                  - 0.5,
                width: paperRect.width + GUIDE_EXTENSION_PX * 2,
                height: 1,
                backgroundImage: `repeating-linear-gradient(to right, ${GUIDE_COLOR} 0, ${GUIDE_COLOR} ${GUIDE_DASH_PX}px, transparent ${GUIDE_DASH_PX}px, transparent ${GUIDE_DASH_PX * 2}px)`,
              }}
            />
          )}
        </div>,
        document.body,
      )
    : null;

  return (
    <>
      {alignmentGuideLayer}
      <div
        data-floating-personal-photo="true"
        data-photo-interactive={interaction.enabled ? 'true' : undefined}
        onClick={(event) => {
          if (!interaction.enabled) return;
          event.stopPropagation();
          interaction.select();
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(event) => finishDrag(event, true)}
        onPointerCancel={(event) => finishDrag(event, false)}
        style={{
          position: 'absolute',
          left: visiblePosition.x,
          top: visiblePosition.y,
          width: visiblePhotoStyle.width,
          height: visiblePhotoStyle.height,
          zIndex: 3,
          cursor: interaction.enabled
            ? isResizing ? 'nesw-resize' : isDragging ? 'grabbing' : interaction.selected ? 'grab' : 'pointer'
            : undefined,
          touchAction: interaction.enabled ? 'none' : undefined,
        }}
      >
        <div
          className="personal-photo h-full w-full overflow-hidden"
          style={{ borderRadius: visiblePhotoStyle.borderRadius }}
        >
          <img
            src={data.personalInfo.photoUrl}
            alt={t('photo.alt')}
            className="h-full w-full object-cover"
            draggable={false}
            onDragStart={(event) => event.preventDefault()}
            onError={() => setPhotoError(true)}
          />
        </div>
        {interaction.enabled && interaction.selected && (
          <div
            data-export-exclude="floating-photo-selection"
            className="pointer-events-none absolute -inset-1 rounded-[10px] border-2 border-blue-500 shadow-[0_0_0_2px_rgba(255,255,255,0.9)]"
          >
            {(['top-right', 'bottom-left'] as const).map((corner) => (
              <button
                key={corner}
                type="button"
                data-photo-resize-handle={corner}
                aria-label={t('photo.resize')}
                title={t('photo.resize')}
                className={`pointer-events-auto absolute h-3 w-3 touch-none rounded-full border-2 border-white bg-blue-500 p-0 shadow-sm ${
                  corner === 'top-right' ? '-right-1.5 -top-1.5' : '-bottom-1.5 -left-1.5'
                }`}
                style={{ cursor: 'nesw-resize' }}
                onClick={(event) => event.stopPropagation()}
                onPointerDown={(event) => handleResizePointerDown(event, corner)}
                onPointerMove={handleResizePointerMove}
                onPointerUp={(event) => finishResize(event, true)}
                onPointerCancel={(event) => finishResize(event, false)}
              />
            ))}
          </div>
        )}
      </div>
    </>
  );
}
