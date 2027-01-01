import { closestCenter,DndContext,DragEndEvent,PointerSensor,TouchSensor,useSensor,useSensors } from '@dnd-kit/core';
import { arrayMove,SortableContext,verticalListSortingStrategy } from '@dnd-kit/sortable';
import { Eye,EyeOff,Image as ImageIcon,Link,RotateCcw,Unlink,X } from 'lucide-react';
import React,{ useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useAppUI,useResume } from '../../../context/ResumeContext';
import { useDismissibleLayer } from '../../../hooks/useDismissibleLayer';
import { getLayoutDefaultPhotoStyle,resolvePhotoStyle } from '../../../registry/layouts';
import {
createCustomPersonalFieldId,
DEFAULT_PERSONAL_FIELD_ORDER,
getPersonalFieldLabels,
isBuiltinPersonalFieldId,
type BuiltinPersonalFieldId,
type PersonalPhotoStyle,
} from '../../../types/resume';
import { useToast } from '../../common/Toast';
import { FieldCard } from '../FieldCard';
import { Camera } from '../../icons';
import {
clampNumber,
DEFAULT_PHOTO_STYLE,
fitPhotoSize,
normalizePersonalFieldOrder,
normalizePhotoStyle,
parseDimensionInput,
PHOTO_ASPECT_OPTIONS,
PHOTO_RADIUS_OPTIONS,
PHOTO_STYLE_LIMITS,
PHOTO_STYLE_PANEL_WIDTH,
PINNED_PERSONAL_FIELD,
type PhotoAspectKey,
} from '../photoStyle';
import { StyledComboInput } from '../StyledInputs';


function PhotoRadiusControl({ value, max, onChange }: {
  value: number;
  max: number;
  onChange: (radius: number) => void;
}) {
  const { t } = useTranslation('editor');
  const [draft, setDraft] = useState<string | null>(null);
  const label = t('photo.cornerRadius');
  const progress = (value - 1) / (max - 1);

  return (
    <div className="mt-4 flex items-center gap-3 text-xs text-[var(--text-secondary)] dark:text-gray-400">
      <label htmlFor="photo-radius">{label}</label>
      <input
        id="photo-radius"
        type="range"
        min={1}
        max={max}
        value={value}
        aria-valuetext={`${value} px`}
        onChange={(event) => onChange(event.target.valueAsNumber)}
        className="photo-radius-slider min-w-0 flex-1"
        style={{ '--fill': `calc(${progress * 100}% + ${7 - progress * 14}px)` } as React.CSSProperties}
      />
      <div className="relative w-16 shrink-0">
        <input
          type="number"
          inputMode="numeric"
          aria-label={label}
          min={1}
          max={max}
          value={draft ?? value}
          onChange={(event) => {
            const { value: text, valueAsNumber } = event.target;
            setDraft(text);
            if (text && Number.isFinite(valueAsNumber)) onChange(clampNumber(valueAsNumber, 1, max));
          }}
          onBlur={() => setDraft(null)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              event.currentTarget.blur();
            }
          }}
          className="photo-size-input h-8 w-full rounded-lg bg-[var(--bg-card-muted)] pl-1 pr-7 text-right text-[13px] tabular-nums text-[var(--text-primary)] outline-none focus:ring-1 focus:ring-[var(--theme-accent)] dark:bg-white/[0.06] dark:text-white/90"
        />
        <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[11px] text-[var(--text-muted)]">px</span>
      </div>
    </div>
  );
}

