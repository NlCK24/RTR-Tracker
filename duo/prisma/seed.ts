// `npm run db:seed` — creates a demo couple you can sign in as
// (demo times use this machine's time zone; override with TZ=America/Chicago npm run db:seed):
//   alex@demo.duo / demo1234   and   sam@demo.duo / demo1234
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { seedDemo } from "../src/lib/demo";
import { inviteCode } from "../src/lib/crypto";

const db = new PrismaClient();

async function main() {
  const existing = await db.user.findUnique({ where: { email: "alex@demo.duo" } });
  if (existing?.householdId) {
    await db.household.delete({ where: { id: existing.householdId } });
    await db.user.deleteMany({ where: { email: { in: ["alex@demo.duo", "sam@demo.duo"] } } });
  }
  const hh = await db.household.create({ data: { name: "Alex & Sam", inviteCode: inviteCode(), latitude: 40.7128, longitude: -74.006 } });
  const passwordHash = await bcrypt.hash("demo1234", 11);
  const alex = await db.user.create({ data: { email: "alex@demo.duo", name: "Alex", passwordHash, color: "sky", householdId: hh.id } });
  const sam = await db.user.create({ data: { email: "sam@demo.duo", name: "Sam", passwordHash, color: "rose", householdId: hh.id } });
  await seedDemo(db, hh.id, { me: alex.id, partner: sam.id });
  console.log(`Seeded "${hh.name}" (invite code ${hh.inviteCode}). Sign in as alex@demo.duo / demo1234 or sam@demo.duo / demo1234`);
}

main().finally(() => db.$disconnect());
