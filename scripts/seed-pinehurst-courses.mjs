/**
 * One-time script — creates three Pinehurst CC courses in Firestore.
 *
 *   Pinehurst CC — No. 10    (18 holes, White tee, 6439 yds, 71.5/137)
 *   Pinehurst CC — The Cradle (9 holes, Mens tee, 789 yds, 25.0/74)
 *   Pinehurst CC — Thistle Dhu (18-hole putting course, 360 yds, 18.0/113)
 *
 * Usage:
 *   node scripts/seed-pinehurst-courses.mjs
 *
 * Reads Firebase config from .env in the project root.
 * Requires SEED_EMAIL and SEED_PASSWORD in .env for auth.
 * Safe to re-run — skips any course that already exists by name.
 */

import { readFileSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'
import { initializeApp } from 'firebase/app'
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth'
import {
  getFirestore,
  collection,
  doc,
  addDoc,
  updateDoc,
  getDocs,
  query,
  where,
  Timestamp,
} from 'firebase/firestore'

// ─── Load .env ────────────────────────────────────────────────────────────────
const __dir = dirname(fileURLToPath(import.meta.url))
const envPath = resolve(__dir, '../.env')
const envVars = {}
try {
  const raw = readFileSync(envPath, 'utf-8')
  for (const line of raw.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq === -1) continue
    const key = trimmed.slice(0, eq).trim()
    const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '')
    envVars[key] = val
  }
} catch {
  console.error('Could not read .env file at', envPath)
  process.exit(1)
}

function env(key) {
  const v = envVars[key]
  if (!v) { console.error(`Missing env var: ${key}`); process.exit(1) }
  return v
}

const app = initializeApp({
  apiKey:            env('VITE_FIREBASE_API_KEY'),
  authDomain:        env('VITE_FIREBASE_AUTH_DOMAIN'),
  projectId:         env('VITE_FIREBASE_PROJECT_ID'),
  storageBucket:     env('VITE_FIREBASE_STORAGE_BUCKET'),
  messagingSenderId: env('VITE_FIREBASE_MESSAGING_SENDER_ID'),
  appId:             env('VITE_FIREBASE_APP_ID'),
})
const auth = getAuth(app)
const db   = getFirestore(app)

const SEED_EMAIL    = envVars['SEED_EMAIL']
const SEED_PASSWORD = envVars['SEED_PASSWORD']
if (!SEED_EMAIL || !SEED_PASSWORD) {
  console.error('Add SEED_EMAIL and SEED_PASSWORD to your .env file.')
  process.exit(1)
}
console.log(`\n🔐 Signing in as ${SEED_EMAIL}...`)
const cred = await signInWithEmailAndPassword(auth, SEED_EMAIL, SEED_PASSWORD)
const CREATOR_UID = cred.user.uid
console.log(`   Signed in (uid: ${CREATOR_UID})`)

// ─── Course definitions ───────────────────────────────────────────────────────

