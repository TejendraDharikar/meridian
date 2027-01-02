import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DeleteAccountHelp } from "@/features/legal/components/delete-account-help";
import { PrivacyPolicy } from "@/features/legal/components/privacy-policy";

const EMAIL = "hello@meridian.example";

describe("PrivacyPolicy", () => {
  it("is labelled as one, names the app and covers what Google Play asks for", () => {
    render(<PrivacyPolicy contactEmail={EMAIL} />);

    expect(screen.getByRole("heading", { name: "Privacy policy", level: 1 })).toBeInTheDocument();
    expect(screen.getByText(/This policy covers Meridian/)).toBeInTheDocument();
    for (const name of [
      "What Meridian stores",
      "Who else handles it",
      "How it is protected",
      "How long it is kept, and deleting it",
      "Contact",
    ]) {
      expect(screen.getByRole("region", { name })).toBeInTheDocument();
    }
    expect(screen.getByText(/not a medical device/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: EMAIL })).toHaveAttribute("href", `mailto:${EMAIL}`);
    expect(screen.getByRole("link", { name: "delete your account" })).toHaveAttribute(
      "href",
      "/delete-account",
    );
  });

  it("leaves the contact out while none is set", () => {
    render(<PrivacyPolicy />);

    expect(screen.queryByRole("region", { name: "Contact" })).not.toBeInTheDocument();
  });
});

describe("DeleteAccountHelp", () => {
  it("says how to delete an account without the app, and what is kept", () => {
    render(<DeleteAccountHelp contactEmail={EMAIL} />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Delete your Meridian account",
    );
    const steps = screen.getByRole("region", { name: "On this website" });
    expect(within(steps).getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/login");
    expect(within(steps).getByRole("link", { name: EMAIL })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "What is kept for a while" })).toHaveTextContent(
      "90 days",
    );
  });
});
