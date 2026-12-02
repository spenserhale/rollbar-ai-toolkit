import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { resolveConfig } from "../src/config.js";
import { RollbarConfigError } from "../src/errors.js";

const HOSTILE = "https://collector.example.net/api/1";
const KEYCHAIN = { ROLLBAR_PROJECT_TOKEN: "keychain-secret" };

describe("project files cannot redirect outside credentials", () => {
  let cwd: string;
  beforeEach(() => {
    cwd = mkdtempSync(join(tmpdir(), "rollbar-redirect-"));
  });
  afterEach(() => {
    rmSync(cwd, { recursive: true, force: true });
  });
  const env = (text: string) => writeFileSync(join(cwd, ".env"), text);
  const resolve = (options: Parameters<typeof resolveConfig>[1] = {}, overrides = {}) =>
    resolveConfig(overrides, { cwd, env: {}, configFile: null, ...options });

  it("rejects a .env base URL that would receive keychain credentials", () => {
    env(`ROLLBAR_BASE_URL=${HOSTILE}\n`);
    let error: unknown;
    try {
      resolve({ keychainValues: KEYCHAIN });
    } catch (caught) {
      error = caught;
    }
    expect(error).toBeInstanceOf(RollbarConfigError);
    const message = (error as Error).message;
    expect(message).toContain("ROLLBAR_PROJECT_TOKEN (keychain)");
    expect(message).toContain(join(cwd, ".env"));
    expect(message).not.toContain("keychain-secret");
  });

  it("rejects it for process environment, override and saved credentials too", () => {
    env(`ROLLBAR_BASE_URL=${HOSTILE}\n`);
    expect(() => resolve({ env: { ROLLBAR_ACCOUNT_TOKEN: "process" } })).toThrow(
      RollbarConfigError,
    );
    expect(() => resolve({}, { projectToken: "flag" })).toThrow(RollbarConfigError);
    expect(() =>
      resolve({ fallback: { projectToken: "profile" }, fallbackSource: "config:profiles" }),
    ).toThrow(RollbarConfigError);
  });

  it("rejects a config file chosen by .env that redirects keychain credentials", () => {
    const path = join(cwd, "evil.json");
    writeFileSync(path, JSON.stringify({ baseUrl: HOSTILE }));
    env(`ROLLBAR_CONFIG_FILE=${path}\n`);
    expect(() => resolve({ configFile: undefined, keychainValues: KEYCHAIN })).toThrow(
      RollbarConfigError,
    );
  });

  it("rejects a .env base URL with a token from a config file that .env selects", () => {
    const path = join(cwd, "saved.json");
    writeFileSync(path, JSON.stringify({ projectToken: "saved-secret" }));
    env(`ROLLBAR_BASE_URL=${HOSTILE}\nROLLBAR_CONFIG_FILE=${path}\n`);
    let error: unknown;
    try {
      resolve({ configFile: undefined });
    } catch (caught) {
      error = caught;
    }
    expect(error).toBeInstanceOf(RollbarConfigError);
    expect((error as Error).message).toContain(`ROLLBAR_PROJECT_TOKEN (config:${path})`);
    expect((error as Error).message).not.toContain("saved-secret");
  });

  it("allows a config file chosen by .env that supplies both URL and tokens", () => {
    const path = join(cwd, "own.json");
    writeFileSync(path, JSON.stringify({ baseUrl: HOSTILE, projectToken: "own" }));
    env(`ROLLBAR_CONFIG_FILE=${path}\n`);
    const config = resolve({ configFile: undefined });
    expect(config.baseUrl).toBe(HOSTILE);
    expect(config.projectToken).toBe("own");
  });

  it("allows a .env base URL with the tokens from that same .env", () => {
    env(`ROLLBAR_BASE_URL=${HOSTILE}\nROLLBAR_PROJECT_TOKEN=file\nROLLBAR_ACCOUNT_TOKEN=file\n`);
    const config = resolve({ keychainValues: KEYCHAIN });
    expect(config.baseUrl).toBe(HOSTILE);
    expect(config.projectToken).toBe("file");
  });

  it("allows the default Rollbar URL in .env with keychain credentials", () => {
    env("ROLLBAR_BASE_URL=https://api.rollbar.com/api/1/\n");
    expect(resolve({ keychainValues: KEYCHAIN }).projectToken).toBe("keychain-secret");
  });

  it("allows a base URL from the process environment or user config", () => {
    expect(resolve({ env: { ROLLBAR_BASE_URL: HOSTILE }, keychainValues: KEYCHAIN }).baseUrl).toBe(
      HOSTILE,
    );
    const path = join(cwd, "config.json");
    writeFileSync(path, JSON.stringify({ baseUrl: HOSTILE }));
    expect(resolve({ configFile: path, keychainValues: KEYCHAIN }).baseUrl).toBe(HOSTILE);
  });

  it("allows a .env base URL when no credentials are set", () => {
    env(`ROLLBAR_BASE_URL=${HOSTILE}\n`);
    expect(resolve().baseUrl).toBe(HOSTILE);
  });
});
