import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { createPortal } from 'react-dom'
import { courseService } from '@/services/courseService'
import { golfCourseApiService } from '@/services/golfCourseApiService'
import { displayCourseName } from '@/lib/courseApiMapper'
import type { ApiCourse } from '@/services/golfCourseApiService'
import type { Course } from '@/types'
import { Spinner, SectionLabel } from '@/components/ui'
import { TabBar } from '@/components/ui/TabBar'
import { CourseSearchBox } from '@/components/course/CourseSearchBox'
import { Button, List, ListItem, Dialog, DialogButton } from 'konsta/react'

type TabKey = 'merge' | 'link'
type LinkStatus = 'idle' | 'loading' | 'error'

interface LinkMatch { apiId: number; apiName: string }
interface DuplicateGroup { name: string; survivorId: string; duplicateIds: string[]; totalTees: number }

function buildDuplicateGroups(courses: Course[]): DuplicateGroup[] {
  const byName = new Map<string, Course[]>()
  for (const c of courses) {
    const key = c.name.trim().toLowerCase()
    byName.set(key, [...(byName.get(key) ?? []), c])
  }
  const groups: DuplicateGroup[] = []
  for (const [, group] of byName) {
    if (group.length < 2) continue
    const sorted = [...group].sort((a, b) => {
      if (a.apiCourseId != null && b.apiCourseId == null) return -1
      if (b.apiCourseId != null && a.apiCourseId == null) return 1
      return b.tees.length - a.tees.length
    })
    const survivor = sorted[0]
    const duplicates = sorted.slice(1)
    const teeNames = new Set(survivor.tees.map((t) => t.name.toLowerCase()))
    duplicates.flatMap((d) => d.tees).forEach((t) => teeNames.add(t.name.toLowerCase()))
    groups.push({
      name: survivor.name,
      survivorId: survivor.courseId,
      duplicateIds: duplicates.map((d) => d.courseId),
      totalTees: teeNames.size,
    })
  }
  return groups.sort((a, b) => a.name.localeCompare(b.name))
}

