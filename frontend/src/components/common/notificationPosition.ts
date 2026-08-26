export interface NotificationTriggerRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

interface NotificationPositionOptions {
  panelWidth: number;
  viewportWidth: number;
  gap?: number;
  margin?: number;
}

// Dropdowns align to the trigger's right edge on roomy screens. Near either
// viewport edge, the position is clamped without losing the vertical anchor.
export function getNotificationPanelPosition(
  trigger: NotificationTriggerRect,
  {
    panelWidth,
    viewportWidth,
    gap = 8,
    margin = 12,
  }: NotificationPositionOptions,
) {
  const maximumLeft = Math.max(margin, viewportWidth - panelWidth - margin);
  const preferredLeft = trigger.right - panelWidth;

  return {
    left: Math.min(Math.max(preferredLeft, margin), maximumLeft),
    top: trigger.bottom + gap,
  };
}
