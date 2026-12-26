import { isOnline } from "@/lib/connection";

describe("isOnline", () => {
  it("is online when connected and the internet is reachable", () => {
    expect(isOnline({ isConnected: true, isInternetReachable: true })).toBe(true);
  });

  it("is online while NetInfo has not checked yet", () => {
    expect(isOnline({ isConnected: null, isInternetReachable: null })).toBe(true);
    expect(isOnline({ isConnected: true, isInternetReachable: null })).toBe(true);
  });

  it("is offline with no connection", () => {
    expect(isOnline({ isConnected: false, isInternetReachable: null })).toBe(false);
  });

  it("is offline when connected to a network without internet", () => {
    expect(isOnline({ isConnected: true, isInternetReachable: false })).toBe(false);
  });
});
