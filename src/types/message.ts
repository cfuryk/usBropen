import type { Timestamp } from 'firebase/firestore'

<<<<<<< HEAD
export type AlertType = 'positive' | 'negative' | 'leader' | 'correction'

=======
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
export interface RoundMessage {
  messageId: string
  uid: string
  displayName: string
  text: string
  createdAt: Timestamp
<<<<<<< HEAD
  isAlert?: boolean
  alertType?: AlertType
=======
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
}