const courses = [
  // ── No. 10 ─────────────────────────────────────────────────────────────────
  {
    name: 'Pinehurst CC — No. 10',
    tees: [
      {
        teeId:   'pinehurst-no10-white',
        name:    'White',
        par:     70,
        yardage: 6439,
        rating:  71.5,
        slope:   137,
        holes: [
          { number:  1, par: 4, yardage: 400, handicap:  5 },
          { number:  2, par: 3, yardage: 163, handicap: 13 },
          { number:  3, par: 5, yardage: 532, handicap: 11 },
          { number:  4, par: 4, yardage: 308, handicap: 15 },
          { number:  5, par: 4, yardage: 374, handicap:  9 },
          { number:  6, par: 4, yardage: 437, handicap:  1 },
          { number:  7, par: 3, yardage: 122, handicap: 17 },
          { number:  8, par: 4, yardage: 357, handicap:  7 },
          { number:  9, par: 4, yardage: 439, handicap:  3 },
          { number: 10, par: 5, yardage: 585, handicap:  6 },
          { number: 11, par: 3, yardage: 170, handicap: 14 },
          { number: 12, par: 5, yardage: 494, handicap: 16 },
          { number: 13, par: 4, yardage: 483, handicap:  2 },
          { number: 14, par: 3, yardage: 224, handicap: 10 },
          { number: 15, par: 4, yardage: 361, handicap: 12 },
          { number: 16, par: 4, yardage: 443, handicap:  4 },
          { number: 17, par: 3, yardage: 142, handicap: 18 },
          { number: 18, par: 4, yardage: 405, handicap:  8 },
        ],
      },
    ],
  },

  // ── The Cradle (9-hole par-3) ───────────────────────────────────────────────
  {
    name: 'Pinehurst CC — The Cradle',
    tees: [
      {
        teeId:   'pinehurst-cradle-mens',
        name:    'Mens',
        par:     27,
        yardage: 789,
        rating:  25.0,
        slope:   74,
        holes: [
          { number: 1, par: 3, yardage: 113, handicap:  1 },
          { number: 2, par: 3, yardage:  85, handicap:  9 },
          { number: 3, par: 3, yardage:  66, handicap:  5 },
          { number: 4, par: 3, yardage: 127, handicap: 11 },
          { number: 5, par: 3, yardage:  56, handicap:  3 },
          { number: 6, par: 3, yardage:  58, handicap: 13 },
          { number: 7, par: 3, yardage:  92, handicap: 15 },
          { number: 8, par: 3, yardage:  80, handicap:  7 },
          { number: 9, par: 3, yardage: 112, handicap: 17 },
        ],
      },
    ],
  },

  // ── Thistle Dhu (18-hole putting course) ───────────────────────────────────
  {
    name: 'Pinehurst CC — Thistle Dhu',
    tees: [
      {
        teeId:   'pinehurst-thistle-dhu-mens',
        name:    'Mens',
        par:     36,
        yardage: 360,
        rating:  18.0,
        slope:   113,
        holes: [
          { number:  1, par: 2, yardage: 20, handicap:  1 },
          { number:  2, par: 2, yardage: 20, handicap:  3 },
          { number:  3, par: 2, yardage: 20, handicap:  5 },
          { number:  4, par: 2, yardage: 20, handicap:  7 },
          { number:  5, par: 2, yardage: 20, handicap:  9 },
          { number:  6, par: 2, yardage: 20, handicap: 11 },
          { number:  7, par: 2, yardage: 20, handicap: 13 },
          { number:  8, par: 2, yardage: 20, handicap: 15 },
          { number:  9, par: 2, yardage: 20, handicap: 17 },
          { number: 10, par: 2, yardage: 20, handicap:  2 },
          { number: 11, par: 2, yardage: 20, handicap:  4 },
          { number: 12, par: 2, yardage: 20, handicap:  6 },
          { number: 13, par: 2, yardage: 20, handicap:  8 },
          { number: 14, par: 2, yardage: 20, handicap: 10 },
          { number: 15, par: 2, yardage: 20, handicap: 12 },
          { number: 16, par: 2, yardage: 20, handicap: 14 },
          { number: 17, par: 2, yardage: 20, handicap: 16 },
          { number: 18, par: 2, yardage: 20, handicap: 18 },
        ],
      },
    ],
  },
]

// ─── Write to Firestore ───────────────────────────────────────────────────────

const NOW = Timestamp.now()

for (const course of courses) {
  console.log(`\n⛳ Checking for existing "${course.name}"...`)
  const existing = await getDocs(query(collection(db, 'courses'), where('name', '==', course.name)))
  if (!existing.empty) {
    console.log(`   ⚠  Already exists (id: ${existing.docs[0].id}). Skipping.`)
    continue
  }

  const ref = await addDoc(collection(db, 'courses'), {
    name:      course.name,
    createdBy: CREATOR_UID,
    tees:      course.tees,
    createdAt: NOW,
    updatedAt: NOW,
  })
  await updateDoc(ref, { courseId: ref.id })

  const tee = course.tees[0]
  console.log(`   ✅ Created (id: ${ref.id})`)
  console.log(`      Tee: ${tee.name} — ${tee.holes.length} holes, ${tee.yardage} yds, par ${tee.par}, ${tee.rating}/${tee.slope}`)
}

console.log('\nDone.')
process.exit(0)
