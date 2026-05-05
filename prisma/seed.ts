// import { uuidv7 } from "uuidv7";
// import fs from "fs";
// import path from "path";
// import { prisma } from "../src/lib/prisma";

// async function main() {
//   console.log("🌱 Starting seeding...");

//   // 1. Read the JSON file
//   const filePath = path.join(__dirname, "../../utils/seed_profiles.json");
//   const rawData = fs.readFileSync(filePath, "utf-8");
//   const profiles = JSON.parse(rawData);

//   let addedCount = 0;
//   let skippedCount = 0;

//   for (const p of profiles) {
//     const sanitizedName = p.name.toLowerCase().trim();

//     try {
//       // 2. Use upsert: Update nothing if exists, Create if not
//       await prisma.profile.upsert({
//         where: { name: sanitizedName },
//         update: {
//           countryName: p.country_name || "",
//         },
//         create: {
//           id: p.id || uuidv7(),
//           name: sanitizedName,
//           gender: p.gender,
//           genderProbability: p.gender_probability,
//           countryName: p.country_name || "",
//           age: p.age,
//           ageGroup: p.age_group,
//           countryId: p.country_id,
//           countryProbability: p.country_probability,
//           createdAt: p.created_at ? new Date(p.created_at) : new Date(),
//         },
//       });
//       addedCount++;
//     } catch (error) {
//       console.error(`Failed to seed profile: ${sanitizedName}`, error);
//       skippedCount++;
//     }
//   }

//   console.log(
//     `✅ Seeding finished. Processed: ${addedCount}, Errors: ${skippedCount}`,
//   );
// }

// main()
//   .catch((e) => {
//     console.error(e);
//     process.exit(1);
//   })
//   .finally(async () => {
//     await prisma.$disconnect();
//   });
