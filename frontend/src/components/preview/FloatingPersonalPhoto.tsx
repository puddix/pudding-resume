import { useEffect,useRef,useState,type PointerEvent as ReactPointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useAppUI,useResume } from '../../context/ResumeContext';
import { resolveLayout,resolvePhotoStyle } from '../../registry/layouts';
import type { PersonalPhotoPosition } from '../../types/resume';
import { resolvePersonalPhotoStyle } from './PreviewShared';
import { usePhotoInteraction } from './PhotoInteractionContext';
import { isActiveFloatingPhoto,movePhotoPosition,paperScale } from './photoPosition';

interface DragStart {
  pointerId: number;
  clientX: number;
  clientY: number;
  position: PersonalPhotoPosition;
  scale: number;
  paperWidth: number;
  paperHeight: number;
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
  const [photoError, setPhotoError] = useState(false);
  const dragStartRef = useRef<DragStart | null>(null);

  const isFloating = isActiveFloatingPhoto(
    layout.id,
    !!layout.supportsFloatingPhoto,
    ui.theme.personalHeader.photoPlacement,
    position,
  );
  const isHidden = data.personalInfo.fieldConfig.hidden.includes('photo');
  const visiblePosition = draftPosition ?? position;

  useEffect(() => {
    setPhotoError(false);
  }, [data.personalInfo.photoUrl]);

  useEffect(() => {
    if (!interaction.enabled) {
      dragStartRef.current = null;
      setDraftPosition(null);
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
  ) => movePhotoPosition(
    start.position,
    event.clientX - start.clientX,
    event.clientY - start.clientY,
    start.scale,
    { width: photoStyle.width, height: photoStyle.height },
    { width: start.paperWidth, height: start.paperHeight },
  );

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!interaction.enabled || event.button !== 0) return;
    event.stopPropagation();
    interaction.select();
    if (!interaction.selected) return;

    const paper = event.currentTarget.closest<HTMLElement>('.resume-paper');
    if (!paper) return;
    event.preventDefault();
    dragStartRef.current = {
      pointerId: event.pointerId,
      clientX: event.clientX,
      clientY: event.clientY,
      position: visiblePosition,
      scale: paperScale(paper),
      paperWidth: paper.offsetWidth,
      paperHeight: paper.offsetHeight,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    if (!start || start.pointerId !== event.pointerId) return;
    event.preventDefault();
    event.stopPropagation();
    setDraftPosition(positionForPointer(event, start));
  };

  const finishDrag = (event: ReactPointerEvent<HTMLDivElement>, commit: boolean) => {
    const start = dragStartRef.current;
    if (!start || start.pointerId !== event.pointerId) return;
    event.preventDefault();
    event.stopPropagation();
    const nextPosition = commit ? positionForPointer(event, start) : null;
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Pointer capture can already be released by the browser.
    }
    dragStartRef.current = null;
    setDraftPosition(null);
    if (nextPosition) {
      uiDispatch({
        type: 'SET_PERSONAL_HEADER',
        payload: { photoPlacement: 'floating', photoPosition: nextPosition },
      });
    }
  };

  const isDragging = draftPosition !== null;

  return (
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
        width: photoStyle.width,
        height: photoStyle.height,
        zIndex: 3,
        cursor: interaction.enabled
          ? isDragging ? 'grabbing' : interaction.selected ? 'grab' : 'pointer'
          : undefined,
        touchAction: interaction.enabled ? 'none' : undefined,
      }}
    >
      <div
        className="personal-photo h-full w-full overflow-hidden"
        style={{ borderRadius: photoStyle.borderRadius }}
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
          <span className="absolute -right-1.5 -top-1.5 h-3 w-3 rounded-full border-2 border-white bg-blue-500" />
          <span className="absolute -bottom-1.5 -left-1.5 h-3 w-3 rounded-full border-2 border-white bg-blue-500" />
        </div>
      )}
    </div>
  );
}
