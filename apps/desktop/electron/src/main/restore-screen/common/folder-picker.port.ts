export interface FolderPicker {
  pick(): Promise<string | null>;
}
