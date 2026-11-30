// Moves the doctor profiles that used to be hardcoded in the website (Dr. Shahzad, Dr. Shivani,
// Dr. Abdul Salik, Dr. Saman Wasi) into MongoDB, so every profile page is built from admin data.
//
// Run it ONCE, right after deploying this backend and before deploying the new website: the old website
// showed this data instead of what was in MongoDB, so by default it overwrites those doctors' text fields.
//
// Usage: npm run migrate:doctor-profiles                  -> overwrites with scripts/data/doctor-profiles.json
//        npm run migrate:doctor-profiles -- --only-empty  -> fills only fields that are still empty
//        npm run migrate:doctor-profiles -- --dry         -> prints what would change, writes nothing
//
// The doctor's photo, schedule, slot plan, visibility and display order are never touched.
// A doctor that isn't in the database yet (matched by slug, old slug or id) is created and shown,
// as the old website already listed them (Dr. Saman Wasi) — add their photo in the admin panel.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../config/database.js';
import { connectCache, cacheDel, disconnectCache } from '../config/cache.js';
import Doctor from '../modules/doctor/doctor.model.js';
import { PUBLIC_LIST_KEY } from '../modules/doctor/doctor.service.js';

const DATA_FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'data', 'doctor-profiles.json');
const onlyEmpty = process.argv.includes('--only-empty');
const dry = process.argv.includes('--dry');

// Is a stored value "empty" (so --only-empty may fill it)?
function isEmpty(value) {
  if (value == null || value === '' || value === 0) return true;
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === 'object') return Object.values(value).every(isEmpty);
  return false;
}

async function findDoctor({ slugs, ids }) {
  const validIds = ids.filter((id) => mongoose.isValidObjectId(id));
  return Doctor.findOne({
    $or: [{ slug: { $in: slugs } }, { aliasSlugs: { $in: slugs } }, ...(validIds.length ? [{ _id: { $in: validIds } }] : [])],
  });
}

async function migrate() {
  const profiles = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  await connectDB();
  connectCache();

  let updated = 0;
  let created = 0;
  for (const { match, data } of profiles) {
    const doctor = await findDoctor(match);
    const { slug, ...fields } = data;

    if (!doctor) {
      const aliasSlugs = match.slugs.filter((s) => s !== slug);
      console.log(`  create ${slug} (no photo yet — upload one in the admin panel)`);
      if (!dry) {
        const last = await Doctor.findOne().sort({ order: -1 }).select('order').lean();
        await Doctor.create({ ...data, aliasSlugs, isActive: true, order: (last?.order ?? 0) + 1 });
      }
      created++;
      continue;
    }

    const changed = [];
    for (const [key, value] of Object.entries(fields)) {
      if (!onlyEmpty || isEmpty(doctor.get(key))) {
        doctor.set(key, value);
        if (doctor.isModified(key)) changed.push(key);
      }
    }
    // Old profile URLs (?id=dr-shivani …) keep working, whatever the current slug is
    const aliases = match.slugs.filter((s) => s !== doctor.slug && !doctor.aliasSlugs.includes(s));
    if (aliases.length) {
      // Skip any alias that is already another doctor's slug or alias
      const taken = await Doctor.find({
        _id: { $ne: doctor._id },
        $or: [{ slug: { $in: aliases } }, { aliasSlugs: { $in: aliases } }],
      }).select('slug aliasSlugs').lean();
      const used = new Set(taken.flatMap((d) => [d.slug, ...(d.aliasSlugs || [])]));
      const free = aliases.filter((a) => !used.has(a));
      if (free.length) {
        doctor.aliasSlugs = [...doctor.aliasSlugs, ...free];
        changed.push('aliasSlugs');
      }
    }

    if (!changed.length) {
      console.log(`  skip ${doctor.slug} (nothing to change)`);
      continue;
    }
    console.log(`  update ${doctor.slug}: ${changed.join(', ')}`);
    if (!dry) await doctor.save();
    updated++;
  }

  console.log(`${dry ? '[dry run] ' : ''}Doctor profiles: ${updated} updated, ${created} created`);
  if (!dry) {
    // Give Redis a moment to connect so the stale public list is cleared
    await new Promise((r) => setTimeout(r, 1000));
    await cacheDel(PUBLIC_LIST_KEY);
  }
}

migrate()
  .catch((err) => {
    console.error('Migration failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => Promise.all([disconnectDB(), disconnectCache()]));
