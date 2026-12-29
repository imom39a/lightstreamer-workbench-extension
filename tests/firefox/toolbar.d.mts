export function firefoxToolbar(command: (name: string, args?: Record<string, unknown>) => Promise<unknown>): {
  openPopup(origin: string): Promise<void>;
  closePopup(): Promise<void>;
  press(label: string): Promise<void>;
  popup(expression: string): Promise<unknown>;
  views(): Promise<string[]>;
  extension(expression: string): Promise<unknown>;
  wait<T>(check: () => Promise<T>, label: string): Promise<T>;
};
