import { Directory, File, Paths } from "expo-file-system";
import { shareAsync } from "expo-sharing";

const CSV_MIME_TYPE = "text/csv";
/** Where a file waits while another app reads it. */
const SHARED_FOLDER = "shared-exports";
/** The folder picker starts here: the phone's top folder, its own start, may not be picked. */
const DOCUMENTS_FOLDER =
  "content://com.android.externalstorage.documents/document/primary%3ADocuments";
/** What the file library rejects with when Android's folder picker is closed without choosing. */
const PICKER_CLOSED = "ERR_PICKER_CANCELLED";

/** Hands the user's own data out of the app as CSV files. */
export interface ExportFiles {
  /** Saves into a folder the user picks; false when they close the picker instead. */
  save: (fileName: string, csv: string) => Promise<boolean>;
  /** Opens Android's share menu with the file. */
  share: (fileName: string, csv: string) => Promise<void>;
  /** Deletes the copy the last share left on the phone. */
  forget: () => Promise<void>;
}

function isPickerClosed(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === PICKER_CLOSED;
}

async function pickFolder(): Promise<Directory | undefined> {
  try {
    return await Directory.pickDirectoryAsync(DOCUMENTS_FOLDER);
  } catch (error) {
    if (isPickerClosed(error)) return undefined;
    throw error;
  }
}

export function createExportFiles(): ExportFiles {
  const sharedFolder = () => new Directory(Paths.cache, SHARED_FOLDER);

  // Not right after sharing: the other app may still be reading the file then.
  const forget = async () => {
    const folder = sharedFolder();
    if (folder.exists) folder.delete();
    await Promise.resolve();
  };

  return {
    forget,
    save: async (fileName, csv) => {
      const folder = await pickFolder();
      if (!folder) return false;
      await folder.createFile(fileName, CSV_MIME_TYPE).write(csv);
      return true;
    },
    share: async (fileName, csv) => {
      await forget();
      const folder = sharedFolder();
      folder.create();
      const file = new File(folder, fileName);
      await file.write(csv);
      await shareAsync(file.uri, { mimeType: CSV_MIME_TYPE, dialogTitle: fileName });
    },
  };
}
