import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { ReminderSwitches } from "@/features/reminders/components/reminder-switches";
import { readReminderSettings } from "@/features/reminders/reminder-settings";
import { useFakeNotifications } from "@tests/support/fake-notifications";

const restSwitch = () => screen.getByRole("switch", { name: "Rest timer" });

describe("ReminderSwitches", () => {
  it("asks the browser when the first reminder is turned on, and saves the choice", async () => {
    const { requestPermission } = useFakeNotifications({ permission: "default" });
    const user = userEvent.setup();
    render(<ReminderSwitches />);
    expect(restSwitch()).not.toBeChecked();

    await user.click(restSwitch());
    expect(requestPermission).toHaveBeenCalledOnce();
    expect(restSwitch()).toBeChecked();
    expect(readReminderSettings().rest).toBe(true);

    await user.click(restSwitch());
    expect(restSwitch()).not.toBeChecked();
    expect(readReminderSettings().rest).toBe(false);
  });

  it("stays off and says what to do when the user blocks notifications", async () => {
    useFakeNotifications({ permission: "default", answer: "denied" });
    const user = userEvent.setup();
    render(<ReminderSwitches />);

    await user.click(restSwitch());

    expect(restSwitch()).not.toBeChecked();
    expect(screen.getByRole("alert")).toHaveTextContent("Your browser is blocking");
  });

  it("asks to choose Allow when the question was closed without an answer", async () => {
    useFakeNotifications({ permission: "default", answer: "default" });
    const user = userEvent.setup();
    render(<ReminderSwitches />);

    await user.click(restSwitch());

    expect(restSwitch()).not.toBeChecked();
    expect(screen.getByRole("alert")).toHaveTextContent("choose Allow");
  });

  it("warns when permission is taken back while a reminder is on", async () => {
    const { setPermission } = useFakeNotifications();
    const user = userEvent.setup();
    render(<ReminderSwitches />);
    await user.click(restSwitch());
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    setPermission("denied");
    act(() => {
      window.dispatchEvent(new Event("focus"));
    });

    expect(screen.getByRole("alert")).toHaveTextContent("Your browser is blocking");
  });

  it("offers no switches where notifications do not exist", () => {
    render(<ReminderSwitches />);

    expect(screen.getByText(/cannot show notifications/)).toBeInTheDocument();
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
  });

  it("saves a new daily time on leaving the field, and ignores an unfinished one", async () => {
    useFakeNotifications();
    render(<ReminderSwitches />);
    expect(screen.queryByLabelText("Remind me at")).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("switch", { name: "Daily reminder" }));
    const time = () => screen.getByLabelText("Remind me at");
    expect(time()).toHaveValue("20:00");

    fireEvent.change(time(), { target: { value: "21:30" } });
    // Not yet: on the way to a time, others are passed that may already be due.
    expect(readReminderSettings().dailyTime).toBe("20:00");
    fireEvent.blur(time());
    expect(readReminderSettings().dailyTime).toBe("21:30");

    fireEvent.change(time(), { target: { value: "" } });
    fireEvent.blur(time());
    expect(readReminderSettings().dailyTime).toBe("21:30");
    expect(time()).toHaveValue("21:30");
  });
});
