import { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Settings, HardDrive, Sparkles, Command } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { FloatingHeader } from '../components/common/FloatingHeader';
import { PageHeading } from '../components/common/PageHeading';
import { SettingsContent } from '../components/settings/SettingsContent';
import {
  getSettingsSectionFromHash,
  SETTINGS_SECTION_IDS,
} from '../components/settings/settingsNavigation';

const navigation = [
  { id: 'preferences', icon: Settings, label: 'nav.preferences' },
  { id: 'storage', icon: HardDrive, label: 'nav.localStorage' },
  { id: 'ai-service', icon: Sparkles, label: 'nav.aiService' },
  { id: 'shortcuts', icon: Command, label: 'nav.shortcuts' },
] as const;

const SCROLL_STORAGE_KEY = 'settings-scroll-y';
const ACTIVE_SECTION_STORAGE_KEY = 'settings-active-section';

const getStoredActiveSection = () => {
  if (typeof window === 'undefined') return null;
  const stored = sessionStorage.getItem(ACTIVE_SECTION_STORAGE_KEY);
  return stored && SETTINGS_SECTION_IDS.includes(stored as typeof SETTINGS_SECTION_IDS[number])
    ? stored
    : null;
};

export default function SettingsPage() {
  const { isLoggedIn, profile } = useAuth();
  const location = useLocation();
  const { t } = useTranslation('settings');

  const [activeSection, setActiveSection] = useState<string | null>(() => getStoredActiveSection());
  const contentRef = useRef<HTMLElement>(null);
  const manualScrollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ---- Scroll-spy ----
  const setCurrentSection = useCallback((id: string) => {
    setActiveSection((current) => current === id ? current : id);
    sessionStorage.setItem(ACTIVE_SECTION_STORAGE_KEY, id);
  }, []);

  const updateActiveSection = useCallback(() => {
    if (manualScrollTimer.current) return;

    const sections = SETTINGS_SECTION_IDS
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (sections.length === 0) return;

    const content = contentRef.current;
    if (!content) return;
    const { scrollTop, scrollHeight, clientHeight } = content;
    const maxScrollTop = Math.max(0, scrollHeight - clientHeight);
    const lastSection = sections[sections.length - 1];

    if (maxScrollTop > 0 && maxScrollTop - scrollTop <= 2) {
      setCurrentSection(lastSection.id);
      return;
    }

    const activationLine = 120;
    let currentId = sections[0].id;

    for (const section of sections) {
      if (section.getBoundingClientRect().top <= activationLine) {
        currentId = section.id;
      } else {
        break;
      }
    }

    setCurrentSection(currentId);
  }, [setCurrentSection]);

  const finishManualScroll = useCallback(() => {
    if (manualScrollTimer.current) clearTimeout(manualScrollTimer.current);
    manualScrollTimer.current = setTimeout(() => {
      manualScrollTimer.current = null;
      updateActiveSection();
    }, 120);
  }, [updateActiveSection]);

  useEffect(() => {
    const handleScroll = () => {
      if (manualScrollTimer.current) {
        // Smooth scrolling can outlast a fixed timeout. Keep the selected
        // destination until scrolling has actually settled.
        finishManualScroll();
        return;
      }
      updateActiveSection();
    };
    const frame = requestAnimationFrame(updateActiveSection);

    const content = contentRef.current;
    content?.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll);

    return () => {
      cancelAnimationFrame(frame);
      content?.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
      if (manualScrollTimer.current) clearTimeout(manualScrollTimer.current);
    };
  }, [finishManualScroll, updateActiveSection]);

  useLayoutEffect(() => {
    // 禁用浏览器原生滚动恢复，改为手动控制，避免刷新时短暂看到页面顶部
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }

    const requestedSection = getSettingsSectionFromHash(location.hash);
    let scrollFrame: number | null = null;

    if (requestedSection) {
      setCurrentSection(requestedSection);
      if (manualScrollTimer.current) clearTimeout(manualScrollTimer.current);
      manualScrollTimer.current = setTimeout(() => {
        manualScrollTimer.current = null;
        updateActiveSection();
      }, 1200);
      scrollFrame = requestAnimationFrame(() => {
        document.getElementById(requestedSection)?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      });
    } else {
      // 在 paint 之前同步恢复滚动位置
      const savedY = sessionStorage.getItem(SCROLL_STORAGE_KEY);
      if (savedY && contentRef.current) {
        contentRef.current.scrollTop = parseInt(savedY, 10);
      }
      updateActiveSection();
    }

    return () => {
      if (scrollFrame !== null) cancelAnimationFrame(scrollFrame);
      if ('scrollRestoration' in window.history) {
        window.history.scrollRestoration = 'auto';
      }
    };
  }, [location.hash, setCurrentSection, updateActiveSection]);

  // 滚动时持续保存位置，卸载时保存最终位置
  useLayoutEffect(() => {
    const content = contentRef.current;
    if (!content) return;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const handleScroll = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        sessionStorage.setItem(SCROLL_STORAGE_KEY, String(content.scrollTop));
      }, 100);
    };

    content.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      content.removeEventListener('scroll', handleScroll);
      sessionStorage.setItem(SCROLL_STORAGE_KEY, String(content.scrollTop));
      if (timer) clearTimeout(timer);
    };
  }, []);

  // ---- Navigation click ----
  const handleNavClick = (id: string) => {
    setCurrentSection(id);
    // 标记为手动滚动，阻止 scroll-spy 在平滑滚动期间覆盖 activeSection
    if (manualScrollTimer.current) clearTimeout(manualScrollTimer.current);
    manualScrollTimer.current = setTimeout(() => {
      manualScrollTimer.current = null;
      updateActiveSection();
    }, 1200);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="settings-page app-layout bg-[var(--bg-page)]">
      <FloatingHeader />
      <main ref={contentRef} className="pb-24">
        <div className="app-content page-content">
          <PageHeading title={t('page.title')} description={t('page.subtitle')} />
          <div className="lg:flex lg:items-start lg:gap-10">
            <nav className="settings-nav app-sidebar" aria-label={t('page.title')}>
              {navigation.map(({ id, icon: Icon, label }) => (
                <button
                  key={id}
                  type="button"
                  aria-current={activeSection === id ? 'location' : undefined}
                  aria-controls={id}
                  onClick={() => handleNavClick(id)}
                >
                  <Icon size={16} aria-hidden />
                  {t(label)}
                </button>
              ))}
            </nav>
            <div className="min-w-0 flex-1 space-y-5 sm:space-y-6">
              <SettingsContent isLoggedIn={isLoggedIn} profile={profile} />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
