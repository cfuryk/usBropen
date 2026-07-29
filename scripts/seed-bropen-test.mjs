/**
 * Bropen Test Seed — clones US Bropen event rounds with 15 holes of active scores
 * so you can verify all score calculations without finalising anything.
 *
 * Usage:
 *   node scripts/seed-bropen-test.mjs              # clone the most recent Bropen event
 *   node scripts/seed-bropen-test.mjs --clean       # delete all test rounds created by this script
 *
 * All created docs are tagged __testRound: true for easy cleanup.
 * The original event and rounds are never modified.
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
  setDoc,
  addDoc,
  updateDoc,
  getDoc,
  getDocs,
  deleteDoc,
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
  console.error('Could not read .env at', envPath)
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
const db = getFirestore(app)

const SEED_EMAIL    = envVars['SEED_EMAIL']
const SEED_PASSWORD = envVars['SEED_PASSWORD']
if (!SEED_EMAIL || !SEED_PASSWORD) {
  console.error('Add SEED_EMAIL and SEED_PASSWORD to your .env file.')
  process.exit(1)
}
console.log(`\n🔐 Signing in as ${SEED_EMAIL}...`)
const cred = await signInWithEmailAndPassword(auth, SEED_EMAIL, SEED_PASSWORD)
const CREATOR_UID = cred.user.uid
console.log(`  Signed in (uid: ${CREATOR_UID})`)

const NOW = Timestamp.now()
const HOLES_TO_SCORE = 15

// ─── Helpers ──────────────────────────────────────────────────────────────────

function courseHandicap(index, slope = 113, rating = 72, par = 72) {
  return Math.round(index * (slope / 113) + (rating - par))
}

function strokeAllocation(courseHcp, holes) {
  return holes.map((h) => (h.handicap <= courseHcp ? 1 : 0))
}

function holeGross(holePar, courseHcp) {
  const base = holePar + Math.round(courseHcp / 18)
  const roll = Math.random()
  const jitter = roll < 0.20 ? -1 : roll > 0.80 ? 1 : 0
  return Math.max(1, base + jitter)
}

function buildPartialScores(holes, courseHcp, holesPlayed) {
  const sa = strokeAllocation(courseHcp, holes)
  return holes.slice(0, holesPlayed).map((h, i) => {
    const gross = holeGross(h.par, courseHcp)
    return { hole: h.number, grossScore: gross, netScore: gross - sa[i] }
  })
}

// ─── Find the most recent US Bropen event ────────────────────────────────────

async function findBropenEvent() {
  const snap = await getDocs(collection(db, 'events'))
  const events = snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((e) => e.name?.toLowerCase().includes('bropen'))
    .sort((a, b) => {
      const tA = a.date?.toMillis?.() ?? 0
      const tB = b.date?.toMillis?.() ?? 0
      return tB - tA   // most recent first
    })

  if (events.length === 0) {
    console.error('❌ No event with "Bropen" in its name found in Firestore.')
    console.error('   Make sure the event exists before running this script.')
    process.exit(1)
  }

  if (events.length > 1) {
    console.log(`  Found ${events.length} Bropen events — using most recent: "${events[0].name}"`)
  }
  return events[0]
}

// ─── Fetch course holes for a given courseId + teeId ────────────────────────

async function getCourseHoles(courseId, teeId) {
  const courseSnap = await getDoc(doc(db, 'courses', courseId))
  if (!courseSnap.exists()) return null
  const data = courseSnap.data()
  const tee = data.tees?.find((t) => t.teeId === teeId)
  return tee ?? null
}

// ─── Fetch real user display name ────────────────────────────────────────────

async function getUserName(uid) {
  const snap = await getDoc(doc(db, 'users', uid))
  if (!snap.exists()) return uid
  return snap.data().displayName ?? uid
}

// ─── Clone one round as an active test round ─────────────────────────────────

async function cloneRoundAsTest(sourceRound, eventHandicaps, roundIndex) {
  const { courseId, teeId, courseName, teeName, teeYardage, teeRating, teeSlope,
          scoringFormat, roundType, match, teamAssignments, memberIds } = sourceRound

  // Fetch hole data so we can compute stroke allocation
  const tee = await getCourseHoles(courseId, teeId)
  const holes = tee?.holes ?? []
  const slope = tee?.slope ?? 113
  const rating = tee?.rating ?? 72
  const par = tee?.par ?? 72

  if (holes.length === 0) {
    console.warn(`  ⚠  No hole data found for course ${courseId} tee ${teeId} — stroke allocation will be zeroed`)
  }

  // Fetch original groups to preserve grouping structure
  const origGroupsSnap = await getDocs(collection(db, 'rounds', sourceRound.roundId, 'groups'))
  const origGroups = origGroupsSnap.docs.map((d) => ({ id: d.id, ...d.data() }))

  const testName = `[TEST] ${sourceRound.name}`

  // Create the test round (active status — scores are in flight)
  const roundRef = await addDoc(collection(db, 'rounds'), {
    name: testName,
    courseId,
    courseName,
    teeId,
    teeName,
    ...(teeYardage != null ? { teeYardage } : {}),
    ...(teeRating  != null ? { teeRating  } : {}),
    ...(teeSlope   != null ? { teeSlope   } : {}),
    date: Timestamp.fromDate(new Date()),
    scoringFormat,
    roundType,
    isPrivate: true,
    createdBy: CREATOR_UID,
    status: 'active',
    eventId: null,       // test round is standalone — handicaps copied directly onto score docs
    groupIds: [],
    memberIds: memberIds ?? [],
    teamAssignments: teamAssignments ?? null,
    ...(match ? { match } : {}),
    __testRound: true,
    createdAt: NOW,
    updatedAt: NOW,
  })
  await updateDoc(roundRef, { roundId: roundRef.id })
  const roundId = roundRef.id

  const allGroupIds = []

  for (let gi = 0; gi < origGroups.length; gi++) {
    const origGroup = origGroups[gi]
    const golferIds = origGroup.golferIds ?? []

    const groupRef = await addDoc(collection(db, 'rounds', roundId, 'groups'), {
      roundId,
      name: origGroup.name ?? `Group ${gi + 1}`,
      golferIds,
      teams: origGroup.teams ?? null,
      status: 'active',
      groupAdminId: golferIds[0] ?? CREATOR_UID,
      __testRound: true,
      createdAt: NOW,
      updatedAt: NOW,
    })
    await updateDoc(groupRef, { groupId: groupRef.id })
    const groupId = groupRef.id
    allGroupIds.push(groupId)

    // Write partial scores for each golfer (HOLES_TO_SCORE holes)
    for (const uid of golferIds) {
      const handicapIndex = eventHandicaps[uid] ?? 0
      const chp = courseHandicap(handicapIndex, slope, rating, par)
      const sa = strokeAllocation(chp, holes.length > 0 ? holes : Array.from({ length: 18 }, (_, i) => ({ handicap: i + 1 })))
      const partial = buildPartialScores(
        holes.length > 0 ? holes : Array.from({ length: 18 }, (_, i) => ({ number: i + 1, par: 4, handicap: i + 1 })),
        chp,
        HOLES_TO_SCORE,
      )
      const golferName = await getUserName(uid)

      await setDoc(doc(db, 'rounds', roundId, 'groups', groupId, 'scores', uid), {
        golferId: uid,
        golferName,
        courseHandicap: chp,
        strokeAllocation: sa,
        scores: partial,
        totalGross: partial.reduce((s, h) => s + h.grossScore, 0),
        totalNet:   partial.reduce((s, h) => s + h.netScore,   0),
        signedAt: null,
        signedBy: null,
        isLocked: false,
        updatedAt: NOW,
      })
    }
  }

  await updateDoc(roundRef, { groupIds: allGroupIds })

  console.log(`  ✓ "${testName}"`)
  console.log(`    ${origGroups.length} group(s), ${memberIds?.length ?? 0} golfers, ${HOLES_TO_SCORE} holes scored`)
  console.log(`    Detail:  /rounds/${roundId}`)
  return roundId
}

// ─── Seed ─────────────────────────────────────────────────────────────────────

async function seedTest() {
  console.log('\n🔍 Finding US Bropen event...')
  const event = await findBropenEvent()
  console.log(`  Event: "${event.name}" (${event.id})`)
  console.log(`  Rounds in event: ${event.roundIds?.length ?? 0}`)

  if (!event.roundIds || event.roundIds.length === 0) {
    console.error('❌ Event has no roundIds. Nothing to clone.')
    process.exit(1)
  }

  const eventHandicaps = event.handicaps ?? {}
  const handicapCount = Object.keys(eventHandicaps).length
  console.log(`  Handicaps set for ${handicapCount} golfer(s)`)

  console.log(`\n⛳ Cloning ${event.roundIds.length} round(s) with ${HOLES_TO_SCORE} holes of scores...\n`)

  for (let i = 0; i < event.roundIds.length; i++) {
    const roundId = event.roundIds[i]
    const roundSnap = await getDoc(doc(db, 'rounds', roundId))
    if (!roundSnap.exists()) {
      console.warn(`  ⚠  Round ${roundId} not found — skipping`)
      continue
    }
    const round = { roundId, ...roundSnap.data() }
    await cloneRoundAsTest(round, eventHandicaps, i)
  }

  console.log('\n✅ Test rounds created. Find them tagged "[TEST]" in the app.')
  console.log('   When done, run:  node scripts/seed-bropen-test.mjs --clean')
}

// ─── Clean ────────────────────────────────────────────────────────────────────

async function cleanTest() {
  console.log('\n🧹 Cleaning test rounds...')

  const q = query(collection(db, 'rounds'), where('__testRound', '==', true))
  const snap = await getDocs(q)

  if (snap.empty) {
    console.log('  Nothing to clean.')
    return
  }

  for (const roundDoc of snap.docs) {
    const roundId = roundDoc.id
    const groupsSnap = await getDocs(collection(db, 'rounds', roundId, 'groups'))
    for (const groupDoc of groupsSnap.docs) {
      const scoresSnap = await getDocs(collection(db, 'rounds', roundId, 'groups', groupDoc.id, 'scores'))
      for (const scoreDoc of scoresSnap.docs) await deleteDoc(scoreDoc.ref)
      await deleteDoc(groupDoc.ref)
    }
    const sideBetsSnap = await getDocs(collection(db, 'rounds', roundId, 'sideBets'))
    for (const sbDoc of sideBetsSnap.docs) await deleteDoc(sbDoc.ref)
    await deleteDoc(roundDoc.ref)
    console.log(`  ✓ Deleted test round ${roundId} ("${roundDoc.data().name}")`)
  }

  console.log('\n✅ All test rounds removed.')
}

// ─── Entry point ──────────────────────────────────────────────────────────────
const clean = process.argv.includes('--clean')
try {
  if (clean) await cleanTest()
  else       await seedTest()
  process.exit(0)
} catch (err) {
  console.error('\n❌ Error:', err)
  process.exit(1)
}
