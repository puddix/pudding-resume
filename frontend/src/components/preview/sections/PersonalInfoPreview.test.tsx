import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_THEME } from '../../../types/resume';
import { createEmptyResumeData } from '../../../utils/resumeDraft';
import { PhotoInteractionProvider } from '../PhotoInteractionContext';
import {
  calculateOpenHeaderCompaction,
  calculatePersonalHeaderCompaction,
  PersonalInfoPreview,
} from './PersonalInfoPreview';

const mockedResume = vi.hoisted(() => ({
  data: null as unknown,
  theme: null as unknown,
  uiDispatch: vi.fn(),
}));

vi.mock('react-i18next', async (importOriginal) => ({
  ...await importOriginal<typeof import('react-i18next')>(),
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'zh-CN' },
  }),
}));

vi.mock('../../../context/ResumeContext', () => ({
  useResume: () => ({ data: mockedResume.data }),
  useAppUI: () => ({
    ui: {
      theme: mockedResume.theme,
      isSecondaryEditorOpen: false,
    },
    uiDispatch: mockedResume.uiDispatch,
  }),
}));

describe('PersonalInfoPreview', () => {
  beforeEach(() => {
    mockedResume.data = createEmptyResumeData();
    mockedResume.theme = DEFAULT_THEME;
    mockedResume.uiDispatch.mockClear();
  });

  const setFieldDisplayMode = (fieldDisplayMode: 'icon' | 'text' | 'none') => {
    mockedResume.theme = {
      ...(mockedResume.theme as typeof DEFAULT_THEME),
      personalHeader: {
        ...(mockedResume.theme as typeof DEFAULT_THEME).personalHeader,
        fieldDisplayMode,
      },
    };
  };

  it('does not render placeholder name or photo for an empty resume', () => {
    const { container } = render(<PersonalInfoPreview />);
    const placeholder = container.querySelector('[data-photo-placeholder="true"]');

    expect(placeholder).toBeNull();
    expect(screen.queryByText('placeholder.previewName')).toBeNull();
    expect(screen.queryByText('photo.upload')).toBeNull();
  });

  it('removes the entire photo area when the configured image is missing', () => {
    const data = createEmptyResumeData();
    mockedResume.data = {
      ...data,
      personalInfo: {
        ...data.personalInfo,
        fullName: 'Pudding',
        photoUrl: '/images/avatar.jpg',
      },
    };

    const { container } = render(<PersonalInfoPreview />);
    fireEvent.error(screen.getByRole('img', { name: 'photo.alt' }));

    expect(container.querySelector('.personal-photo')).toBeNull();
  });

  it('prevents portrait dragging in every layout', () => {
    const data = createEmptyResumeData();
    mockedResume.data = {
      ...data,
      personalInfo: {
        ...data.personalInfo,
        photoUrl: '/images/avatar.jpg',
      },
    };

    const portrait = render(<PersonalInfoPreview />).getByRole('img', { name: 'photo.alt' });
    const dragStart = new Event('dragstart', { bubbles: true, cancelable: true });

    expect(portrait.getAttribute('draggable')).toBe('false');
    expect(portrait.dispatchEvent(dragStart)).toBe(false);
    expect(dragStart.defaultPrevented).toBe(true);
  });

  it('promotes an uploaded portrait before selection so clicking cannot reflow content', () => {
    const data = createEmptyResumeData();
    mockedResume.data = {
      ...data,
      personalInfo: {
        ...data.personalInfo,
        photoUrl: '/images/avatar.jpg',
      },
    };

    render(
      <PhotoInteractionProvider
        enabled
        selected={false}
        onSelect={vi.fn()}
        onDeselect={vi.fn()}
      >
        <div className="resume-paper">
          <PersonalInfoPreview />
        </div>
      </PhotoInteractionProvider>,
    );

    expect(mockedResume.uiDispatch).toHaveBeenCalledWith({
      type: 'SET_PERSONAL_HEADER',
      payload: {
        photoPlacement: 'floating',
        photoPosition: { x: 0, y: 0, pageIndex: 0, layoutId: 'skyveil' },
      },
    });
  });

  it.each([
    'skyveil',
    'cyanblu',
    'ordrin',
    'left-sidebar-two-column',
    'centerline',
    'classic-horizontal',
    'blueprint-icons',
    'monochrome-rings',
    'teal-ribbon-wave',
    'blue-banner-icons',
    'azure-sidebar',
  ])('removes a floating portrait from the %s personal-info flow', (layoutId) => {
    const data = createEmptyResumeData();
    mockedResume.data = {
      ...data,
      personalInfo: {
        ...data.personalInfo,
        photoUrl: '/images/avatar.jpg',
      },
    };
    mockedResume.theme = {
      ...DEFAULT_THEME,
      layoutId,
      personalHeader: {
        ...DEFAULT_THEME.personalHeader,
        photoPlacement: 'floating',
        photoPosition: { x: 620, y: 60, pageIndex: 0, layoutId },
      },
    };

    const { container } = render(<PersonalInfoPreview />);

    expect(container.querySelector('.personal-photo')).toBeNull();
    expect(container.querySelector('[data-page-section="personal"]')?.classList)
      .not.toContain('personal-header-compact');
    expect(container.querySelector('[data-page-section="personal"]')?.classList)
      .toContain('personal-photo-floating');
  });

  it.each([
    ['left-sidebar-two-column', '.left-sidebar-two-column-photo'],
    ['azure-sidebar', '.azure-sidebar-photo'],
  ])('preserves the original portrait slot in the %s layout', (layoutId, slotSelector) => {
    const data = createEmptyResumeData();
    mockedResume.data = {
      ...data,
      personalInfo: {
        ...data.personalInfo,
        photoUrl: '/images/avatar.jpg',
      },
    };
    mockedResume.theme = {
      ...DEFAULT_THEME,
      layoutId,
      personalHeader: {
        ...DEFAULT_THEME.personalHeader,
        photoStyle: { width: 110, height: 147, borderRadius: 8 },
        photoStyleCustomized: true,
        photoPlacement: 'floating',
        photoPosition: { x: 24, y: 60, pageIndex: 0, layoutId },
      },
    };

    const { container } = render(<PersonalInfoPreview />);
    const slot = container.querySelector<HTMLElement>(slotSelector);

    expect(slot?.dataset.floatingPhotoSlot).toBe('true');
    expect(slot?.style.height).toBe('147px');
    expect(slot?.querySelector('.personal-photo')).toBeNull();
  });

  it('renders values separated by pipes in none mode', () => {
    const data = createEmptyResumeData();
    setFieldDisplayMode('none');
    mockedResume.data = {
      ...data,
      personalInfo: {
        ...data.personalInfo,
        phone: '13888888888',
        email: 'pudding@example.com',
        jobSearchStatus: '随时到岗',
        targetRole: '前端工程师',
      },
    };

    const { container } = render(<PersonalInfoPreview />);

    expect(container.querySelectorAll('.personal-contact-separator')).toHaveLength(2);
    expect(container.querySelectorAll('.personal-contact-value')).toHaveLength(4);
    expect(container.querySelector('svg')).toBeNull();
  });

  it.each(['left-sidebar-two-column', 'azure-sidebar'])(
    'does not add pipe separators to the %s sidebar layout',
    (layoutId) => {
      const data = createEmptyResumeData();
      mockedResume.theme = { ...DEFAULT_THEME, layoutId };
      setFieldDisplayMode('none');
      mockedResume.data = {
        ...data,
        personalInfo: {
          ...data.personalInfo,
          phone: '13888888888',
          email: 'pudding@example.com',
          preferredLocation: '深圳',
        },
      };

      const { container } = render(<PersonalInfoPreview />);

      expect(container.querySelector('.personal-contact-separator')).toBeNull();
      expect(container.textContent).not.toContain('|');
      expect(container.querySelector('svg')).toBeNull();
    },
  );

  it.each([
    'classic-horizontal',
    'blueprint-icons',
    'monochrome-rings',
    'teal-ribbon-wave',
    'blue-banner-icons',
  ])('renders field icons in icon mode for the %s layout', (layoutId) => {
    const data = createEmptyResumeData();
    mockedResume.theme = { ...DEFAULT_THEME, layoutId };
    setFieldDisplayMode('icon');
    mockedResume.data = {
      ...data,
      personalInfo: {
        ...data.personalInfo,
        phone: '13888888888',
      },
    };

    const { container } = render(<PersonalInfoPreview />);

    expect(container.querySelector('[data-page-section="personal"] svg')).not.toBeNull();
  });

  it('uses a compact Tailwind bottom margin on the personal section', () => {
    mockedResume.theme = { ...DEFAULT_THEME, layoutId: 'cyanblu' };

    const { container } = render(<PersonalInfoPreview />);
    const personalSection = container.querySelector('[data-page-section="personal"]');

    expect(personalSection?.classList.contains('mb-2')).toBe(true);
    expect(personalSection?.classList.contains('mb-6')).toBe(false);
  });

  it('enables portrait/header compaction only for layouts that declare a strategy', () => {
    const data = createEmptyResumeData();
    mockedResume.data = {
      ...data,
      personalInfo: {
        ...data.personalInfo,
        photoUrl: '/images/avatar.jpg',
      },
    };

    mockedResume.theme = { ...DEFAULT_THEME, layoutId: 'skyveil' };
    const { container, rerender } = render(<PersonalInfoPreview />);
    expect(container.querySelector('[data-page-section="personal"]')?.classList)
      .toContain('personal-header-compaction-raise-photo');

    mockedResume.theme = { ...DEFAULT_THEME, layoutId: 'ordrin' };
    rerender(<PersonalInfoPreview />);
    expect(container.querySelector('[data-page-section="personal"]')?.classList)
      .toContain('personal-header-compaction-overlap-section-header');

    mockedResume.theme = { ...DEFAULT_THEME, layoutId: 'cyanblu' };
    rerender(<PersonalInfoPreview />);
    expect(container.querySelector('[data-page-section="personal"]')?.classList)
      .toContain('personal-header-compaction-overlap-section-header');

    mockedResume.theme = { ...DEFAULT_THEME, layoutId: 'classic-horizontal' };
    rerender(<PersonalInfoPreview />);
    expect(container.querySelector('[data-page-section="personal"]')?.classList)
      .toContain('personal-header-compaction-overlap-section-header');

    mockedResume.theme = { ...DEFAULT_THEME, layoutId: 'centerline' };
    rerender(<PersonalInfoPreview />);
    expect(container.querySelector('[data-page-section="personal"]')?.classList)
      .not.toContain('personal-header-compact');
  });

  it('keeps compaction active and adds the selected spacing after its safe base gap', () => {
    const data = createEmptyResumeData();
    mockedResume.data = {
      ...data,
      personalInfo: { ...data.personalInfo, photoUrl: '/images/avatar.jpg' },
    };
    mockedResume.theme = {
      ...DEFAULT_THEME,
      layoutId: 'skyveil',
      typography: { ...DEFAULT_THEME.typography, sectionTitleMarginTop: -2 },
    };

    const { container } = render(<PersonalInfoPreview />);
    const personalSection = container.querySelector<HTMLElement>('[data-page-section="personal"]');
    expect(personalSection?.classList).toContain('personal-header-compact');
    // Skyveil's displayed value is 18px (20px base plus the stored -2px adjustment).
    expect(personalSection?.style.getPropertyValue('--personal-section-gap')).toBe('26px');
  });

  it('keeps 0px below personal text and every following top-margin step responsive', () => {
    const data = createEmptyResumeData();
    mockedResume.data = {
      ...data,
      personalInfo: { ...data.personalInfo, photoUrl: '/images/avatar.jpg' },
    };
    mockedResume.theme = {
      ...DEFAULT_THEME,
      layoutId: 'ordrin',
      // Ordrin displays 20px as its default, so selecting 0px stores -20.
      typography: { ...DEFAULT_THEME.typography, sectionTitleMarginTop: -20 },
    };

    const { container, rerender } = render(<PersonalInfoPreview />);
    const personalSection = container.querySelector<HTMLElement>('[data-page-section="personal"]');

    expect(personalSection?.style.getPropertyValue('--personal-section-gap')).toBe('8px');

    mockedResume.theme = {
      ...DEFAULT_THEME,
      layoutId: 'ordrin',
      // The next control step displays 2px.
      typography: { ...DEFAULT_THEME.typography, sectionTitleMarginTop: -18 },
    };
    rerender(<PersonalInfoPreview />);

    expect(personalSection?.style.getPropertyValue('--personal-section-gap')).toBe('10px');
  });

  it('calculates compaction from the unused portrait height and caps overlap', () => {
    expect(calculatePersonalHeaderCompaction(160, 124)).toBe(32);
    expect(calculatePersonalHeaderCompaction(160, 124, 24)).toBe(24);
    expect(calculatePersonalHeaderCompaction(120, 124)).toBe(0);
  });

  it('guarantees portrait overlap when the open header has enough safe space', () => {
    const photoHeight = 133;
    const infoHeight = 128;
    const offset = calculateOpenHeaderCompaction(photoHeight, infoHeight, 40);
    const headerTop = Math.max(photoHeight, infoHeight) + 8 - offset;

    expect(photoHeight - headerTop).toBe(12);
  });

  it('renders job target and status icons in the azure sidebar objective block', () => {
    const data = createEmptyResumeData();
    mockedResume.theme = { ...DEFAULT_THEME, layoutId: 'azure-sidebar' };
    setFieldDisplayMode('icon');
    mockedResume.data = {
      ...data,
      personalInfo: {
        ...data.personalInfo,
        targetRole: '前端工程师',
        jobSearchStatus: '随时到岗',
      },
    };

    const { container } = render(<PersonalInfoPreview />);

    expect(container.querySelectorAll('.azure-sidebar-objective svg')).toHaveLength(2);
  });

  it('groups shallow-sidebar contact details and objective like the azure sidebar', () => {
    const data = createEmptyResumeData();
    mockedResume.theme = { ...DEFAULT_THEME, layoutId: 'left-sidebar-two-column' };
    setFieldDisplayMode('icon');
    mockedResume.data = {
      ...data,
      personalInfo: {
        ...data.personalInfo,
        fullName: '布丁',
        phone: '13888888888',
        email: 'pudding@example.com',
        targetRole: '前端工程师',
        jobSearchStatus: '随时到岗',
      },
    };

    const { container } = render(<PersonalInfoPreview />);
    const blocks = container.querySelectorAll('.left-sidebar-two-column-sidebar-block');

    expect(blocks).toHaveLength(2);
    expect(blocks[0]?.querySelector('.left-sidebar-two-column-sidebar-title')?.textContent).toBe('联系方式');
    expect(blocks[1]?.querySelector('.left-sidebar-two-column-sidebar-title')?.textContent).toBe('求职意向');
    expect(blocks[0]?.classList.contains('left-sidebar-two-column-objective-block')).toBe(false);
    expect(blocks[1]?.classList.contains('left-sidebar-two-column-objective-block')).toBe(true);
    expect(blocks[1]?.querySelectorAll('svg')).toHaveLength(2);
    expect(container.querySelector('.left-sidebar-two-column-role')).toBeNull();
    expect(container.querySelector('.left-sidebar-two-column-status')).toBeNull();
  });

  it.each([
    'classic-horizontal',
    'blueprint-icons',
    'monochrome-rings',
    'teal-ribbon-wave',
    'blue-banner-icons',
  ])('renders field labels in text mode for the %s layout', (layoutId) => {
    const data = createEmptyResumeData();
    mockedResume.theme = { ...DEFAULT_THEME, layoutId };
    setFieldDisplayMode('text');
    mockedResume.data = {
      ...data,
      personalInfo: {
        ...data.personalInfo,
        phone: '13888888888',
      },
    };

    const { container } = render(<PersonalInfoPreview />);
    const label = container.querySelector('[data-page-section="personal"] .text-gray-500');

    expect(label).not.toBeNull();
    expect(label?.textContent).toContain(':');
  });

  it('marks none-mode rows for comfortable separator spacing', () => {
    const data = createEmptyResumeData();
    mockedResume.theme = { ...DEFAULT_THEME, layoutId: 'classic-horizontal' };
    setFieldDisplayMode('none');
    mockedResume.data = {
      ...data,
      personalInfo: {
        ...data.personalInfo,
        phone: '13888888888',
        email: 'pudding@example.com',
      },
    };

    const { container } = render(<PersonalInfoPreview />);

    expect(container.querySelector('.personal-contact-row-none')).not.toBeNull();
  });
});
