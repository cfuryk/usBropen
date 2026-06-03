import {
  collection, doc, addDoc, updateDoc, getDoc, getDocs,
  query, where, orderBy, serverTimestamp, Timestamp,
} from 'firebase/firestore'
import { db } from '@/config/firebase'
import type { ScrambleRound, ScramblePlayer, ScrambleHole } from '@/types/scramble'

export const scrambleService = {
  // Players
  async listPlayers(): Promise<ScramblePlayer[]> {
    const snap = await getDocs(query(collection(db, 'scramblePlayers'), orderBy('name', 'asc')))
    return snap.docs.map((d) => ({ playerId: d.id, ...d.data() }) as ScramblePlayer)
  },

  async createPlayer(name: string, createdBy: string): Promise<ScramblePlayer> {
    const ref = await addDoc(collection(db, 'scramblePlayers'), {
      name: name.trim(),
      createdBy,
      createdAt: serverTimestamp(),
    })
    await updateDoc(ref, { playerId: ref.id })
    return { playerId: ref.id, name: name.trim(), createdBy }
  },

  // Rounds
  async createRound(courseId: string, courseName: string, playerIds: string[], createdBy: string): Promise<string> {
    const ref = await addDoc(collection(db, 'scrambleRounds'), {
      courseId,
      courseName,
      date: Timestamp.now(),
      playerIds,
      holes: {},
      status: 'in_progress',
      createdBy,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
    await updateDoc(ref, { roundId: ref.id })
    return ref.id
  },

  async getRound(roundId: string): Promise<ScrambleRound | null> {
    const snap = await getDoc(doc(db, 'scrambleRounds', roundId))
    if (!snap.exists()) return null
    return { roundId: snap.id, ...snap.data() } as ScrambleRound
  },

  async listRounds(createdBy: string): Promise<ScrambleRound[]> {
    const snap = await getDocs(
      query(collection(db, 'scrambleRounds'), where('createdBy', '==', createdBy), orderBy('date', 'desc'))
    )
    return snap.docs.map((d) => ({ roundId: d.id, ...d.data() }) as ScrambleRound)
  },

  async saveHole(roundId: string, holeNum: number, hole: ScrambleHole): Promise<void> {
    await updateDoc(doc(db, 'scrambleRounds', roundId), {
      [`holes.${holeNum}`]: hole,
      updatedAt: serverTimestamp(),
    })
  },

  async completeRound(roundId: string): Promise<void> {
    await updateDoc(doc(db, 'scrambleRounds', roundId), {
      status: 'completed',
      updatedAt: serverTimestamp(),
    })
  },
}