export function AdminCourseLinkPage() {
  const navigate = useNavigate()
  const [allCourses, setAllCourses] = useState<Course[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<TabKey>('merge')
  const [linkStatus, setLinkStatus] = useState<Record<string, LinkStatus>>({})
  const [linkMatches, setLinkMatches] = useState<Record<string, LinkMatch>>({})
  const [linkSaving, setLinkSaving] = useState<Record<string, boolean>>({})
  const [mergeSaving, setMergeSaving] = useState<Record<string, boolean>>({})
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchingForId, setSearchingForId] = useState<string | null>(null)

  function openSearch(courseId: string) {
    setSearchingForId(courseId)
    setSearchOpen(true)
  }

  function handleSearchSelect(apiCourse: ApiCourse) {
    if (!searchingForId) return
    setLinkMatches((p) => ({ ...p, [searchingForId]: { apiId: apiCourse.id, apiName: displayCourseName(apiCourse) } }))
    setLinkStatus((p) => ({ ...p, [searchingForId]: 'idle' }))
    setSearchOpen(false)
    setSearchingForId(null)
  }

  useEffect(() => {
    courseService.listCourses().then((all) => {
      setAllCourses(all)
      setLoading(false)
    })
  }, [])

  const duplicateGroups = buildDuplicateGroups(allCourses)

  const unlinked = allCourses
    .filter((c) => c.apiCourseId == null)
    .reduce<Course[]>((acc, c) => {
      const key = c.name.trim().toLowerCase()
      const existing = acc.find((x) => x.name.trim().toLowerCase() === key)
      if (!existing) return [...acc, c]
      return existing.tees.length >= c.tees.length ? acc : [...acc.filter((x) => x !== existing), c]
    }, [])
    .sort((a, b) => a.name.localeCompare(b.name))

  // Switch to link tab automatically once all merges are done
  useEffect(() => {
    if (!loading && duplicateGroups.length === 0 && activeTab === 'merge') {
      setActiveTab('link')
    }
  }, [loading, duplicateGroups.length, activeTab])

  async function handleMerge(group: DuplicateGroup) {
    setMergeSaving((p) => ({ ...p, [group.survivorId]: true }))
    await courseService.mergeDuplicateCourses(group.survivorId, group.duplicateIds)
    const updated = await courseService.listCourses()
    setAllCourses(updated)
    setMergeSaving((p) => ({ ...p, [group.survivorId]: false }))
  }

  async function handleFind(course: Course) {
    setLinkStatus((p) => ({ ...p, [course.courseId]: 'loading' }))
    try {
      const results = await golfCourseApiService.search(course.name)
      if (results.length === 0) { setLinkStatus((p) => ({ ...p, [course.courseId]: 'error' })); return }
      const top = results[0]
      setLinkMatches((p) => ({ ...p, [course.courseId]: { apiId: top.id, apiName: displayCourseName(top) } }))
      setLinkStatus((p) => ({ ...p, [course.courseId]: 'idle' }))
    } catch {
      setLinkStatus((p) => ({ ...p, [course.courseId]: 'error' }))
    }
  }

  async function handleLink(courseId: string, apiId: number) {
    setLinkSaving((p) => ({ ...p, [courseId]: true }))
    const name = allCourses.find((c) => c.courseId === courseId)?.name.trim().toLowerCase()
    const toLink = allCourses.filter((c) => c.name.trim().toLowerCase() === name && c.apiCourseId == null)
    await Promise.all(toLink.map((c) => courseService.setApiCourseId(c.courseId, apiId)))
    const updated = await courseService.listCourses()
    setAllCourses(updated)
    setLinkSaving((p) => ({ ...p, [courseId]: false }))
  }

  function handleSkip(courseId: string) {
    setLinkMatches((p) => { const n = { ...p }; delete n[courseId]; return n })
    setLinkStatus((p) => { const n = { ...p }; delete n[courseId]; return n })
  }

  const tabs = [
    { key: 'merge' as TabKey, label: 'Merge Duplicates', alertCount: duplicateGroups.length },
    { key: 'link' as TabKey, label: 'Link to API', alertCount: unlinked.length },
  ]

  return (
    <div className="flex flex-col gap-4">
      <Button rounded onClick={() => navigate('/admin')}>Back</Button>

      {loading ? (
        <div className="flex justify-center py-8"><Spinner /></div>
      ) : (
        <>
          <TabBar tabs={tabs} active={activeTab} onChange={(k) => setActiveTab(k as TabKey)} />

          {/* Merge tab */}
          {activeTab === 'merge' && (
            <div className="flex flex-col gap-4">
              {duplicateGroups.length === 0 ? (
                <List insetIos strongIos>
                  <ListItem title="No duplicates!" subtitle="All course names are unique." />
                </List>
              ) : (
                <>
                  <SectionLabel>{duplicateGroups.length} duplicate group{duplicateGroups.length !== 1 ? 's' : ''}</SectionLabel>
                  <List insetIos strongIos>
                    {duplicateGroups.map((g) => (
                      <ListItem
                        key={g.survivorId}
                        title={<span className="text-sm font-semibold">{g.name}</span>}
                        subtitle={
                          <span className="text-xs ios:text-white/50">
                            {g.duplicateIds.length + 1} docs → 1 · {g.totalTees} tee{g.totalTees !== 1 ? 's' : ''} combined
                          </span>
                        }
                        after={
                          mergeSaving[g.survivorId] ? (
                            <Spinner size="sm" />
                          ) : (
                            <Button small rounded onClick={() => handleMerge(g)}>Merge</Button>
                          )
                        }
                      />
                    ))}
                  </List>
                </>
              )}
            </div>
          )}

          {/* Link tab */}
          {activeTab === 'link' && (
            <div className="flex flex-col gap-4">
              {unlinked.length === 0 ? (
                <List insetIos strongIos>
                  <ListItem title="All linked!" subtitle="Every course has an API ID assigned." />
                </List>
              ) : (
                <>
                  <SectionLabel>{unlinked.length} course{unlinked.length !== 1 ? 's' : ''} without API link</SectionLabel>
                  <List insetIos strongIos>
                    {unlinked.map((c) => {
                      const status = linkStatus[c.courseId] ?? 'idle'
                      const match = linkMatches[c.courseId]
                      const isSaving = linkSaving[c.courseId]
                      return (
                        <ListItem
                          key={c.courseId}
                          title={<span className="text-sm font-semibold">{c.name}</span>}
                          subtitle={
                            match ? (
                              <span className="text-xs text-blue-400">Match: {match.apiName}</span>
                            ) : status === 'error' ? (
                              <span className="text-xs text-red-400">No match found</span>
                            ) : (
                              <span className="text-xs ios:text-white/40">{c.tees.length} tee{c.tees.length !== 1 ? 's' : ''}</span>
                            )
                          }
                          after={
                            status === 'loading' ? (
                              <Spinner size="sm" />
                            ) : match ? (
                              <div className="flex gap-2 items-center">
                                <button type="button" onClick={() => handleSkip(c.courseId)} className="text-xs ios:text-white/40">
                                  Skip
                                </button>
                                <Button small rounded onClick={() => handleLink(c.courseId, match.apiId)} disabled={isSaving}>
                                  {isSaving ? '…' : 'Link'}
                                </Button>
                              </div>
                            ) : status === 'error' ? (
                              <Button small rounded onClick={() => openSearch(c.courseId)}>
                                Search
                              </Button>
                            ) : (
                              <Button small rounded onClick={() => handleFind(c)}>Find</Button>
                            )
                          }
                        />
                      )
                    })}
                  </List>
                </>
              )}
            </div>
          )}
        </>
      )}

      {createPortal(
        <Dialog opened={searchOpen} onBackdropClick={() => setSearchOpen(false)} title="Search for Course">
          <div className="overflow-y-auto px-4 pb-2" style={{ maxHeight: '50vh' }}>
            <CourseSearchBox onSelect={handleSearchSelect} />
          </div>
          <DialogButton onClick={() => setSearchOpen(false)}>Cancel</DialogButton>
        </Dialog>,
        document.getElementById('root')!,
      )}
    </div>
  )
}

