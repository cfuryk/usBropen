import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  getDocs,
  onSnapshot,
  serverTimestamp,
  query,
  where,
} from 'firebase/firestore'
import { db } from '@/config/firebase'
import { v4 as uuidv4 } from 'uuid'
import type { Course, CourseFormData, Tee, TeeFormData } from '@/types'

export const courseService = {
  async createCourse(data: CourseFormData, createdBy: string): Promise<string> {
    const ref = await addDoc(collection(db, 'courses'), {
      name: data.name,
      createdBy,
      tees: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
    await updateDoc(ref, { courseId: ref.id })
    return ref.id
  },

  async createCourseWithTees(name: string, tees: Tee[], createdBy: string, apiCourseId?: number): Promise<{ courseId: string; teeIds: string[] }> {
    // Check for existing course with the same API source ID
    if (apiCourseId != null) {
      const existingSnap = await getDocs(query(
        collection(db, 'courses'),
        where('apiCourseId', '==', apiCourseId),
      ))
      if (!existingSnap.empty) {
        const existingDoc = existingSnap.docs[0]
        const existingCourse = { courseId: existingDoc.id, ...existingDoc.data() } as Course

        // Match each incoming tee to an existing tee by name, or add it as new
        const resolvedTeeIds: string[] = []
        const teesToAdd: Tee[] = []

        for (const incomingTee of tees) {
          const match = existingCourse.tees.find(
            (t) => t.name.toLowerCase() === incomingTee.name.toLowerCase(),
          )
          if (match) {
            resolvedTeeIds.push(match.teeId)
          } else {
            teesToAdd.push(incomingTee)
            resolvedTeeIds.push(incomingTee.teeId)
          }
        }

        if (teesToAdd.length > 0) {
          await updateDoc(existingDoc.ref, {
            tees: [...existingCourse.tees, ...teesToAdd],
            updatedAt: serverTimestamp(),
          })
        }

        return { courseId: existingDoc.id, teeIds: resolvedTeeIds }
      }
    }

    // No existing course — create a new one
    const ref = await addDoc(collection(db, 'courses'), {
      name,
      createdBy,
      tees,
      ...(apiCourseId != null ? { apiCourseId } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
    await updateDoc(ref, { courseId: ref.id })
    return { courseId: ref.id, teeIds: tees.map((t) => t.teeId) }
  },

  async getCourse(courseId: string): Promise<Course | null> {
    const snap = await getDoc(doc(db, 'courses', courseId))
    if (!snap.exists()) return null
    return { courseId: snap.id, ...snap.data() } as Course
  },

  async listCourses(): Promise<Course[]> {
    const snap = await getDocs(collection(db, 'courses'))
    return snap.docs.map((d) => ({ courseId: d.id, ...d.data() }) as Course)
  },

  onCoursesSnapshot(callback: (courses: Course[]) => void): () => void {
    return onSnapshot(collection(db, 'courses'), (snap) => {
      callback(snap.docs.map((d) => ({ courseId: d.id, ...d.data() }) as Course))
    })
  },

  async updateCourse(courseId: string, data: Partial<CourseFormData>): Promise<void> {
    await updateDoc(doc(db, 'courses', courseId), {
      ...data,
      updatedAt: serverTimestamp(),
    })
  },

  async addTee(courseId: string, data: TeeFormData): Promise<void> {
    const course = await courseService.getCourse(courseId)
    if (!course) throw new Error('Course not found')
    const newTee: Tee = { teeId: uuidv4(), ...data }
    const tees = [...course.tees, newTee]
    await updateDoc(doc(db, 'courses', courseId), { tees, updatedAt: serverTimestamp() })
  },

  async updateTee(courseId: string, teeId: string, data: TeeFormData): Promise<void> {
    const course = await courseService.getCourse(courseId)
    if (!course) throw new Error('Course not found')
    const tees = course.tees.map((t) => (t.teeId === teeId ? { teeId, ...data } : t))
    await updateDoc(doc(db, 'courses', courseId), { tees, updatedAt: serverTimestamp() })
  },

  async deleteTee(courseId: string, teeId: string): Promise<void> {
    const course = await courseService.getCourse(courseId)
    if (!course) throw new Error('Course not found')
    const tees = course.tees.filter((t) => t.teeId !== teeId)
    await updateDoc(doc(db, 'courses', courseId), { tees, updatedAt: serverTimestamp() })
  },

  async setApiCourseId(courseId: string, apiCourseId: number): Promise<void> {
    await updateDoc(doc(db, 'courses', courseId), { apiCourseId, updatedAt: serverTimestamp() })
  },

  // Merges duplicate course docs into the survivor.
  // survivorId: the course doc to keep (should be the one with apiCourseId).
  // duplicateIds: all other docs with the same name to absorb and delete.
  // Combines tees, then re-points all rounds/scores/scrambleRounds to the survivor.
  async mergeDuplicateCourses(survivorId: string, duplicateIds: string[]): Promise<void> {
    const survivor = await courseService.getCourse(survivorId)
    if (!survivor) throw new Error('Survivor course not found')

    const duplicates = await Promise.all(duplicateIds.map((id) => courseService.getCourse(id)))
    const survivorTeeNames = new Set(survivor.tees.map((t) => t.name.toLowerCase()))
    const extraTees = duplicates
      .flatMap((d) => d?.tees ?? [])
      .filter((t) => !survivorTeeNames.has(t.name.toLowerCase()))
    const mergedTees = [...survivor.tees, ...extraTees]

    await updateDoc(doc(db, 'courses', survivorId), { tees: mergedTees, updatedAt: serverTimestamp() })

    for (const dupId of duplicateIds) {
      // Re-point rounds
      const roundsSnap = await getDocs(query(collection(db, 'rounds'), where('courseId', '==', dupId)))
      for (const d of roundsSnap.docs) await updateDoc(d.ref, { courseId: survivorId })

      // Re-point scores
      const scoresSnap = await getDocs(query(collection(db, 'scores'), where('courseId', '==', dupId)))
      for (const d of scoresSnap.docs) await updateDoc(d.ref, { courseId: survivorId })

      // Re-point scramble rounds
      const scrambleSnap = await getDocs(query(collection(db, 'scrambleRounds'), where('courseId', '==', dupId)))
      for (const d of scrambleSnap.docs) await updateDoc(d.ref, { courseId: survivorId })

      await deleteDoc(doc(db, 'courses', dupId))
    }
  },
}
