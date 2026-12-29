import type { FolderPicker } from "../folder-picker.port.js";

export class FakeFolderPicker implements FolderPicker {
  constructor(private readonly chosenFolder: string | null) {}

  pick(): Promise<string | null> {
    return Promise.resolve(this.chosenFolder);
  }
}
