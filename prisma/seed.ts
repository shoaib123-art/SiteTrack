import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const password = await bcrypt.hash("Admin1234", 12);

  const tenant = await prisma.tenant.upsert({
    where: { slug: "demo-organisation" },
    update: {},
    create: {
      name: "My Construction Organisation",
      slug: "demo-organisation",
      plan: "PROFESSIONAL",
      status: "ACTIVE",
      primaryColor: "#ea580c",
    },
  });

  await prisma.user.upsert({
    where: { email: "admin@sitetrack.app" },
    update: {},
    create: {
      tenantId: tenant.id,
      name: "Workspace Admin",
      email: "admin@sitetrack.app",
      password,
      role: "ORG_ADMIN",
      status: "ACTIVE",
    },
  });

  console.log("Seeded clean SiteTrack tenant and admin account.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
