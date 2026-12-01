import { describe, expect, it } from "vitest";
import { CONNECT_TIMEOUT_MS, toPgPoolConfig } from "../../../src/db/pg-pool-config.js";

const CA = "-----BEGIN CERTIFICATE-----\nMIIB\n-----END CERTIFICATE-----";

describe("toPgPoolConfig", () => {
  it("reads the URL parts, decoding special characters, with a short connect timeout", () => {
    expect(toPgPoolConfig("postgresql://user:p%40ss%2Fw@db.example:6543/meridian")).toEqual({
      host: "db.example",
      port: 6543,
      user: "user",
      password: "p@ss/w",
      database: "meridian",
      connectionTimeoutMillis: CONNECT_TIMEOUT_MS,
    });
  });

  it("defaults the port to 5432", () => {
    expect(toPgPoolConfig("postgresql://u:p@localhost/meridian").port).toBe(5432);
  });

  it("uses TLS verified against the system's CAs when asked", () => {
    expect(toPgPoolConfig("postgresql://u:p@db.example/meridian", { tls: true }).ssl).toEqual({
      rejectUnauthorized: true,
    });
    expect(toPgPoolConfig("postgresql://u:p@localhost/meridian").ssl).toBeUndefined();
  });

  it("uses TLS verified against a private CA when one is given", () => {
    expect(toPgPoolConfig("postgresql://u:p@db.example/meridian", { caCert: CA }).ssl).toEqual({
      ca: CA,
      rejectUnauthorized: true,
    });
  });

  it("ignores sslmode in the URL, so only the CA setting decides TLS", () => {
    expect(
      toPgPoolConfig("postgresql://u:p@db.example/m?sslmode=disable", { caCert: CA }).ssl,
    ).toEqual({ ca: CA, rejectUnauthorized: true });
    expect(toPgPoolConfig("postgresql://u:p@db.example/m?sslmode=require").ssl).toBeUndefined();
  });
});
