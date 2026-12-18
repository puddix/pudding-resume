import { Component, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ResumeCardPreviewProvider } from '../../components/preview/ResumeCardPreviewProvider';
import { ResumePreview } from '../../components/preview/ResumePreview';
import { FontPreloader } from '../../components/common/FontPreloader';
import { buildResumePreviewTheme } from '../../components/layout/ResumeThemePicker';
import type { ResumeData } from '../../types/resume';
import { PREVIEW_PAGE_WIDTH } from '../../utils/previewZoom';

// An incomplete JSON edit must never unmount the editor or discard the draft.
class PreviewBoundary extends Component<{ children: ReactNode; fallback: string; content: ResumeData }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidUpdate(previous: { content: ResumeData }) {
    if (this.state.failed && previous.content !== this.props.content) this.setState({ failed: false });
  }
  render() {
    return this.state.failed ? <p>{this.props.fallback}</p> : this.props.children;
  }
}

export default function TemplatePreview({ content, layout }: { content: ResumeData; layout: string }) {
  const { t } = useTranslation('admin');
  const viewport = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [height, setHeight] = useState(0);
  const theme = useMemo(() => buildResumePreviewTheme({
    layoutId: layout, id: layout, name: layout, categories: [],
  }), [layout]);

  useLayoutEffect(() => {
    const frame = viewport.current;
    const page = paper.current;
    if (!frame || !page) return;
    const measure = () => {
      if (frame.clientWidth) setScale(Math.min(1, frame.clientWidth / PREVIEW_PAGE_WIDTH));
      setHeight(page.offsetHeight);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    observer.observe(page);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={viewport} className="template-preview-frame" style={{ height: height * scale }}>
      <div ref={paper} style={{ width: PREVIEW_PAGE_WIDTH, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
        <PreviewBoundary key={layout} fallback={t('templatesAdmin.form.previewFailed')} content={content}>
          <ResumeCardPreviewProvider content={content} theme={theme}>
            <FontPreloader fontFamilyId={theme.typography.fontFamily ?? 'noto-sans-sc'} />
            <ResumePreview zoom={scale} />
          </ResumeCardPreviewProvider>
        </PreviewBoundary>
      </div>
    </div>
  );
}
