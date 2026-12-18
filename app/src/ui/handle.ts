// ui/*.ts の mountX が返す形。ui は store に触らない（結線は I-1 が行う）。
export interface UiHandle<Props> {
  update(props: Props): void;
  destroy(): void;
}
