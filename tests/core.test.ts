import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import path from "node:path";
import {
  isWithinGeofence,
  calculatePercentage,
  formatCurrency,
  generateCode,
} from "../src/lib/utils";
import {
  registerSchema,
  projectSchema,
  siteSchema,
  dprSchema,
  attendanceSchema,
} from "../src/lib/validations";
import { parseBoqTextToRows } from "../src/lib/boq-pdf-parser";

test("Geofence validation checks distance accurately", () => {
  const centerLat = 34.0151;
  const centerLng = 71.8124;

  // Same coordinates -> inside 100m
  assert.equal(isWithinGeofence(centerLat, centerLng, centerLat, centerLng, 100), true);

  // ~50m away -> inside 100m
  assert.equal(isWithinGeofence(34.0155, 71.8124, centerLat, centerLng, 100), true);

  // ~2km away -> outside 100m
  assert.equal(isWithinGeofence(34.035, 71.8124, centerLat, centerLng, 100), false);
});

test("Progress percentage and formatting helpers handle edge cases", () => {
  assert.equal(calculatePercentage(50, 200), 25);
  assert.equal(calculatePercentage(250, 200), 100);
  assert.equal(calculatePercentage(10, 0), 0);
  assert.equal(generateCode("PRJ", 7), "PRJ-0007");
  assert.ok(formatCurrency(150000, "PKR").includes("150,000"));
});

test("Validation schemas enforce SRS constraints", () => {
  const validReg = registerSchema.safeParse({
    name: "Engr. Ahmed",
    email: "ahmed@sitetrack.pk",
    organisationName: "Frontier Civil",
    password: "Password1",
    confirmPassword: "Password1",
  });
  assert.equal(validReg.success, true);

  const weakReg = registerSchema.safeParse({
    name: "Engr. Ahmed",
    email: "ahmed@sitetrack.pk",
    organisationName: "Frontier Civil",
    password: "weak",
    confirmPassword: "weak",
  });
  assert.equal(weakReg.success, false);

  const validProj = projectSchema.safeParse({
    name: "Nowshera Schools",
    code: "NDS-2026",
    startDate: "2026-01-01",
    endDate: "2027-01-01",
    contractValue: 185000000,
  });
  assert.equal(validProj.success, true);

  const invalidSite = siteSchema.safeParse({
    name: "Site A",
    code: "S-01",
    latitude: 95,
    longitude: 71.8,
  });
  assert.equal(invalidSite.success, false);

  const validDpr = dprSchema.safeParse({
    siteId: "site-1",
    date: "2026-11-30",
    manpower: [{ trade: "Mason", count: 8, hours: 8 }],
  });
  assert.equal(validDpr.success, true);

  const validAtt = attendanceSchema.safeParse({
    siteId: "site-1",
    latitude: 34.0151,
    longitude: 71.8124,
    accuracy: 15,
  });
  assert.equal(validAtt.success, true);
});

test("All tenant-scoped API routes reference tenantId isolation", () => {
  const apiDir = path.join(process.cwd(), "src", "app", "api");
  const exemptions = new Set([
    path.join(apiDir, "auth", "[...nextauth]", "route.ts"),
    path.join(apiDir, "auth", "register", "route.ts"),
    path.join(apiDir, "health", "route.ts"),
  ]);

  const walk = (dir: string): string[] => {
    let files: string[] = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) files = files.concat(walk(full));
      else if (entry.name === "route.ts") files.push(full);
    }
    return files;
  };

  const routes = walk(apiDir);
  assert.ok(routes.length >= 20, `Expected >= 20 API routes, found ${routes.length}`);

  for (const routeFile of routes) {
    if (exemptions.has(routeFile)) continue;
    const content = fs.readFileSync(routeFile, "utf8");
    assert.ok(
      content.includes("tenantId"),
      `Route ${routeFile} must enforce tenantId scoping`
    );
  }
});

test("BOQ PDF text parser extracts tabular and single-space BOQ rows", () => {
  const samplePdfPages = [
    [
      "BILL OF QUANTITIES - GOVT. PRIMARY SCHOOL",
      "Item No Description Unit Qty Rate Amount",
      "1.1 Excavation in ordinary soil m3 1,250 850 1,062,500",
      "2.1 PCC 1:4:8 lean concrete m3 200 14,000 2,800,000",
      "3.1 First-class brick masonry cum 400 18000 7200000",
      "Page 1 of 1",
    ].join("\n"),
  ];

  const parsed = parseBoqTextToRows(samplePdfPages);
  assert.equal(parsed.isScannedOrEmpty, false);
  assert.equal(parsed.rows.length, 3);
  assert.equal(parsed.rows[0]["Item No"], "1.1");
  assert.equal(parsed.rows[0].Unit, "m3");
  assert.equal(parsed.rows[0].Qty, 1250);
  assert.equal(parsed.rows[1].Amount, 2800000);
  assert.equal(parsed.rows[2].Unit, "m3");
});