// Personal Info Editor
export function PersonalInfoEditor() {
  const { t } = useTranslation(['editor', 'resume', 'common']);
  const { data, dispatch } = useResume();
  const { ui, uiDispatch } = useAppUI();
  const { showToast } = useToast();
  const { personalInfo } = data;
  const defaultPhotoStyle = useMemo(
    () => normalizePhotoStyle(getLayoutDefaultPhotoStyle(ui.theme.layoutId)),
    [ui.theme.layoutId],
  );
  const photoStyle = useMemo(() => normalizePhotoStyle(resolvePhotoStyle(
    ui.theme.layoutId,
    ui.theme.personalHeader.photoStyle,
    ui.theme.personalHeader.photoStyleCustomized,
  )), [ui.theme.layoutId, ui.theme.personalHeader.photoStyle, ui.theme.personalHeader.photoStyleCustomized]);
  const [photoStyleOpen, setPhotoStyleOpen] = useState(false);
  const [originalPhotoRatio, setOriginalPhotoRatio] = useState<number | null>(null);
  const [selectedPhotoAspect, setSelectedPhotoAspect] = useState<PhotoAspectKey>('custom');
  const [photoRatioLocked, setPhotoRatioLocked] = useState(true);
  const [photoWidthInput, setPhotoWidthInput] = useState(() => String(photoStyle.width));
  const [photoHeightInput, setPhotoHeightInput] = useState(() => String(photoStyle.height));
  const photoStylePanelRef = useRef<HTMLDivElement>(null);
  const photoStyleTriggerRef = useRef<HTMLButtonElement>(null);
  const [photoStylePanelPos, setPhotoStylePanelPos] = useState<{ top: number; left: number } | null>(null);

  const updatePhotoStylePanelPosition = useCallback(() => {
    if (!photoStyleTriggerRef.current) return;
    if (photoStyleTriggerRef.current.closest('.mobile-editor-shell')) {
      setPhotoStylePanelPos(null);
      return;
    }
    const rect = photoStyleTriggerRef.current.getBoundingClientRect();
    const gap = 10;
    const panelWidth = PHOTO_STYLE_PANEL_WIDTH;
    const estimatedHeight = photoStylePanelRef.current?.offsetHeight ?? 500;
    const viewportPadding = 8;
    const navigationSafeTop = 72;
    const rightLeft = rect.right + gap;
    const belowTop = rect.bottom + gap;
    const canOpenRight = rightLeft + panelWidth <= window.innerWidth - viewportPadding;
    const top = canOpenRight
      ? Math.min(
          Math.max(navigationSafeTop, rect.top - 18),
          Math.max(navigationSafeTop, window.innerHeight - estimatedHeight - viewportPadding),
        )
      : (belowTop + estimatedHeight <= window.innerHeight - viewportPadding
          ? belowTop
          : Math.max(navigationSafeTop, rect.top - gap - estimatedHeight));
    const left = canOpenRight
      ? rightLeft
      : Math.min(
          Math.max(viewportPadding, rect.left),
          Math.max(viewportPadding, window.innerWidth - panelWidth - viewportPadding),
        );
    setPhotoStylePanelPos({ top, left });
  }, []);

  useEffect(() => {
    setPhotoWidthInput(String(photoStyle.width));
  }, [photoStyle.width]);

  useEffect(() => {
    setPhotoHeightInput(String(photoStyle.height));
  }, [photoStyle.height]);

  const applyPhotoStyle = useCallback((nextStyle: Partial<PersonalPhotoStyle>) => {
    uiDispatch({
      type: 'SET_PERSONAL_HEADER',
      payload: {
        photoStyle: normalizePhotoStyle({ ...photoStyle, ...nextStyle }),
        photoStyleCustomized: true,
      },
    });
  }, [photoStyle, uiDispatch]);

  useDismissibleLayer({
    open: photoStyleOpen,
    refs: [photoStylePanelRef, photoStyleTriggerRef],
    onDismiss: () => setPhotoStyleOpen(false),
  });

  useLayoutEffect(() => {
    if (photoStyleOpen) updatePhotoStylePanelPosition();
  }, [photoStyleOpen, photoStyle.borderRadius, updatePhotoStylePanelPosition]);

  useEffect(() => {
    if (!photoStyleOpen) return;
    window.addEventListener('resize', updatePhotoStylePanelPosition);
    window.addEventListener('scroll', updatePhotoStylePanelPosition, true);
    return () => {
      window.removeEventListener('resize', updatePhotoStylePanelPosition);
      window.removeEventListener('scroll', updatePhotoStylePanelPosition, true);
    };
  }, [photoStyleOpen, updatePhotoStylePanelPosition]);

  useEffect(() => {
    if (!personalInfo.photoUrl) {
      setOriginalPhotoRatio(null);
      return;
    }
    const image = new Image();
    image.onload = () => {
      if (image.naturalWidth > 0 && image.naturalHeight > 0) {
        setOriginalPhotoRatio(image.naturalWidth / image.naturalHeight);
      }
    };
    image.onerror = () => setOriginalPhotoRatio(null);
    image.src = personalInfo.photoUrl;
  }, [personalInfo.photoUrl]);

  const updateField = (field: BuiltinPersonalFieldId, value: string) => {
    dispatch({ type: 'SET_PERSONAL_INFO', payload: { [field]: value } });
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const maxSize = 2 * 1024 * 1024; // 2MB
    if (file.size > maxSize) {
      showToast(t('photo.error.fileTooLarge'), 'error');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      dispatch({
        type: 'SET_PERSONAL_INFO',
        payload: { photoUrl: ev.target?.result as string },
      });
    };
    reader.readAsDataURL(file);
  };

  const handlePhotoDelete = () => {
    dispatch({
      type: 'SET_PERSONAL_INFO',
      payload: { photoUrl: '' },
    });
    setPhotoStyleOpen(false);
  };

  const matchesRatio = (ratio: number) =>
    Math.round(photoStyle.width / ratio) === photoStyle.height
    || Math.round(photoStyle.height * ratio) === photoStyle.width;
  const preset = PHOTO_ASPECT_OPTIONS.find(({ ratio }) => matchesRatio(ratio));
  const matchesOriginal = originalPhotoRatio !== null && matchesRatio(originalPhotoRatio);
  const activePhotoAspect = !photoRatioLocked ? 'custom'
    : selectedPhotoAspect === 'original' && matchesOriginal ? 'original'
    : preset?.key ?? (matchesOriginal ? 'original' : 'custom');
  const lockedRatio = activePhotoAspect === 'original' && originalPhotoRatio
    ? originalPhotoRatio : preset?.ratio ?? photoStyle.width / photoStyle.height;
  const activePhotoRadius = photoStyle.borderRadius === 0 ? 'square'
    : photoStyle.borderRadius === PHOTO_STYLE_LIMITS.maxRadius ? 'circle' : 'rounded';
  const maxRoundedRadius = Math.floor(Math.min(photoStyle.width, photoStyle.height) / 2);
  const previewScale = Math.min(120 / photoStyle.width, 80 / photoStyle.height);

  const resizePhoto = (size: Pick<PersonalPhotoStyle, 'width' | 'height'>) => {
    if (size.width === photoStyle.width && size.height === photoStyle.height) return;
    applyPhotoStyle(activePhotoRadius === 'circle' && size.width !== size.height
      ? { ...size, borderRadius: DEFAULT_PHOTO_STYLE.borderRadius }
      : size);
  };

  const changeDimension = (axis: 'width' | 'height', value: string, commit = false) => {
    const setInput = axis === 'width' ? setPhotoWidthInput : setPhotoHeightInput;
    if (!commit) setInput(value);
    if (!value.trim() || !Number.isFinite(Number(value))) {
      if (commit) setInput(String(photoStyle[axis]));
      return;
    }
    if (!commit && Number(value) < PHOTO_STYLE_LIMITS.minSize) return;
    const dimension = parseDimensionInput(value, photoStyle[axis]);
    const size = photoRatioLocked
      ? fitPhotoSize(axis === 'width' ? dimension : dimension * lockedRatio, lockedRatio)
      : { width: photoStyle.width, height: photoStyle.height, [axis]: dimension };
    if (commit) setInput(String(size[axis]));
    resizePhoto(size);
  };

  const applyPhotoAspectRatio = (ratio: number, key: PhotoAspectKey) => {
    setSelectedPhotoAspect(key);
    setPhotoRatioLocked(true);
    resizePhoto(fitPhotoSize(photoStyle.width, ratio));
  };

  const resetPhotoStyle = () => {
    setSelectedPhotoAspect('custom');
    setPhotoRatioLocked(true);
    uiDispatch({
      type: 'SET_PERSONAL_HEADER',
      payload: {
        photoStyle: defaultPhotoStyle,
        photoStyleCustomized: false,
      },
    });
  };

  const isPhotoStyleDefault = !ui.theme.personalHeader.photoStyleCustomized
    && photoStyle.width === defaultPhotoStyle.width
    && photoStyle.height === defaultPhotoStyle.height
    && photoStyle.borderRadius === defaultPhotoStyle.borderRadius;
  const isPhotoSettingsDefault = isPhotoStyleDefault && photoRatioLocked;

  const { fieldConfig } = personalInfo;
  const hiddenFields = fieldConfig.hidden;

  const updateFieldConfig = (partial: Partial<typeof fieldConfig>) => {
    dispatch({ type: 'SET_PERSONAL_INFO', payload: { fieldConfig: { ...fieldConfig, ...partial } } });
  };

  const toggleHidden = (field: string) => {
    const next = hiddenFields.includes(field)
      ? hiddenFields.filter((f) => f !== field)
      : [...hiddenFields, field];
    updateFieldConfig({ hidden: next });
  };

  const fieldOrder = normalizePersonalFieldOrder(fieldConfig.order || DEFAULT_PERSONAL_FIELD_ORDER);
  const fieldLabels = fieldConfig.labelOverrides;
  const defaultFieldLabels = getPersonalFieldLabels();
  const customFields = personalInfo.customFields;
  const customFieldById = new Map(customFields.map((field) => [field.id, field]));
  const getFieldDisplayLabel = (field: string) => (
    isBuiltinPersonalFieldId(field)
      ? (fieldLabels[field]?.trim() || defaultFieldLabels[field] || field)
      : (customFieldById.get(field)?.label || field)
  );

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 100, tolerance: 8 } }),
  );

  const handleFieldDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      if (!over || active.id === over.id) return;
      if (active.id === PINNED_PERSONAL_FIELD || over.id === PINNED_PERSONAL_FIELD) return;

      const oldIndex = fieldOrder.indexOf(active.id as string);
      const newIndex = fieldOrder.indexOf(over.id as string);
      if (oldIndex === -1 || newIndex === -1) return;
      if (newIndex === 0) return;

      const newOrder = normalizePersonalFieldOrder(arrayMove(fieldOrder, oldIndex, newIndex));
      updateFieldConfig({ order: newOrder });
    },
    [fieldOrder, dispatch],
  );

  // 根据 fieldOrder 查找字段数据
  const getFieldValue = (field: string): string => {
    switch (field) {
      case 'fullName': return personalInfo.fullName || '';
      case 'phone': return personalInfo.phone;
      case 'email': return personalInfo.email;
      case 'jobSearchStatus': return personalInfo.jobSearchStatus;
      case 'targetRole': return personalInfo.targetRole;
      case 'preferredLocation': return personalInfo.preferredLocation;
      default: return customFieldById.get(field)?.value || '';
    }
  };

  // 自动生成不重复的自定义字段名
  const handleAddCustomField = () => {
    let index = fieldOrder.length + 1;
    let name = t('resume:field.customFieldName', { index });
    while (customFields.some((field) => field.label === name)) {
      index++;
      name = t('resume:field.customFieldName', { index });
    }
    const id = createCustomPersonalFieldId();
    dispatch({
      type: 'SET_PERSONAL_INFO',
      payload: {
        customFields: [...customFields, { id, label: name, value: '' }],
        fieldConfig: { ...fieldConfig, order: [...fieldOrder, id] },
      },
    });
  };

  // 更换字段图标
  const iconMap = fieldConfig.iconOverrides;
  const handleChangeIcon = (field: string, iconKey: string) => {
    const next = { ...iconMap, [field]: iconKey };
    updateFieldConfig({ iconOverrides: next });
  };

  const handleResetFieldLabel = (field: string) => {
    if (!isBuiltinPersonalFieldId(field) || !fieldLabels[field]) return;
    const nextLabels = { ...fieldLabels };
    delete nextLabels[field];
    updateFieldConfig({ labelOverrides: nextLabels });
  };

  // 重命名字段：内置字段只改显示标签，自定义字段仍改字段 key。
  const handleRenameField = (oldName: string, newName: string): string | void => {
    const nextName = newName.trim();
    const duplicated = fieldOrder.some((field) => (
      field !== oldName && getFieldDisplayLabel(field) === nextName
    ));
    if (duplicated) return t('fieldCard.rename.duplicate');

    if (isBuiltinPersonalFieldId(oldName)) {
      const defaultLabel = defaultFieldLabels[oldName] || oldName;
      const nextLabels = { ...fieldLabels };
      if (nextName === defaultLabel) {
        delete nextLabels[oldName];
      } else {
        nextLabels[oldName] = nextName;
      }
      updateFieldConfig({ labelOverrides: nextLabels });
      return;
    }

    const customField = customFieldById.get(oldName);
    if (!customField || customField.label === nextName) return;
    dispatch({
      type: 'SET_PERSONAL_INFO',
      payload: {
        customFields: customFields.map((field) => (
          field.id === oldName ? { ...field, label: nextName } : field
        )),
      },
    });
  };

  const compactInputClass = 'photo-size-input h-9 w-full rounded-lg bg-[var(--bg-card-muted)] pl-3 pr-8 text-sm text-[var(--text-primary)] tabular-nums outline-none focus:ring-1 focus:ring-[var(--theme-accent)] dark:bg-white/[0.04] dark:text-white/90';
  const optionButtonClass = (active: boolean) => [
    'flex h-8 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-[7px] px-1 text-xs font-medium whitespace-nowrap transition-colors duration-150',
    active
      ? 'bg-white text-[var(--theme-accent)] shadow-[0_1px_3px_rgba(57,42,24,0.12)] dark:bg-white/[0.12]'
      : 'text-[var(--text-secondary)] hover:bg-black/[0.025] hover:text-[var(--text-primary)] dark:text-white/55 dark:hover:bg-white/[0.035] dark:hover:text-white/80',
  ].join(' ');

  return (
    <div className="space-y-4">
      {/* 证件照卡片 */}
      <div className="bg-white rounded-[22px] shadow-sm border border-gray-100 p-2.5 min-w-0">
        <div className="flex items-center gap-1.5 mb-3">
          <span className="text-sm font-medium text-[var(--text-secondary)]">{t('photo.title')}</span>
          <button
            type="button"
            onClick={() => toggleHidden('photo')}
            className={`ml-auto p-0.5 rounded transition-colors ${
              hiddenFields.includes('photo') ? 'text-gray-300 hover:text-[var(--text-muted)]' : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
            }`}
          >
            {hiddenFields.includes('photo') ? (
              <EyeOff className="w-4 h-4" />
            ) : (
              <Eye className="w-4 h-4" />
            )}
          </button>
        </div>
        <div className="grid min-w-0 grid-cols-[88px_minmax(0,1fr)] items-start gap-2.5">
          {personalInfo.photoUrl ? (
            <label htmlFor="photo-upload" className="relative flex-shrink-0 cursor-pointer group/avatar w-[88px] h-[88px] rounded-2xl overflow-hidden bg-[var(--bg-card-muted)]">
              <input id="photo-upload" type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
              <img
                src={personalInfo.photoUrl}
                alt={t('photo.alt')}
                className="w-full h-full object-cover"
                onLoad={(e) => {
                  const image = e.currentTarget;
                  if (image.naturalWidth > 0 && image.naturalHeight > 0) {
                    setOriginalPhotoRatio(image.naturalWidth / image.naturalHeight);
                  }
                }}
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = 'none';
                }}
              />
              <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover/avatar:opacity-100 transition-opacity">
                <Camera className="w-5 h-5 text-white" />
              </div>
            </label>
          ) : (
            <label htmlFor="photo-upload-empty" className="relative flex-shrink-0 cursor-pointer group/avatar">
              <input id="photo-upload-empty" type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
              <div className="w-[88px] h-[88px] rounded-2xl bg-[var(--theme-accent-soft)] border-2 border-dashed border-[var(--border-strong)] flex flex-col items-center justify-center gap-1 text-[var(--theme-accent)] text-xs transition-colors group-hover/avatar:border-[var(--theme-accent)] group-hover/avatar:bg-[var(--bg-hover)]">
                <Camera className="w-5 h-5" />
                <span>{t('photo.upload')}</span>
              </div>
            </label>
          )}
          <div className="flex min-w-0 flex-col gap-1.5 pt-1">
            {personalInfo.photoUrl ? (
              <span className="text-xs text-[var(--text-secondary)]">{t('photo.uploaded')}</span>
            ) : (
              <span className="text-xs text-[var(--text-muted)]">{t('photo.notUploaded')}</span>
            )}
            <span className="break-words text-xs leading-snug text-[var(--text-muted)]">{t('photo.hint')}</span>
            {personalInfo.photoUrl && (
              <div className="flex w-full min-w-0 max-w-full flex-nowrap items-center gap-0.5 overflow-hidden">
                <button
                  ref={photoStyleTriggerRef}
                  type="button"
                  onClick={() => {
                    updatePhotoStylePanelPosition();
                    setPhotoStyleOpen((open) => !open);
                  }}
                  className="min-w-0 truncate px-1.5 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] rounded-lg transition-colors"
                >
                  {t('photo.adjust')}
                </button>
                <button
                  type="button"
                  onClick={handlePhotoDelete}
                  className="min-w-0 shrink-0 truncate px-1.5 py-1.5 text-xs text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                >
                  {t('common:button.delete')}
                </button>
                {photoStyleOpen && createPortal(
                  <div
                    ref={photoStylePanelRef}
                    style={{
                      position: 'fixed',
                      ...(photoStylePanelPos ?? { inset: 0, margin: 'auto', height: 'fit-content' }),
                    }}
                    className="avatar-settings-popover field-more-menu-enter z-[9999] w-[312px] max-w-[calc(100vw-16px)] max-h-[calc(100dvh-80px)] overflow-y-auto rounded-[18px] border border-[var(--border-soft)] bg-[var(--bg-elevated)] shadow-[0_16px_40px_rgba(57,42,24,0.14),0_3px_10px_rgba(57,42,24,0.06)] dark:border-white/[0.08] dark:bg-[rgba(20,24,32,0.72)] dark:shadow-[0_16px_40px_rgba(0,0,0,0.34),0_3px_10px_rgba(0,0,0,0.20)] dark:backdrop-blur-[18px] dark:backdrop-saturate-[1.4]"
                  >
                    <div className="relative border-b border-[var(--border-soft)] px-[18px] py-4 dark:border-white/[0.07]">
                      <h3 className="pr-24 text-base font-semibold leading-5 text-[var(--text-primary)] dark:text-white/90">{t('photo.adjust')}</h3>
                      <button
                        type="button"
                        onClick={resetPhotoStyle}
                        disabled={isPhotoSettingsDefault}
                        className="absolute right-11 top-3 flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] disabled:cursor-default disabled:text-gray-300 disabled:hover:bg-transparent dark:text-white/55 dark:hover:bg-white/[0.06] dark:hover:text-white/80 dark:disabled:text-white/25 dark:disabled:hover:bg-transparent"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        {t('common:button.reset')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setPhotoStyleOpen(false)}
                        aria-label={t('common:close')}
                        className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-secondary)] dark:text-white/45 dark:hover:bg-white/[0.06] dark:hover:text-white/75"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="space-y-4 px-[18px] pb-5 pt-4">
                      <div className="avatar-preview-grid relative flex h-[104px] items-center justify-center overflow-hidden rounded-[13px] border border-[var(--border-soft)] bg-[var(--bg-card-muted)] dark:border-white/[0.07] dark:bg-white/[0.04]">
                        <img
                          src={personalInfo.photoUrl}
                          alt={t('photo.alt')}
                          className="relative z-[1] max-h-20 max-w-[120px] object-cover"
                          style={{
                            width: photoStyle.width * previewScale,
                            height: photoStyle.height * previewScale,
                            borderRadius: activePhotoRadius === 'circle' ? photoStyle.borderRadius : photoStyle.borderRadius * previewScale,
                          }}
                        />
                      </div>

                      <div>
                        <div className="grid grid-cols-[1fr_32px_1fr] items-end gap-1.5">
                          <label htmlFor="photo-width" className="block">
                            <span className="mb-1 block text-[11px] text-[var(--text-muted)]">{t('photo.width')}</span>
                            <div className="relative">
                              <input
                                id="photo-width"
                                type="number"
                                min={PHOTO_STYLE_LIMITS.minSize}
                                max={PHOTO_STYLE_LIMITS.maxSize}
                                value={photoWidthInput}
                                onChange={(e) => changeDimension('width', e.target.value)}
                                onBlur={() => changeDimension('width', photoWidthInput, true)}
                                className={compactInputClass}
                              />
                              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[var(--text-muted)]">px</span>
                            </div>
                          </label>
                          <button
                            type="button"
                            onClick={() => setPhotoRatioLocked((locked) => !locked)}
                            aria-label={t('photo.lockRatio')}
                            aria-pressed={photoRatioLocked}
                            title={t(photoRatioLocked ? 'photo.unlockRatio' : 'photo.lockRatio')}
                            className={`mb-0.5 flex h-8 w-8 items-center justify-center rounded-lg transition-colors hover:bg-[var(--bg-hover)] dark:hover:bg-white/[0.06] ${photoRatioLocked ? 'text-[var(--theme-accent)]' : 'text-[var(--text-muted)]'}`}
                          >
                            {photoRatioLocked ? <Link className="h-3.5 w-3.5" /> : <Unlink className="h-3.5 w-3.5" />}
                          </button>
                          <label htmlFor="photo-height" className="block">
                            <span className="mb-1 block text-[11px] text-[var(--text-muted)]">{t('photo.height')}</span>
                            <div className="relative">
                              <input
                                id="photo-height"
                                type="number"
                                min={PHOTO_STYLE_LIMITS.minSize}
                                max={PHOTO_STYLE_LIMITS.maxSize}
                                value={photoHeightInput}
                                onChange={(e) => changeDimension('height', e.target.value)}
                                onBlur={() => changeDimension('height', photoHeightInput, true)}
                                className={compactInputClass}
                              />
                              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[var(--text-muted)]">px</span>
                            </div>
                          </label>
                        </div>
                      </div>

                      <div>
                        <span className="mb-2 block text-xs font-medium text-[var(--text-secondary)] dark:text-gray-400">{t('photo.aspectRatio')}</span>
                        <div className="flex rounded-[10px] bg-[var(--bg-card-muted)] p-1 dark:bg-white/[0.04]">
                          {PHOTO_ASPECT_OPTIONS.map((option) => (
                            <button
                              key={option.key}
                              type="button"
                              onClick={() => applyPhotoAspectRatio(option.ratio, option.key)}
                              aria-pressed={activePhotoAspect === option.key}
                              className={optionButtonClass(activePhotoAspect === option.key)}
                            >
                              <span
                                aria-hidden
                                className="shrink-0 rounded-[2px] border border-current"
                                style={{ width: option.ratio < 1 ? 10 : 13, height: option.ratio > 1 ? 10 : 13 }}
                              />
                              {option.label}
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => originalPhotoRatio && applyPhotoAspectRatio(originalPhotoRatio, 'original')}
                            disabled={!originalPhotoRatio}
                            aria-pressed={activePhotoAspect === 'original'}
                            title={t('photo.originalRatio')}
                            className={`${optionButtonClass(activePhotoAspect === 'original')} disabled:cursor-not-allowed disabled:opacity-40`}
                          >
                            <ImageIcon size={14} aria-hidden />
                            {t('photo.original')}
                          </button>
                        </div>
                      </div>

                      <div>
                        <span className="mb-2 block text-xs font-medium text-[var(--text-secondary)] dark:text-gray-400">{t('photo.shape')}</span>
                        <div className="flex rounded-[10px] bg-[var(--bg-card-muted)] p-1 dark:bg-white/[0.04]">
                          {PHOTO_RADIUS_OPTIONS.map((option) => (
                            <button
                              key={option.key}
                              type="button"
                              onClick={() => {
                                if (option.key === 'circle') {
                                  setSelectedPhotoAspect('1:1');
                                  setPhotoRatioLocked(true);
                                  applyPhotoStyle({ height: photoStyle.width, borderRadius: option.value });
                                  return;
                                }
                                if (activePhotoRadius !== option.key) applyPhotoStyle({ borderRadius: option.value });
                              }}
                              aria-pressed={activePhotoRadius === option.key}
                              className={optionButtonClass(activePhotoRadius === option.key)}
                            >
                              <span
                                aria-hidden
                                className="h-[13px] w-[13px] shrink-0 border border-current"
                                style={{ borderRadius: option.key === 'rounded' ? 4 : option.value || 1 }}
                              />
                              {t(`photo.radius.${option.key}`)}
                            </button>
                          ))}
                        </div>
                        {activePhotoRadius === 'rounded' && (
                          <PhotoRadiusControl
                            value={Math.min(photoStyle.borderRadius, maxRoundedRadius)}
                            max={maxRoundedRadius}
                            onChange={(borderRadius) => applyPhotoStyle({ borderRadius })}
                          />
                        )}
                      </div>
                    </div>

                  </div>,
                  document.body,
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 可拖拽字段卡片（合并为一个卡片） */}
      <div className="bg-white rounded-[22px] shadow-sm border border-gray-100 p-3">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleFieldDragEnd}
        >
          <SortableContext
            items={fieldOrder}
            strategy={verticalListSortingStrategy}
          >
            <div className="divide-y divide-[var(--border-soft)]/60 -mx-3">
              {fieldOrder.map((field) => {
                const isCustom = !isBuiltinPersonalFieldId(field);
                return (
                  <FieldCard
                    key={field}
                    field={field}
                    displayLabel={getFieldDisplayLabel(field)}
                    value={getFieldValue(field)}
                    onChange={(v) => {
                      if (isCustom) {
                        dispatch({
                          type: 'SET_PERSONAL_INFO',
                          payload: {
                            customFields: customFields.map((item) => (
                              item.id === field ? { ...item, value: v } : item
                            )),
                          },
                        });
                      } else {
                        updateField(field, v);
                      }
                    }}
                    onDelete={isCustom ? (() => {
                      const nextOrder = fieldOrder.filter((f) => f !== field);
                      const nextHidden = hiddenFields.filter((f) => f !== field);
                      const nextIconMap = { ...iconMap };
                      delete nextIconMap[field];
                      dispatch({
                        type: 'SET_PERSONAL_INFO',
                        payload: {
                          customFields: customFields.filter((item) => item.id !== field),
                          fieldConfig: {
                            ...fieldConfig,
                            order: nextOrder,
                            hidden: nextHidden,
                            iconOverrides: nextIconMap,
                          },
                        },
                      });
                    }) : undefined}
                    onRename={handleRenameField}
                    onResetLabel={!isCustom ? () => handleResetFieldLabel(field) : undefined}
                    hasCustomLabel={!isCustom && !!fieldLabels[field]}
                    onChangeIcon={field === 'fullName' ? undefined : handleChangeIcon}
                    iconMap={iconMap}
                    isCustomField={isCustom}
                    hiddenFields={hiddenFields}
                    onToggleHidden={toggleHidden}
                    noCard
                  >
                    {field === 'jobSearchStatus' && !isCustom ? (
                      <StyledComboInput
                        label=""
                        value={personalInfo.jobSearchStatus}
                        onChange={(v) => updateField('jobSearchStatus', v)}
                        options={[t('resume:status.available'), t('resume:status.employed'), t('resume:status.newGraduate')]}
                        placeholder={t('resume:placeholder.jobStatus')}
                        size="md"
                      />
                    ) : null}
                  </FieldCard>
                );
              })}
            </div>
          </SortableContext>
        </DndContext>

        {/* 添加自定义信息 */}
        <div className="border-t border-[var(--border-soft)] mt-1 pt-3">
          <button
            type="button"
            onClick={handleAddCustomField}
            className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs text-[var(--theme-accent)] transition-colors hover:bg-[var(--theme-accent-soft)]"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            {t('personalInfo.addCustomField')}
          </button>
        </div>
      </div>
    </div>
  );
}

