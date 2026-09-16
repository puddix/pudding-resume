import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EducationPreview } from './EducationPreview';
import { ProjectPreview } from './ProjectPreview';
import { WorkExperiencePreview } from './WorkExperiencePreview';

const title = '很长的标题'.repeat(20);
const subtitle = '很长的副标题'.repeat(20);

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('../../../context/DiagnosisContext', () => ({
  useDiagnosisContext: () => ({ items: [] }),
}));
vi.mock('../../../context/ResumeContext', () => ({
  useAppUI: () => ({ ui: { theme: { entryTitleLayout: 'three-column' } } }),
  useResume: () => ({
    data: {
      projects: [{ id: 'project-1', name: title, role: subtitle, startDate: '', endDate: '' }],
      workExperience: [{ id: 'work-1', company: title, position: subtitle, startDate: '', endDate: '' }],
      education: [{ id: 'education-1', school: title, major: subtitle, startDate: '', endDate: '' }],
      sectionConfig: { titleOverrides: {} },
    },
  }),
}));
vi.mock('../PreviewShared', () => ({
  ActiveSectionWrapper: ({ children }: { children: React.ReactNode }) => <section>{children}</section>,
  SectionHeader: ({ title: label }: { title: string }) => <h2>{label}</h2>,
  useResumeModuleTitles: () => ({ projects: '项目经历', work: '工作经历', education: '教育经历' }),
}));

describe('three-column entry titles', () => {
  afterEach(() => cleanup());

  it.each([
    ['projects', ProjectPreview],
    ['work', WorkExperiencePreview],
    ['education', EducationPreview],
  ])('wraps the long title and subtitle within their columns for %s', (_, Preview) => {
    render(<Preview />);

    for (const field of [screen.getByText(title), screen.getByText(subtitle)]) {
      expect(field.classList.contains('truncate')).toBe(false);
      expect(field.classList.contains('whitespace-normal')).toBe(true);
      expect(field.getAttribute('data-entry-title-wrap')).toBe('true');
    }
    expect(screen.getByText(subtitle).classList.contains('text-center')).toBe(true);
    expect(screen.getByText(title).parentElement?.classList.contains('grid-cols-3')).toBe(true);
  });
});
