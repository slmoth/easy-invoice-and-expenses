import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash("ChangeMe123!", 10);

  const admin1 = await prisma.user.upsert({
    where: { email: "admin1@example.com" },
    update: {},
    create: {
      email: "admin1@example.com",
      passwordHash,
      name: "Alice Admin",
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
  const categoryNames = ["Beverages", "Snacks", "Dry Goods", "Frozen"];
  const categories = await Promise.all(
    categoryNames.map((name) =>
      prisma.category.upsert({ where: { name }, update: {}, create: { name } })
    )
  );

  // Seeds 12 PANs as requested, with a handful of illustrative markups set.
  // Add/edit more from the admin "PANs" and "Pricing" pages — nothing here
  // is hardcoded beyond this sample data.
  const panCodes = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0"));
  const pans = await Promise.all(
    panCodes.map((code) =>
      prisma.pan.upsert({ where: { code }, update: {}, create: { code } })
    )
  );

  // Sample markups: PAN 01 is the "best price" tier, higher PAN numbers pay
  // progressively more. Only a few PANs get seeded markups per category so
  // it's obvious in the admin UI which cells still need to be filled in.
  const sampleMarkupsByPanCode: Record<string, Record<string, string>> = {
    "01": { Beverages: "40", Snacks: "35", "Dry Goods": "30", Frozen: "45" },
    "02": { Beverages: "55", Snacks: "50", "Dry Goods": "45", Frozen: "60" },
    "03": { Beverages: "70", Snacks: "65", "Dry Goods": "60", Frozen: "75" },
  };

  const categoryByName = new Map(categories.map((c) => [c.name, c]));
  const panByCode = new Map(pans.map((p) => [p.code, p]));

  for (const [panCode, byCategory] of Object.entries(sampleMarkupsByPanCode)) {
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

  const items = await Promise.all(
    [
      { sku: "WDG-001", name: "Widget - Small", unit: "ea", cost: "4.00", category: "Snacks" },
      { sku: "WDG-002", name: "Widget - Large", unit: "ea", cost: "9.50", category: "Snacks" },
      { sku: "CASE-24", name: "Case of 24", unit: "case", cost: "48.00", category: "Beverages" },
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
    update: {},
    create: {
      id: "seed-customer-1",
      name: "Big Box Retailer",
      contactName: "Jordan Buyer",
      phone: "555-010-0001",
      email: "jordan@bigbox.example.com",
      address: "1 Commerce Way, Anytown, USA",
      panId: panByCode.get("01")!.id,
    },
  });

  await prisma.customer.upsert({
    where: { id: "seed-customer-2" },
    update: {},
    create: {
      id: "seed-customer-2",
      name: "Corner Store",
      contactName: "Pat Owner",
      phone: "555-010-0002",
      email: "pat@cornerstore.example.com",
      address: "42 Main St, Anytown, USA",
      panId: panByCode.get("03")!.id,
    },
  });

  await prisma.customer.upsert({
    where: { id: "seed-customer-3" },
    update: {},
    create: {
      id: "seed-customer-3",
      name: "Regional Grocer",
      contactName: "Chris Manager",
      phone: "555-010-0003",
      email: "chris@regionalgrocer.example.com",
      address: "88 Market Ave, Anytown, USA",
      panId: panByCode.get("02")!.id,
    },
  });

  console.log("Seed complete.");
  console.log("Admins:", admin1.email, admin2.email);
  console.log("Salesmen:", salesmen.map((s) => s.email).join(", "));
  console.log("Categories:", categoryNames.join(", "));
  console.log("PANs seeded:", panCodes.join(", "), "(markups filled in for 01-03 only)");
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
