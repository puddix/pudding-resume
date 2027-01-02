export type WordMode = 'wordFixed' | 'wordEditable';
export type ExportFormat = 'pdf' | 'png' | 'md' | 'json' | WordMode;

export interface ExportProgressState {
  active: boolean;
  format: ExportFormat;
  status: 'running' | 'success' | 'error';
  progress: number;
  message: string;
  stage?: string;
}
