import { screen, userEvent, waitFor } from "@testing-library/react-native";
import { SettingsScreen } from "@/features/settings/settings-screen";
import { problem } from "@tests/support/api-data";
import { createFakeAccount } from "@tests/support/fake-account";
import { createFakeExportFiles } from "@tests/support/fake-export-files";
import { createFakeDeviceLock } from "@tests/support/fake-device-lock";
import type { SentRequest } from "@tests/support/fake-fetch";
import { renderScreen } from "@tests/support/render";
import { makeSession } from "@tests/support/session";

const APPLY_DUE = "/v1/recurring-transactions/apply-due";
const CSV = "date,title\r\n2026-12-30,हिँड्ने\r\n";
const MARKED_CSV = `\uFEFF${CSV}`;

/** The server's file, which starts with a byte order mark. */
function csvFile(fileName: string): Response {
  return new Response(MARKED_CSV, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${fileName}"`,
    },
  });
}

function answerExport({ path }: SentRequest): Response | undefined {
  if (path === APPLY_DUE) return new Response('{"created":0}', { status: 200 });
  if (path.startsWith("/v1/export/")) {
    return csvFile(`meridian-${path.slice("/v1/export/".length)}-2026-12-30.csv`);
  }
  return undefined;
}

async function openSettings(files = createFakeExportFiles(), answer = answerExport) {
  const app = await renderScreen(<SettingsScreen />, {
    session: makeSession(),
    answer: createFakeAccount(makeSession("second"), answer).answer,
    exportFiles: files,
  });
  await screen.findByRole("radio", { name: "Activities", checked: true });
  return { ...app, user: userEvent.setup() };
}

const save = () => screen.getByRole("button", { name: "Save to this phone" });
const share = () => screen.getByRole("button", { name: "Share" });

describe("downloading data", () => {
  it("saves the chosen data under the server's file name, marked as UTF-8", async () => {
    const files = createFakeExportFiles();
    const { user } = await openSettings(files);

    await user.press(save());

    expect(await screen.findByText("Saved meridian-activities-2026-12-30.csv.")).toBeOnTheScreen();
    expect(files.saved).toEqual([
      { fileName: "meridian-activities-2026-12-30.csv", csv: MARKED_CSV },
    ]);
  });

  it("shares the chosen data", async () => {
    const files = createFakeExportFiles();
    const { user } = await openSettings(files);

    await user.press(screen.getByRole("radio", { name: "Workouts" }));
    await user.press(share());

    await waitFor(() => {
      expect(files.shared).toEqual([
        { fileName: "meridian-workouts-2026-12-30.csv", csv: MARKED_CSV },
      ]);
    });
    expect(screen.queryByText(/^Saved /)).not.toBeOnTheScreen();
  });

  it("records due repeating payments before a transactions file", async () => {
    const { sent, user } = await openSettings();

    await user.press(screen.getByRole("radio", { name: "Transactions" }));
    await user.press(save());

    await screen.findByText(/^Saved /);
    const paths = sent.map(({ path }) => path);
    expect(paths.indexOf(APPLY_DUE)).toBeGreaterThan(-1);
    expect(paths.indexOf(APPLY_DUE)).toBeLessThan(paths.indexOf("/v1/export/transactions"));
  });

  it("says nothing when the folder picker is closed", async () => {
    const files = createFakeExportFiles({ isPickerClosed: true });
    const { user } = await openSettings(files);

    await user.press(save());

    await waitFor(() => {
      expect(save()).toBeEnabled();
    });
    expect(screen.queryByText(/^Saved /)).not.toBeOnTheScreen();
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
  });

  it("says so when the server cannot make the file", async () => {
    const files = createFakeExportFiles();
    const { user } = await openSettings(files, ({ path }) =>
      path.startsWith("/v1/export/")
        ? problem(500, "Internal Server Error", "Something went wrong on our side.")
        : undefined,
    );

    await user.press(save());

    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong on our side.");
    expect(files.saved).toEqual([]);
  });

  it("says so when the phone cannot write the file", async () => {
    const files = createFakeExportFiles();
    files.exportFiles.share = () => Promise.reject(new Error("No space left"));
    const { user } = await openSettings(files);

    await user.press(share());

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not prepare that file. Please try again.",
    );
  });
});

describe("downloading transactions while Money is locked", () => {
  async function openLocked(deviceLock: ReturnType<typeof createFakeDeviceLock>) {
    const files = createFakeExportFiles();
    const app = await renderScreen(<SettingsScreen />, {
      session: makeSession(),
      answer: createFakeAccount(makeSession("second"), answerExport).answer,
      exportFiles: files,
      isMoneyLocked: true,
      deviceLock,
    });
    const user = userEvent.setup();
    await user.press(await screen.findByRole("radio", { name: "Transactions" }));
    await user.press(save());
    return { ...app, files };
  }

  it("asks to unlock first", async () => {
    const deviceLock = createFakeDeviceLock();
    const { files } = await openLocked(deviceLock);

    await waitFor(() => {
      expect(files.saved).toHaveLength(1);
    });
    expect(deviceLock.reasons).toEqual(["Unlock Money"]);
  });

  it("fetches nothing when that is refused", async () => {
    const { files, sent } = await openLocked(createFakeDeviceLock("refused"));

    expect(files.saved).toEqual([]);
    expect(sent.some(({ path }) => path.startsWith("/v1/export/"))).toBe(false);
  });
});
