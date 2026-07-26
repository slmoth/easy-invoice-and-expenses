import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash("ChangeMe123!", 10);

  const admin1 = await prisma.user.upsert({
    where: { email: "ken@example.com" },
    update: {},
    create: {
      email: "ken@example.com",
      passwordHash,
      name: "Ken Admin",
      role: "ADMIN",
    },
  });

  const admin2 = await prisma.user.upsert({
    where: { email: "admin2@example.com" },
    update: {},
    create: {
      email: "admin2@example.com",
      passwordHash,
      name: "Andre Admin",
      role: "ADMIN",
    },
  });

  const salesmen = await Promise.all(
    [
      { email: "sam@example.com", name: "Sam Salesman" },
      { email: "sara@example.com", name: "Sara Salesman" },
      { email: "sal@example.com", name: "Sal Salesman" },
    ].map((s) =>
      prisma.user.upsert({
        where: { email: s.email },
        update: {},
        create: { ...s, passwordHash, role: "SALESMAN" },
      })
    )
  );

  // Categories group inventory for pricing purposes (every item belongs to one).
  const categoryNames = [
    "Chem",
    "Nut",
    "Tools",
    "Special Tools",
    "Tech",
    "Valve Hardware",
    "Valve",
    "Wheel Weights",
  ];
  const categories = await Promise.all(
    categoryNames.map((name) =>
      prisma.category.upsert({ where: { name }, update: {}, create: { name } })
    )
  );

  // Real PAN codes as used by the business (not a padded/sequential scheme).
  const panCodes = ["4", "6", "7", "8", "10", "11", "12", "13", "14", "15", "19", "20"];
  const pans = await Promise.all(
    panCodes.map((code) =>
      prisma.pan.upsert({ where: { code }, update: {}, create: { code } })
    )
  );

  // Real markup table: every (category, PAN) pair the business actually uses.
  const markupsByPanCode: Record<string, Record<string, string>> = {
    "10": { Chem: "67", Nut: "100", "Special Tools": "102", Tech: "100", Tools: "67", "Valve Hardware": "136", Valve: "145", "Wheel Weights": "33" },
    "11": { Chem: "67", Nut: "67", "Special Tools": "67", Tech: "122", Tools: "100", "Valve Hardware": "100", Valve: "145", "Wheel Weights": "57.4" },
    "12": { Chem: "54", Nut: "100", "Special Tools": "34", Tech: "100", Tools: "67", "Valve Hardware": "122", Valve: "67", "Wheel Weights": "21.75" },
    "13": { Chem: "122", Nut: "100", "Special Tools": "100", Tech: "122", Tools: "100", "Valve Hardware": "150", Valve: "148", "Wheel Weights": "21.75" },
    "14": { Chem: "54", Nut: "100", "Special Tools": "34", Tech: "64", Tools: "67", "Valve Hardware": "122", Valve: "67", "Wheel Weights": "21.75" },
    "15": { Chem: "122", Nut: "87", "Special Tools": "100", Tech: "122", Tools: "122", "Valve Hardware": "100", Valve: "100", "Wheel Weights": "87.3" },
    "19": { Chem: "25", Nut: "67", "Special Tools": "20", Tech: "122", Tools: "54", "Valve Hardware": "54", Valve: "35", "Wheel Weights": "33" },
    "20": { Chem: "20", Nut: "30", "Special Tools": "10", Tech: "35", Tools: "30", "Valve Hardware": "35", Valve: "11", "Wheel Weights": "19.86" },
    "4": { Chem: "122", Nut: "134", "Special Tools": "102", Tech: "122", Tools: "67", "Valve Hardware": "100", Valve: "150", "Wheel Weights": "66.7" },
    "6": { Chem: "42", Nut: "67", "Special Tools": "47", Tech: "122", Tools: "67", "Valve Hardware": "150", Valve: "42", "Wheel Weights": "45.2" },
    "7": { Chem: "54", Nut: "100", "Special Tools": "67", Tech: "122", Tools: "122", "Valve Hardware": "122", Valve: "67", "Wheel Weights": "73.3" },
    "8": { Chem: "67", Nut: "100", "Special Tools": "73", Tech: "100", Tools: "67", "Valve Hardware": "150", Valve: "67", "Wheel Weights": "73.3" },
  };

  const categoryByName = new Map(categories.map((c) => [c.name, c]));
  const panByCode = new Map(pans.map((p) => [p.code, p]));

  for (const [panCode, byCategory] of Object.entries(markupsByPanCode)) {
    const pan = panByCode.get(panCode)!;
    for (const [categoryName, markupPercent] of Object.entries(byCategory)) {
      const category = categoryByName.get(categoryName)!;
      await prisma.panCategoryMarkup.upsert({
        where: { panId_categoryId: { panId: pan.id, categoryId: category.id } },
        update: { markupPercent },
        create: { panId: pan.id, categoryId: category.id, markupPercent },
      });
    }
  }

  // Tax jurisdictions: most business is in Ohio, where county add-on rates
  // vary; Pennsylvania is seeded flat (no county add-on) as a placeholder —
  // adjust/add PA counties (e.g. Allegheny, Philadelphia) from the admin
  // Tax Jurisdictions page if needed. Rates below are placeholders — an
  // admin should confirm actual current rates before relying on them.
  const jurisdictionSeeds = [
    { state: "OH", county: "Franklin", stateRate: "5.75", countyRate: "1.25" },
    { state: "OH", county: "Cuyahoga", stateRate: "5.75", countyRate: "2.25" },
    { state: "PA", county: null, stateRate: "6.00", countyRate: "0" },
  ];
  const jurisdictions = await Promise.all(
    jurisdictionSeeds.map(async (j) => {
      // Not a plain upsert: county is nullable, and SQL unique constraints
      // don't treat two NULLs as equal, so the compound (state, county)
      // unique key can't be relied on to dedupe a null-county row.
      const existing = await prisma.taxJurisdiction.findFirst({ where: { state: j.state, county: j.county } });
      if (existing) return existing;
      return prisma.taxJurisdiction.create({ data: j });
    })
  );
  const jurisdictionByKey = new Map(jurisdictions.map((j) => [`${j.state}::${j.county ?? ""}`, j]));

  const items = await Promise.all(
    [
      { sku: "CHM-001", name: "Bead Sealer", unit: "ea", cost: "4.00", category: "Chem" },
      { sku: "NUT-001", name: "Lug Nut - Chrome 12mm", unit: "ea", cost: "0.35", category: "Nut" },
      { sku: "VLV-001", name: "TR413 Rubber Valve Stem", unit: "ea", cost: "0.20", category: "Valve" },
    ].map((i) => {
      const { category, ...rest } = i;
      return prisma.item.upsert({
        where: { sku: i.sku },
        update: {},
        create: { ...rest, categoryId: categoryByName.get(category)!.id },
      });
    })
  );

  await prisma.customer.upsert({
    where: { id: "seed-customer-1" },
    update: { taxJurisdictionId: jurisdictionByKey.get("OH::Franklin")!.id },
    create: {
      id: "seed-customer-1",
      name: "Big Box Retailer",
      contactName: "Jordan Buyer",
      phone: "555-010-0001",
      email: "jordan@bigbox.example.com",
      address: "1 Commerce Way, Anytown, USA",
      panId: panByCode.get("4")!.id,
      taxJurisdictionId: jurisdictionByKey.get("OH::Franklin")!.id,
    },
  });

  await prisma.customer.upsert({
    where: { id: "seed-customer-2" },
    update: { taxJurisdictionId: jurisdictionByKey.get("OH::Cuyahoga")!.id },
    create: {
      id: "seed-customer-2",
      name: "Corner Store",
      contactName: "Pat Owner",
      phone: "555-010-0002",
      email: "pat@cornerstore.example.com",
      address: "42 Main St, Anytown, USA",
      panId: panByCode.get("19")!.id,
      taxJurisdictionId: jurisdictionByKey.get("OH::Cuyahoga")!.id,
    },
  });

  await prisma.customer.upsert({
    where: { id: "seed-customer-3" },
    update: { taxJurisdictionId: jurisdictionByKey.get("PA::")!.id },
    create: {
      id: "seed-customer-3",
      name: "Regional Grocer",
      contactName: "Chris Manager",
      phone: "555-010-0003",
      email: "chris@regionalgrocer.example.com",
      address: "88 Market Ave, Anytown, USA",
      panId: panByCode.get("10")!.id,
      taxJurisdictionId: jurisdictionByKey.get("PA::")!.id,
    },
  });

  console.log("Seed complete.");
  console.log("Admins:", admin1.email, admin2.email);
  console.log("Salesmen:", salesmen.map((s) => s.email).join(", "));
  console.log("Categories:", categoryNames.join(", "));
  console.log("PANs seeded:", panCodes.join(", "), "(full markup table loaded for all PANs/categories)");
  console.log(
    "Tax jurisdictions:",
    jurisdictions.map((j) => `${j.state}${j.county ? "/" + j.county : ""}`).join(", "),
    "(placeholder rates — confirm actual current rates)"
  );
  console.log("Items:", items.map((i) => i.sku).join(", "));
  console.log("All seeded users' password: ChangeMe123!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
