import { onlineManager } from "@tanstack/react-query";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { QuickAddActivity } from "@/features/activities/components/quick-add-activity";
import { LogoutButton } from "@/features/auth/components/logout-button";
import { WaitingSaves } from "@/features/offline/components/waiting-saves";
import { TEST_DAY } from "@tests/support/activity-fixtures";
import { apiUrl } from "@tests/support/api-url";
import { useFakeActivityApi } from "@tests/support/fake-activity-api";
import { problem, PROBLEM_HEADERS } from "@tests/support/fixtures";
import { server } from "@tests/support/msw-server";
import { routerMock } from "@tests/support/next-navigation-mock";
import { renderWithProviders } from "@tests/support/render-with-providers";

function setOnline(isOnline: boolean) {
  act(() => {
    onlineManager.setOnline(isOnline);
  });
}

/** Quick-adds activities while offline, so they wait on the device. */
async function queueActivities(...titles: string[]) {
  setOnline(false);
  const user = userEvent.setup();
  for (const title of titles) {
    await user.type(screen.getByLabelText("New activity title"), `${title}{Enter}`);
  }
  return user;
}

describe("WaitingSaves", () => {
  it("counts changes waiting offline, and goes once they are sent", async () => {
    useFakeActivityApi({});
    renderWithProviders(
      <>
        <WaitingSaves />
        <QuickAddActivity date={TEST_DAY} />
      </>,
    );
    expect(screen.queryByRole("status")).not.toBeInTheDocument();

    await queueActivities("Stretch", "Read");

    expect(screen.getByRole("status")).toHaveTextContent(
      "2 changes waiting to send. They'll go when you're back online.",
    );

    setOnline(true);

    await waitFor(() => {
      expect(screen.queryByRole("status")).not.toBeInTheDocument();
    });
  });

  it("shows a queued change the server refused, with its reason, until dismissed", async () => {
    useFakeActivityApi({});
    server.use(
      http.post(apiUrl("/v1/activities"), () =>
        HttpResponse.json(
          problem(400, "Bad Request", { detail: "This category no longer exists" }),
          { status: 400, headers: PROBLEM_HEADERS },
        ),
      ),
    );
    renderWithProviders(
      <>
        <WaitingSaves />
        <QuickAddActivity date={TEST_DAY} />
      </>,
    );
    const user = await queueActivities("Stretch");

    setOnline(true);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("A change you made offline couldn't be saved:");
    expect(alert).toHaveTextContent("Today: This category no longer exists");
    // The quick-add form had already moved on, so it does not show the refusal itself.
    expect(screen.getByLabelText("New activity title")).not.toHaveAttribute("aria-invalid", "true");

    await user.click(screen.getByRole("button", { name: /^Dismiss/ }));

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

describe("LogoutButton with changes waiting", () => {
  function renderWithQuickAdd() {
    server.use(http.post(apiUrl("/v1/auth/logout"), () => new HttpResponse(null, { status: 204 })));
    renderWithProviders(
      <>
        <QuickAddActivity date={TEST_DAY} />
        <LogoutButton />
      </>,
    );
  }

  it("asks first, because logging out deletes them, and Cancel keeps the user signed in", async () => {
    useFakeActivityApi({});
    renderWithQuickAdd();
    const user = await queueActivities("Stretch");

    await user.click(screen.getByRole("button", { name: "Log out" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "1 change hasn't been sent yet. Logging out deletes it from this device.",
    );
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("button", { name: "Log out" })).toBeInTheDocument();
    expect(routerMock.replace).not.toHaveBeenCalled();
  });

  it("logs out when the user confirms", async () => {
    useFakeActivityApi({});
    renderWithQuickAdd();
    const user = await queueActivities("Stretch");

    await user.click(screen.getByRole("button", { name: "Log out" }));
    await user.click(screen.getByRole("button", { name: "Log out anyway" }));

    await waitFor(() => {
      expect(routerMock.replace).toHaveBeenCalledWith("/login");
    });
  });
});
