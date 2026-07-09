export type FairnessRating = 'Great' | 'Good' | 'Fair' | 'Poor'

export const FAIRNESS_STYLES: Record<FairnessRating, string> = {
  Great: 'bg-green-500 text-white',
  Good:  'bg-blue-400 text-white',
  Fair:  'bg-yellow-400 text-black',
  Poor:  'bg-danger text-white',
}

export const RATING_ORDER: FairnessRating[] = ['Great', 'Good', 'Fair', 'Poor']

export function groupAvgHandicap(handicaps: (number | null)[]): number | null {
  const hcps = handicaps.filter((h): h is number => h != null)
  if (hcps.length === 0) return null
  return hcps.reduce((s, h) => s + h, 0) / hcps.length
}

export function overallAvgHandicap(allHandicaps: (number | null)[]): number | null {
  return groupAvgHandicap(allHandicaps)
}

export function evaluateGroupFairness(groupAvg: number, overallAvg: number): FairnessRating {
  if (overallAvg === 0) return 'Great'
  const deviation = Math.abs(groupAvg - overallAvg) / overallAvg
  if (deviation <= 0.05) return 'Great'
  if (deviation <= 0.10) return 'Good'
  if (deviation <= 0.15) return 'Fair'
  return 'Poor'
}

export function worstRating(ratings: (FairnessRating | null)[]): FairnessRating | null {
  const valid = ratings.filter((r): r is FairnessRating => r != null)
  if (valid.length === 0) return null
  return valid.reduce((worst, r) =>
    RATING_ORDER.indexOf(r) > RATING_ORDER.indexOf(worst) ? r : worst
  )
}

/**
 * Snake-distribute members sorted by handicap into numGroups, then
 * swap-optimize to minimize variance of group averages.
 * Returns one uid[] per group.
 */
export function buildBalancedGroups(
  members: { uid: string; handicap: number | null }[],
  numGroups: number,
): string[][] {
  if (numGroups === 0) return []
  const withHcp = members.filter((m) => m.handicap != null).sort((a, b) => (a.handicap ?? 0) - (b.handicap ?? 0))
  const withoutHcp = members.filter((m) => m.handicap == null)
  const sorted = [...withHcp, ...withoutHcp]

  const buckets: { uid: string; handicap: number | null }[][] = Array.from({ length: numGroups }, () => [])
  sorted.forEach((member, i) => {
    const row = Math.floor(i / numGroups)
    const col = i % numGroups
    const groupIdx = row % 2 === 0 ? col : numGroups - 1 - col
    buckets[groupIdx].push(member)
  })

  const hcpAvg = (bucket: { uid: string; handicap: number | null }[]) => {
    const hcps = bucket.map((m) => m.handicap ?? 0)
    return hcps.length > 0 ? hcps.reduce((s, h) => s + h, 0) / hcps.length : 0
  }
  const sumSquaredDev = () => {
    const avgs = buckets.map(hcpAvg)
    const overall = avgs.reduce((s, a) => s + a, 0) / avgs.length
    return avgs.reduce((s, a) => s + (a - overall) ** 2, 0)
  }

  let improved = true
  while (improved) {
    improved = false
    for (let gi = 0; gi < buckets.length; gi++) {
      for (let gj = gi + 1; gj < buckets.length; gj++) {
        for (let pi = 0; pi < buckets[gi].length; pi++) {
          for (let pj = 0; pj < buckets[gj].length; pj++) {
            const before = sumSquaredDev()
            const tmp = buckets[gi][pi]; buckets[gi][pi] = buckets[gj][pj]; buckets[gj][pj] = tmp
            const after = sumSquaredDev()
            if (after < before - 1e-9) {
              improved = true
            } else {
              const tmp2 = buckets[gi][pi]; buckets[gi][pi] = buckets[gj][pj]; buckets[gj][pj] = tmp2
            }
          }
        }
      }
    }
  }

  return buckets.map((b) => b.map((m) => m.uid))
}
