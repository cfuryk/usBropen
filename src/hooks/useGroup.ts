import { useState, useEffect } from 'react'
import { groupService } from '@/services/groupService'
import type { Group } from '@/types'
import type { Timestamp } from 'firebase/firestore'

export function useGroup(roundId: string, groupId: string) {
  const [group, setGroup] = useState<Group | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!roundId || !groupId) return
    const unsub = groupService.onGroupSnapshot(roundId, groupId, (g) => {
      setGroup(g)
      setLoading(false)
    })
    return unsub
  }, [roundId, groupId])

  return { group, loading }
}

export function useGroups(roundId: string, roundDate?: Timestamp) {
  const [groups, setGroups] = useState<Group[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!roundId) return
    const unsub = groupService.onGroupsSnapshot(roundId, (gs) => {
      setGroups(gs)
      setLoading(false)
    }, roundDate)
    return unsub
  }, [roundId, roundDate?.seconds])

  return { groups, loading }
}
