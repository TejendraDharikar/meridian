import { Directory } from "expo-file-system";
import { createExportFiles } from "@/lib/export-files";

/** A rejection as the native module sends it. */
const nativeError = (code: string) => Object.assign(new Error(code), { code });

afterEach(() => {
  jest.restoreAllMocks();
});

describe("saving an export", () => {
  it("answers false when the folder picker is closed", async () => {
    jest
      .spyOn(Directory, "pickDirectoryAsync")
      .mockRejectedValue(nativeError("ERR_PICKER_CANCELLED"));

    await expect(createExportFiles().save("a.csv", "x")).resolves.toBe(false);
  });

  it("opens the folder picker in Documents, as the phone's top folder may not be picked", async () => {
    const pick = jest
      .spyOn(Directory, "pickDirectoryAsync")
      .mockRejectedValue(nativeError("ERR_PICKER_CANCELLED"));

    await createExportFiles().save("a.csv", "x");

    expect(pick).toHaveBeenCalledWith(expect.stringMatching(/primary%3ADocuments$/));
  });

  it("passes on any other failure", async () => {
    jest.spyOn(Directory, "pickDirectoryAsync").mockRejectedValue(nativeError("ERR_MISSING"));

    await expect(createExportFiles().save("a.csv", "x")).rejects.toThrow("ERR_MISSING");
  });
});
