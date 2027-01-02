import {
  collection,
  doc,
  addDoc,
  updateDoc,
  getDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp,
  Timestamp,
  arrayUnion,
  arrayRemove,
  deleteField,
} from 'firebase/firestore'
import { db } from '@/config/firebase'
import type { GolfEvent, EventFormData, EventStatus } from '@/types'
import { localDateFromString } from '@/lib/formatters'
import { userService } from './userService'

export const eventService = {
  async createEvent(data: EventFormData, createdBy: string): Promise<string> {
    const ref = await addDoc(collection(db, 'events'), {
      name: data.name,
      description: data.description,
      type: data.type,
      createdBy,
      status: 'upcoming' as EventStatus,
      roundIds: [],
      memberIds: [createdBy],
      handicaps: { [createdBy]: 0 },
      isPrivate: data.isPrivate,
      date: Timestamp.fromDate(localDateFromString(data.date)),
      endDate: data.endDate ? Timestamp.fromDate(localDateFromString(data.endDate)) : null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
    await updateDoc(ref, { eventId: ref.id })
    return ref.id
  },

  async getEvent(eventId: string): Promise<GolfEvent | null> {
    const snap = await getDoc(doc(db, 'events', eventId))
    if (!snap.exists()) return null
    return { eventId: snap.id, ...snap.data() } as GolfEvent
  },

  onEventSnapshot(eventId: string, callback: (event: GolfEvent | null) => void): () => void {
    return onSnapshot(doc(db, 'events', eventId), (snap) => {
      callback(snap.exists() ? ({ eventId: snap.id, ...snap.data() } as GolfEvent) : null)
    })
  },

  onTeeSheetEventsSnapshot(callback: (events: GolfEvent[]) => void): () => void {
    const q = query(
      collection(db, 'events'),
      where('isPrivate', '==', false),
      where('status', 'in', ['upcoming', 'active']),
      orderBy('date', 'asc'),
    )
    return onSnapshot(q, (snap) => {
      callback(snap.docs.map((d) => ({ eventId: d.id, ...d.data() }) as GolfEvent))
    })
  },

  async updateEvent(eventId: string, data: Partial<EventFormData>): Promise<void> {
    const update: Record<string, unknown> = { ...data, updatedAt: serverTimestamp() }
    if (data.date) update.date = Timestamp.fromDate(localDateFromString(data.date))
    if (data.endDate) update.endDate = Timestamp.fromDate(localDateFromString(data.endDate))
    await updateDoc(doc(db, 'events', eventId), update)
  },

  async addRoundToEvent(eventId: string, roundId: string): Promise<void> {
    await updateDoc(doc(db, 'events', eventId), {
      roundIds: arrayUnion(roundId),
      updatedAt: serverTimestamp(),
    })
  },

  async joinEvent(eventId: string, uid: string): Promise<void> {
    const [profile, event] = await Promise.all([
      userService.getProfile(uid),
      this.getEvent(eventId),
    ])
    const emailKey = profile?.email ? profile.email.replace(/\./g, '_') : null
    const pendingHandicap = emailKey ? (event?.pendingHandicaps?.[emailKey] ?? null) : null
    const handicap = pendingHandicap ?? profile?.teeSheetHandicap ?? 0
    const update: Record<string, unknown> = {
      memberIds: arrayUnion(uid),
      [`handicaps.${uid}`]: handicap,
      updatedAt: serverTimestamp(),
    }
    if (emailKey && event?.pendingHandicaps?.[emailKey] != null) {
      update[`pendingHandicaps.${emailKey}`] = null
    }
    await updateDoc(doc(db, 'events', eventId), update)
    await this.cascadeMemberToRounds(eventId, [uid])
  },

  async updatePendingHandicap(eventId: string, email: string, handicap: number): Promise<void> {
    await updateDoc(doc(db, 'events', eventId), {
      [`pendingHandicaps.${email.replace(/\./g, '_')}`]: handicap,
      updatedAt: serverTimestamp(),
    })
  },

  async linkParticipant(eventId: string, participantEmail: string, uid: string): Promise<void> {
    const emailKey = participantEmail.replace(/\./g, '_')
    const [profile, event] = await Promise.all([
      userService.getProfile(uid),
      this.getEvent(eventId),
    ])
    const pendingHandicap = event?.pendingHandicaps?.[emailKey] ?? null
    const handicap = pendingHandicap ?? profile?.teeSheetHandicap ?? 0
    const update: Record<string, unknown> = {
      memberIds: arrayUnion(uid),
      [`handicaps.${uid}`]: handicap,
      [`linkedParticipants.${emailKey}`]: uid,
      updatedAt: serverTimestamp(),
    }
    if (pendingHandicap != null) {
      update[`pendingHandicaps.${emailKey}`] = null
    }
    await updateDoc(doc(db, 'events', eventId), update)
    await this.cascadeMemberToRounds(eventId, [uid])
  },

  /** Add one or more uids to the memberIds of every round in an event. */
  async cascadeMemberToRounds(eventId: string, uids: string[]): Promise<void> {
    const event = await this.getEvent(eventId)
    if (!event || event.roundIds.length === 0) return
    await Promise.all(
      event.roundIds.map((roundId) =>
        updateDoc(doc(db, 'rounds', roundId), {
          memberIds: arrayUnion(...uids),
          updatedAt: serverTimestamp(),
        })
      )
    )
  },

  /** Add all current event members to a newly created round. */
  async cascadeEventMembersToRound(eventId: string, roundId: string): Promise<void> {
    const event = await this.getEvent(eventId)
    if (!event || event.memberIds.length === 0) return
    await updateDoc(doc(db, 'rounds', roundId), {
      memberIds: arrayUnion(...event.memberIds),
      updatedAt: serverTimestamp(),
    })
  },

  async removeParticipant(eventId: string, uid: string): Promise<void> {
    await updateDoc(doc(db, 'events', eventId), {
      memberIds: arrayRemove(uid),
      [`handicaps.${uid}`]: null,
      updatedAt: serverTimestamp(),
    })
  },

  async updateParticipantHandicap(eventId: string, uid: string, handicap: number): Promise<void> {
    await updateDoc(doc(db, 'events', eventId), {
      [`handicaps.${uid}`]: handicap,
      updatedAt: serverTimestamp(),
    })
  },

  onMyEventsSnapshot(createdBy: string, callback: (events: GolfEvent[]) => void): () => void {
    const q = query(
      collection(db, 'events'),
      where('createdBy', '==', createdBy),
      orderBy('date', 'desc'),
    )
    return onSnapshot(q, (snap) => {
      callback(snap.docs.map((d) => ({ eventId: d.id, ...d.data() }) as GolfEvent))
    })
  },

  onMemberEventsSnapshot(uid: string, callback: (events: GolfEvent[]) => void): () => void {
    const q = query(
      collection(db, 'events'),
      where('memberIds', 'array-contains', uid),
      orderBy('date', 'desc'),
    )
    return onSnapshot(q, (snap) => {
      callback(snap.docs.map((d) => ({ eventId: d.id, ...d.data() }) as GolfEvent))
    })
  },

  onAllEventsSnapshot(callback: (events: GolfEvent[]) => void): () => void {
    return onSnapshot(
      query(collection(db, 'events'), orderBy('date', 'desc')),
      (snap) => {
        callback(snap.docs.map((d) => ({ eventId: d.id, ...d.data() }) as GolfEvent))
      }
    )
  },

  /** Remove all memberIds who are not values in linkedParticipants, keeping the event creator. */
  async removeUnlinkedMembers(eventId: string): Promise<string[]> {
    const event = await this.getEvent(eventId)
    if (!event) return []
    const linkedUids = new Set(Object.values(event.linkedParticipants ?? {}))
    const toRemove = event.memberIds.filter(
      (uid) => uid !== event.createdBy && !linkedUids.has(uid)
    )
    await Promise.all(toRemove.map((uid) => this.removeParticipant(eventId, uid)))
    return toRemove
  },

  async castBestInShowVote(eventId: string, voterUid: string, nomineeName: string): Promise<void> {
    await updateDoc(doc(db, 'events', eventId), {
      [`bestInShowVotes.${voterUid}`]: nomineeName,
      updatedAt: serverTimestamp(),
    })
  },

  async lockBestInShow(eventId: string): Promise<void> {
    await updateDoc(doc(db, 'events', eventId), {
      bestInShowLocked: true,
      updatedAt: serverTimestamp(),
    })
  },

  async unlockBestInShow(eventId: string): Promise<void> {
    await updateDoc(doc(db, 'events', eventId), {
      bestInShowLocked: false,
      updatedAt: serverTimestamp(),
    })
  },

  async clearBestInShowVotes(eventId: string): Promise<void> {
    await updateDoc(doc(db, 'events', eventId), {
      bestInShowVotes: deleteField(),
      updatedAt: serverTimestamp(),
    })
  },
}
