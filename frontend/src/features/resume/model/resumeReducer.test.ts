import { describe, expect, it } from 'vitest';
import { createEmptyResumeData } from '../../../utils/resumeDraft';
import { createCustomSectionId } from '../../../types/resume';
import { resumeReducer } from './resumeReducer';

describe('resumeReducer', () => {
  it('moves honors with their dates without changing other sections or accepting stale targets', () => {
    const initial = { ...createEmptyResumeData(), honors: [{ id: 'a', name: 'Award A', date: '2024-01' }, { id: 'b', name: 'Award B', date: '2025-02' }] };
    const moved = resumeReducer(initial, { type: 'MOVE_HONOR', payload: { activeId: 'a', overId: 'b' } });
    expect(moved.honors).toEqual([initial.honors[1], initial.honors[0]]);
    expect(moved.education).toBe(initial.education);
    expect(moved.projects).toBe(initial.projects);
    expect(moved.workExperience).toBe(initial.workExperience);
    expect(initial.honors.map((entry) => entry.id)).toEqual(['a', 'b']);
    expect(resumeReducer(moved, { type: 'MOVE_HONOR', payload: { activeId: 'a', overId: 'missing' } })).toBe(moved);
  });

  it('reorders education and projects independently while preserving all entry content', () => {
    const initial = {
      ...createEmptyResumeData(),
      education: ['a', 'b'].map((id) => ({ id, school: id, major: 'Design', degree: 'Bachelor', startDate: '2020-09', endDate: '2024-06', details: `Details ${id}` })),
      projects: ['a', 'b'].map((id) => ({ id, name: id, role: 'Engineer', startDate: '2024-01', endDate: '2025-01', link: `https://example.com/${id}`, description: `Results ${id}` })),
    };
    const educationMoved = resumeReducer(initial, { type: 'MOVE_EDUCATION', payload: { activeId: 'a', overId: 'b' } });
    expect(educationMoved.education).toEqual([initial.education[1], initial.education[0]]);
    expect(educationMoved.projects).toBe(initial.projects);
    const projectMoved = resumeReducer(educationMoved, { type: 'MOVE_PROJECT', payload: { activeId: 'b', overId: 'a' } });
    expect(projectMoved.projects).toEqual([initial.projects[1], initial.projects[0]]);
    expect(projectMoved.education).toBe(educationMoved.education);
    expect(initial.education.map((entry) => entry.id)).toEqual(['a', 'b']);
    expect(initial.projects.map((entry) => entry.id)).toEqual(['a', 'b']);
    expect(resumeReducer(projectMoved, { type: 'MOVE_PROJECT', payload: { activeId: 'missing', overId: 'a' } })).toBe(projectMoved);
    expect(resumeReducer(projectMoved, { type: 'MOVE_EDUCATION', payload: { activeId: 'a', overId: 'missing' } })).toBe(projectMoved);
  });

  it('ignores stale or unchanged work reorder targets without losing entries', () => {
    const initial = createEmptyResumeData();
    const state = { ...initial, workExperience: [{ id: 'work-1', company: 'A', position: '', location: '', startDate: '', endDate: '', description: 'Keep me' }] };
    for (const payload of [
      { activeId: 'work-1', overId: 'missing' },
      { activeId: 'missing', overId: 'work-1' },
      { activeId: 'work-1', overId: 'work-1' },
    ]) {
      expect(resumeReducer(state, { type: 'MOVE_WORK_EXPERIENCE', payload })).toBe(state);
    }
  });

  it('adds, updates and removes education entries without mutating prior state', () => {
    const initial = createEmptyResumeData();
    const education = {
      id: 'education-1',
      school: 'Example University',
      major: 'Computer Science',
      degree: 'Bachelor',
      startDate: '2020-09',
      endDate: '2024-06',
      details: '',
    };

    const added = resumeReducer(initial, { type: 'ADD_EDUCATION', payload: education });
    const updated = resumeReducer(added, {
      type: 'UPDATE_EDUCATION',
      payload: { ...education, degree: 'BSc' },
    });
    const removed = resumeReducer(updated, {
      type: 'DELETE_EDUCATION',
      payload: education.id,
    });

    expect(initial.education).toHaveLength(0);
    expect(added.education).toEqual([education]);
    expect(updated.education[0].degree).toBe('BSc');
    expect(removed.education).toEqual([]);
  });

  it('normalizes legacy array-based rich text while loading data', () => {
    const initial = createEmptyResumeData();
    const loaded = resumeReducer(initial, {
      type: 'LOAD_DATA',
      payload: {
        ...initial,
        skills: ['TypeScript', 'Go'] as unknown as string,
        workExperience: [
          {
            id: 'work-1',
            company: 'Example',
            position: 'Engineer',
            location: 'Remote',
            startDate: '2024-01',
            endDate: '',
            highlights: ['Built features', 'Improved quality'] as unknown as string,
          },
        ] as unknown as typeof initial.workExperience,
      },
    });

    expect(loaded.skills).toBe('1. TypeScript\n2. Go');
    expect(loaded.workExperience[0].description).toBe(
      '1. Built features\n2. Improved quality',
    );
  });

  it('removes legacy presentation settings from personal content while loading', () => {
    const initial = createEmptyResumeData();
    const legacyPersonalInfo = {
      ...initial.personalInfo,
      displayMode: 'text',
      photoLayout: 'right',
      photoLayoutCustomized: true,
      photoStyle: { width: 90, height: 120, borderRadius: 8 },
      photoStyleCustomized: true,
    };
    const loaded = resumeReducer(initial, {
      type: 'LOAD_DATA',
      payload: {
        ...initial,
        personalInfo: legacyPersonalInfo,
      } as typeof initial,
    });

    const personalInfo = loaded.personalInfo as typeof loaded.personalInfo & Record<string, unknown>;
    expect(personalInfo.displayMode).toBeUndefined();
    expect(personalInfo.photoLayout).toBeUndefined();
    expect(personalInfo.photoLayoutCustomized).toBeUndefined();
    expect(personalInfo.photoStyle).toBeUndefined();
    expect(personalInfo.photoStyleCustomized).toBeUndefined();
  });

  it('keeps custom section order and visibility consistent', () => {
    const initial = createEmptyResumeData();
    const customSectionId = createCustomSectionId();
    const added = resumeReducer(initial, {
      type: 'ADD_CUSTOM_SECTION',
      payload: { id: customSectionId, name: 'Open source' },
    });
    const hidden = resumeReducer(added, {
      type: 'TOGGLE_SECTION_VISIBILITY',
      payload: customSectionId,
    });
    const removed = resumeReducer(hidden, {
      type: 'DELETE_CUSTOM_SECTION',
      payload: customSectionId,
    });

    expect(added.sectionConfig.order).toContain(customSectionId);
    expect(hidden.sectionConfig.hidden).toContain(customSectionId);
    expect(removed.customSections).toEqual([]);
    expect(removed.sectionConfig.order).not.toContain(customSectionId);
  });
});
