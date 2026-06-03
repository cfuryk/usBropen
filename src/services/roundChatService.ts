import {
  collection,
  addDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
} from 'firebase/firestore'
import { db } from '@/config/firebase'
<<<<<<< HEAD
import type { RoundMessage, AlertType } from '@/types'
=======
import type { RoundMessage } from '@/types'
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df

function messagesPath(roundId: string) {
  return collection(db, 'rounds', roundId, 'messages')
}

export const roundChatService = {
  onMessagesSnapshot(roundId: string, callback: (msgs: RoundMessage[]) => void): () => void {
    const q = query(messagesPath(roundId), orderBy('createdAt', 'asc'))
    return onSnapshot(q, (snap) => {
      callback(snap.docs.map((d) => ({ messageId: d.id, ...d.data() }) as RoundMessage))
    })
  },

<<<<<<< HEAD
  async sendMessage(roundId: string, uid: string, displayName: string, text: string, isAlert = false, alertType?: AlertType): Promise<void> {
    const payload: Record<string, unknown> = {
=======
  async sendMessage(roundId: string, uid: string, displayName: string, text: string): Promise<void> {
    await addDoc(messagesPath(roundId), {
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
      uid,
      displayName,
      text: text.trim(),
      createdAt: serverTimestamp(),
<<<<<<< HEAD
    }
    if (isAlert) payload.isAlert = true
    if (alertType) payload.alertType = alertType
    await addDoc(messagesPath(roundId), payload)
=======
    })
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
  },
}
