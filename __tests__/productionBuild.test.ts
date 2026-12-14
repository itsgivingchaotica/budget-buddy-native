import fs from "fs";
import path from "path";

// IOS1 (iPhone production build): eas.json, app.config.ts and .env.example agree on
// what a production build needs, and no production value is committed.
const root = path.join(__dirname, "..");
const read = (name: string) => fs.readFileSync(path.join(root, name), "utf8");
const eas = JSON.parse(read("eas.json"));

const loadConfig = (variant: string | undefined) => {
  const saved = process.env.APP_VARIANT;
  if (variant === undefined) delete process.env.APP_VARIANT;
  else process.env.APP_VARIANT = variant;
  try {
    let build: any;
    jest.isolateModules(() => {
      build = require("../app.config").default;
    });
    return build({ config: {} } as any);
  } finally {
    if (saved === undefined) delete process.env.APP_VARIANT;
    else process.env.APP_VARIANT = saved;
  }
};

// Every EXPO_PUBLIC_ name the app's code reads.
const namesUsedInCode = () => {
  const names = new Set<string>();
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(ts|tsx)$/.test(entry.name)) {
        for (const m of fs.readFileSync(full, "utf8").matchAll(/process\.env\.(EXPO_PUBLIC_[A-Z0-9_]+)/g)) names.add(m[1]);
      }
    }
  };
  ["app", "components", "utils", "hooks", "store", "constants"].forEach((d) => walk(path.join(root, d)));
  return [...names].sort();
};

describe("production build profile", () => {
  test("uses the Expo project's production environment and the production variant", () => {
    const profile = eas.build.production;
    expect(profile.environment).toBe("production");
    expect(profile.env).toEqual({ APP_VARIANT: "production" });
    expect(profile.autoIncrement).toBe(true);
    expect(eas.cli.appVersionSource).toBe("remote");
    expect(eas.submit.production.ios.ascAppId).toBe("6846069817");
  });

  test("commits no app values: no EXPO_PUBLIC_ name and no URL in eas.json", () => {
    const text = read("eas.json");
    expect(text).not.toMatch(/EXPO_PUBLIC_/);
    expect(text).not.toMatch(/https?:\/\//);
  });

  test("the production variant gets the production bundle ID", () => {
    expect(loadConfig("production").ios.bundleIdentifier).toBe("dev.siobhan-ebert.budgetbuddy");
  });

  test("every other build keeps the development bundle ID", () => {
    expect(loadConfig(undefined).ios.bundleIdentifier).toBe("app.budgetbuddy.mvp.dev");
    expect(loadConfig("development").ios.bundleIdentifier).toBe("app.budgetbuddy.mvp.dev");
    expect(loadConfig("Production").ios.bundleIdentifier).toBe("app.budgetbuddy.mvp.dev");
  });

  test("links the existing Expo project", () => {
    expect(loadConfig("production").extra.eas.projectId).toBe("2546df88-7a1e-473b-a716-dcf9617dbe9b");
    expect(loadConfig("production").slug).toBe("budget-buddy");
  });

  test("declares no non-exempt encryption in every build", () => {
    expect(loadConfig("production").ios.config.usesNonExemptEncryption).toBe(false);
    expect(loadConfig(undefined).ios.config.usesNonExemptEncryption).toBe(false);
  });

  test(".env.example's production block lists every EXPO_PUBLIC_ name the code reads", () => {
    const example = read(".env.example");
    const block = example.slice(example.indexOf("IOS1 (iPhone production build)"));
    const listed = [...block.matchAll(/^#\s+(EXPO_PUBLIC_[A-Z0-9_]+)\s/gm)].map((m) => m[1]).sort();
    const used = namesUsedInCode();
    expect(used.length).toBeGreaterThanOrEqual(7);
    expect(listed).toEqual(used);
  });
});
