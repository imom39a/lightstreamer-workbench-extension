export interface BrowserChannel {
  send(value: Record<string, unknown>): void;
  onMessage(callback: (value: Record<string, unknown>) => void): void;
  onClose(callback: () => void): void;
  close(): void;
}
