import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('⚠️ Wiping profiles table...');

  const deleted = await prisma.profile.deleteMany({});

  console.log(`✅ Deleted ${deleted.count} profiles`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
