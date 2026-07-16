import { useState, useEffect } from "react";
import type { ReactNode } from "react";
import { useParams, Link } from "react-router-dom";
import { useEvent } from "@/hooks/useEvent";
import { RoundCard } from "@/components/round/RoundCard";
import { Spinner, Alert, Card, TabBar } from "@/components/ui";
import { useAuth } from "@/hooks/useAuth";
import { roundService } from "@/services/roundService";
import { userService } from "@/services/userService";
import { eventService } from "@/services/eventService";
import { groupService } from "@/services/groupService";
import type { Round, UserProfile } from "@/types";
import {
  BROPEN_2026_PARTICIPANTS,
  ROOM_ASSIGNMENTS,
  formatPhone,
  getInitials,
} from "@/data/bropen2026Participants";
import { BROPEN_HISTORY } from "@/data/bropenHistory";

type TabKey = "rounds" | "participants" | "info" | "history";

function getInitialTab(): TabKey {
  try {
    const stored = localStorage.getItem("event-tab") as TabKey | null;
    return stored ?? "info";
  } catch {
    return "rounds";
  }
}

export function EventDetailPage() {
  const { eventId } = useParams<{ eventId: string }>();
  const { event, loading } = useEvent(eventId!);
  const { currentUser, userProfile } = useAuth();
  const [rounds, setRounds] = useState<Round[]>([]);
  const [roundsLoading, setRoundsLoading] = useState(false);
  const [memberProfiles, setMemberProfiles] = useState<UserProfile[]>([]);
  const [activeTab, setActiveTab] = useState<TabKey>(getInitialTab);
  const [profilesRefresh, setProfilesRefresh] = useState(0);
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);
  const [pairingAnalysis, setPairingAnalysis] = useState<{ nameA: string; nameB: string; count: number }[] | null>(null);
  const [pairingLoading, setPairingLoading] = useState(false);

  function handleTabChange(tab: string) {
    setActiveTab(tab as TabKey);
    try {
      localStorage.setItem("event-tab", tab);
    } catch {
      /* ignore */
    }
  }

  useEffect(() => {
    if (!event || event.roundIds.length === 0) {
      setRounds([]);
      return;
    }
    setRoundsLoading(true);
    Promise.all(event.roundIds.map((rid) => roundService.getRound(rid))).then(
      (results) => {
        const loaded = results.filter(Boolean) as Round[];
        loaded.sort((a, b) => a.date.seconds - b.date.seconds);
        setRounds(loaded);
        setRoundsLoading(false);
      },
    );
  }, [event?.roundIds.join(",")]);

  useEffect(() => {
    if (!event?.memberIds?.length) {
      setMemberProfiles([]);
      return;
    }
    Promise.all(event.memberIds.map((uid) => userService.getProfile(uid))).then(
      (results) => {
        setMemberProfiles(results.filter(Boolean) as UserProfile[]);
      },
    );
  }, [event?.memberIds.join(","), profilesRefresh]);

  async function handlePairingAnalysis() {
    if (!event) return
    setPairingLoading(true)
    try {
      // Load all groups across all rounds
      const allGroupsNested = await Promise.all(
        event.roundIds.map((rid) => groupService.getGroupsForRound(rid))
      )
      const allGroups = allGroupsNested.flat()

      // Build uid→name map from member profiles
      const nameMap: Record<string, string> = {}
      for (const p of memberProfiles) nameMap[p.uid] = p.displayName

      // Count how many times each pair plays together
      const pairCounts: Record<string, number> = {}
      for (const group of allGroups) {
        const ids = group.golferIds
        for (let i = 0; i < ids.length; i++) {
          for (let j = i + 1; j < ids.length; j++) {
            const key = [ids[i], ids[j]].sort().join('|')
            pairCounts[key] = (pairCounts[key] ?? 0) + 1
          }
        }
      }

      // Only keep pairs that play together more than once
      const repeated = Object.entries(pairCounts)
        .filter(([, count]) => count > 1)
        .map(([key, count]) => {
          const [uidA, uidB] = key.split('|')
          return {
            nameA: nameMap[uidA] ?? uidA,
            nameB: nameMap[uidB] ?? uidB,
            count,
          }
        })
        .sort((a, b) => b.count - a.count || a.nameA.localeCompare(b.nameA))

      setPairingAnalysis(repeated)
    } finally {
      setPairingLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center pt-16">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!event) return <Alert message="Event not found." />;

  const uid = currentUser!.uid;
  const isMember = event.memberIds?.includes(uid);
  const isCreator = event.createdBy === uid;
  const isAdmin = userProfile?.isAdmin ?? false;
  const canEdit = isCreator || isAdmin;

  if (event.isPrivate && !isMember && !isCreator) {
    return (
      <div className="flex flex-col items-center justify-center pt-16 gap-3">
        <p className="text-brand font-semibold">This event is private.</p>
        <p className="text-sm text-muted">
          You need an invitation to view this event.
        </p>
      </div>
    );
  }

  const tabs = [
    { key: "info", label: "Info" },
    { key: "rounds", label: "Rounds" },
    { key: "participants", label: "Participants" },
    { key: "history", label: "History" },
  ];

  return (
    <>
      <div className="flex flex-col gap-0 -mt-4">
        <TabBar tabs={tabs} active={activeTab} onChange={handleTabChange} />

        <div className="flex flex-col gap-4 pt-4">
          {/* Rounds tab */}
          {activeTab === "rounds" && (
            <div className="flex flex-col gap-3">
              {roundsLoading ? (
                event.roundIds.map((rid) => (
                  <div
                    key={rid}
                    className="h-16 bg-card-bg rounded-xl animate-pulse"
                  />
                ))
              ) : rounds.length === 0 ? (
                <Card className="p-4 text-center text-muted text-sm">
                  No rounds yet.
                </Card>
              ) : (
                rounds.map((round) => {
                  const address = TEE_TIMES.find(
                    (course) => course.course === round.courseName,
                  )?.address;
                  const map = address && (
                    <MapLink address={address} label="Map" />
                  );
                  return (
                    <RoundCard
                      key={round.roundId}
                      round={round}
                      currentUserId={uid}
                      addressMap={map}
                    />
                  );
                })
              )}
              {isCreator && (
                <Link
                  to={`/rounds/new/full?eventId=${event.eventId}`}
                  className="flex items-center justify-center w-full bg-brand hover:bg-brand-hover text-white h-9 rounded-xl font-semibold transition-colors text-sm"
                >
                  + Add Round
                </Link>
              )}
              {isAdmin && rounds.length > 0 && (
                <button
                  onClick={handlePairingAnalysis}
                  disabled={pairingLoading}
                  className="flex items-center justify-center w-full h-9 rounded-xl border border-card-border text-sm font-semibold text-muted hover:text-brand hover:border-brand/40 transition-colors disabled:opacity-50"
                >
                  {pairingLoading ? 'Analysing…' : 'Repeated Pairings Analysis'}
                </button>
              )}
            </div>
          )}

          {/* Participants tab */}
          {activeTab === "participants" && (
            <div className="flex flex-col gap-3 pb-4">
              {ROOM_ASSIGNMENTS.map(([nameA, nameB], i) => {
                const pA = BROPEN_2026_PARTICIPANTS.find(
                  (p) => p.name === nameA,
                )!;
                const pB = BROPEN_2026_PARTICIPANTS.find(
                  (p) => p.name === nameB,
                )!;
                const linkedUidA =
                  event.linkedParticipants?.[pA.email.replace(/\./g, "_")];
                const linkedUidB =
                  event.linkedParticipants?.[pB.email.replace(/\./g, "_")];
                const profileA = memberProfiles.find(
                  (mp) =>
                    mp.uid === linkedUidA ||
                    mp.email.toLowerCase() === pA.email.toLowerCase(),
                );
                const profileB = memberProfiles.find(
                  (mp) =>
                    mp.uid === linkedUidB ||
                    mp.email.toLowerCase() === pB.email.toLowerCase(),
                );
                return (
                  <div
                    key={i}
                    className="bg-card-bg border border-card-border rounded-xl overflow-hidden"
                  >
                    <div className="bg-brand px-4 py-2.5 flex items-center gap-2">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className="w-3.5 h-3.5 text-white/70"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M2 20v-8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v8" />
                        <path d="M4 10V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4" />
                        <path d="M12 10v10" />
                        <path d="M2 20h20" />
                      </svg>
                      <span className="text-xs font-bold uppercase tracking-widest text-white/80">
                        Room {i + 1}
                      </span>
                    </div>
                    <div className="divide-y divide-card-border">
                      <BropenParticipantRow
                        name={pA.name}
                        email={pA.email}
                        phone={pA.phone}
                        registered={!!profileA}
                        handicap={
                          profileA
                            ? (event.handicaps[profileA.uid] ?? null)
                            : null
                        }
                        pendingHandicap={
                          !profileA
                            ? (event.pendingHandicaps?.[
                                pA.email.replace(/\./g, "_")
                              ] ?? null)
                            : null
                        }
                        teeSheetHandicap={profileA?.teeSheetHandicap ?? null}
                        canEdit={canEdit}
                        eventId={event.eventId}
                        profileUid={profileA?.uid ?? null}
                        onLinked={() => setProfilesRefresh((n) => n + 1)}
                      />
                      <BropenParticipantRow
                        name={pB.name}
                        email={pB.email}
                        phone={pB.phone}
                        registered={!!profileB}
                        handicap={
                          profileB
                            ? (event.handicaps[profileB.uid] ?? null)
                            : null
                        }
                        pendingHandicap={
                          !profileB
                            ? (event.pendingHandicaps?.[
                                pB.email.replace(/\./g, "_")
                              ] ?? null)
                            : null
                        }
                        teeSheetHandicap={profileB?.teeSheetHandicap ?? null}
                        canEdit={canEdit}
                        eventId={event.eventId}
                        profileUid={profileB?.uid ?? null}
                        onLinked={() => setProfilesRefresh((n) => n + 1)}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Info tab */}
          {activeTab === "info" && (
            <EventInfoPanel
              eventId={event.eventId}
              uid={uid}
              myVote={event.bestInShowVotes?.[uid] ?? null}
              locked={!!event.bestInShowLocked}
            />
          )}

          {/* History tab */}
          {activeTab === "history" && (
            <div className="flex flex-col gap-4 pb-4">
              {[...BROPEN_HISTORY].reverse().map((yr) => (
                <div
                  key={yr.year}
                  className="bg-card-bg border border-card-border rounded-xl overflow-hidden"
                >
                  <div className="bg-brand px-4 py-2.5 flex items-center justify-between gap-3">
                    <span className="text-sm font-bold text-white">
                      {yr.year} US Bropen
                    </span>
                  </div>
                  <div className="divide-y divide-card-border">
                    <div className="px-4 py-3 flex items-start justify-between gap-4">
                      <div className="flex flex-col gap-1 flex-1">
                        <p className="text-xs font-bold uppercase tracking-widest text-muted mb-1">
                          Location
                        </p>
                        <p className="text-sm text-brand">{yr.location}</p>
                      </div>
                      {yr.logo && (
                        <img
                          src={yr.logo}
                          alt={`${yr.year}`}
                          className="h-20 w-auto shrink-0 cursor-pointer active:opacity-80"
                          onClick={() => setLightboxImg(yr.logo!)}
                        />
                      )}
                    </div>
                    <div className="px-4 py-3">
                      <p className="text-xs font-bold uppercase tracking-widest text-muted mb-2">
                        Scramble Winners
                      </p>
                      <div className="flex flex-col gap-1">
                        {yr.scrambleWinners.map((name) => (
                          <div key={name} className="flex items-center gap-2">
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              className="w-3.5 h-3.5 text-amber-500 shrink-0"
                              viewBox="0 0 24 24"
                              fill="currentColor"
                            >
                              <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                            </svg>
                            <span className="text-sm text-brand">{name}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="px-4 py-3">
                      <p className="text-xs font-bold uppercase tracking-widest text-muted mb-1">
                        Best in Show
                      </p>
                      <div className="flex items-center gap-2">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          className="w-3.5 h-3.5 text-brand shrink-0"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={2}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <circle cx="12" cy="8" r="6" />
                          <path d="M15.477 12.89L17 22l-5-3-5 3 1.523-9.11" />
                        </svg>
                        <span className="text-sm font-semibold text-brand">
                          {yr.bestInShow}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {pairingAnalysis !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
          <div className="w-full max-w-lg bg-white border border-card-border rounded-2xl flex flex-col max-h-[75vh] overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-card-border shrink-0">
              <h2 className="font-bold text-brand text-lg">Repeated Pairings</h2>
              <button onClick={() => setPairingAnalysis(null)} className="text-muted hover:text-brand text-2xl leading-none">×</button>
            </div>
            <div className="overflow-y-auto">
              {pairingAnalysis.length === 0 ? (
                <p className="px-4 py-6 text-sm text-muted text-center">No repeated pairings found.</p>
              ) : (
                <div className="divide-y divide-card-border">
                  {pairingAnalysis.map(({ nameA, nameB, count }) => (
                    <div key={`${nameA}|${nameB}`} className="px-4 py-3 flex items-center justify-between">
                      <span className="text-sm text-brand">{nameA} &amp; {nameB}</span>
                      <span className="text-sm font-bold text-brand">{count}×</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="h-5 shrink-0" />
          </div>
        </div>
      )}

      {lightboxImg && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-white px-6"
          onClick={() => setLightboxImg(null)}
        >
          <img
            src={lightboxImg}
            alt="Logo"
            className="max-w-full max-h-full rounded-xl shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </>
  );
}

function MapLink({ address, label }: { address: string; label: string }) {
  const url = `https://maps.google.com/?q=${encodeURIComponent(address)}`;
  return (
    <a
      style={{ marginLeft: "5px" }}
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      className="inline-flex items-center gap-1 text-xs font-medium text-brand bg-brand/10 hover:bg-brand/20 px-2 py-0.5 rounded-full transition-colors"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        className="w-3 h-3"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
        <circle cx="12" cy="10" r="3" />
      </svg>
      {label}
    </a>
  );
}

function SectionCard({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`bg-card-bg border border-card-border rounded-xl overflow-hidden ${className}`}
    >
      {children}
    </div>
  );
}

function SectionHeader({ children }: { children: ReactNode }) {
  return (
    <div className="bg-brand px-4 py-2.5">
      <h3 className="text-xs font-bold uppercase tracking-widest text-white/80">
        {children}
      </h3>
    </div>
  );
}

function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-col gap-1.5">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2 text-sm text-brand">
          <span className="text-brand/40 mt-0.5 shrink-0">•</span>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

const TEE_TIMES = [
  {
    day: "Friday, August 21st",
    course: "Avalon Field Club At New Castle",
    times: "1:00 – 1:50 PM",
    address: "511 Country Clb Dr, New Castle, PA 16105",
  },
  {
    day: "Saturday, August 22nd",
    course: "Avalon Lakes Golf Club",
    times: "10:40 – 11:30 AM",
    address: "1 American Way, Warren, OH 44484",
  },
  {
    day: "Sunday, August 23rd",
    course: "Squaw Creek Country Club",
    times: "9:10 – 10:00 AM",
    address: "761 Youngstown Kingsville Rd SE #8615, Vienna, OH 44473",
  },
];

function EventInfoPanel({
  eventId,
  myVote,
  locked,
}: {
  eventId: string;
  uid: string;
  myVote: string | null;
  locked: boolean;
}) {
  return (
    <div className="flex flex-col gap-4 pb-4">
      {/* Hero */}
      <div className="bg-brand rounded-xl px-5 pt-5 pb-6 flex flex-col gap-2 text-white">
        <h1 className="text-2xl font-extrabold tracking-tight leading-tight">
          US BROPEN 2026
        </h1>
        <p className="text-sm text-white/80 leading-relaxed mt-1">
          It's about to go down! The bros are descending upon Avalon Lakes for
          the annual boys golf trip. This year we have an unprecedented 24
          golfers participating. You better buckle the fuck up.
        </p>
        <div className="flex items-center gap-2 mt-2 flex-wrap">
          <span className="text-xs font-semibold text-white/70 bg-white/10 px-2.5 py-1 rounded-full">
            Aug 21–23, 2026
          </span>
          <span className="text-xs font-semibold text-white/70 bg-white/10 px-2.5 py-1 rounded-full">
            3 Rounds
          </span>
        </div>
      </div>

      {/* Best in Show button */}
      <Link
        to={`/events/${eventId}/best-in-show`}
        className={`flex items-center justify-center w-full h-11 rounded-xl font-bold text-sm transition-colors ${
          locked
            ? "bg-yellow-500 hover:bg-yellow-600 text-brand"
            : "bg-red-600 hover:bg-red-700 text-white"
        }`}
      >
        {locked
          ? "Best in Show Results"
          : myVote
            ? "Update Best in Show Vote"
            : "Vote for Best in Show"}
      </Link>

      {/* Stay & Play Package */}
      <SectionCard>
        <SectionHeader>Stay &amp; Play Package</SectionHeader>
        <div className="px-4 py-3 flex flex-col gap-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-brand">
                The Grand Resort at Avalon Lakes
              </p>
              <p className="text-xs text-muted">
                1 American Way, Warren, OH 44484
              </p>
              <div className="mt-1">
                <MapLink
                  address="1 American Way, Warren, OH 44484"
                  label="Get Directions"
                />
              </div>
            </div>
            <img
              src="/images/events/USBROPEN_Avalon.svg"
              alt="Avalon"
              className="h-14 w-auto shrink-0"
            />
          </div>
          <div className="border-t border-card-border pt-3">
            <p className="text-xs font-bold uppercase tracking-widest text-muted mb-2">
              Package Includes
            </p>
            <BulletList
              items={[
                "3 Rounds of Golf",
                "2 Nights Accommodation",
                "Complimentary Shuttle Service",
                "Unlimited Practice Facilities",
                "Access to all Country Club Amenities",
                "All taxes and associated fees",
              ]}
            />
          </div>
        </div>
      </SectionCard>

      {/* Payment
            <SectionCard>
                <SectionHeader>Payment</SectionHeader>
                <div className="px-4 py-3 flex flex-col gap-2">
                    <div className="flex items-center gap-3 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2.5">
                        <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4 text-amber-500 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="12" cy="12" r="10" />
                            <line x1="12" y1="8" x2="12" y2="12" />
                            <line x1="12" y1="16" x2="12.01" y2="16" />
                        </svg>
                        <div>
                            <p className="text-xs font-bold text-amber-700">Due Date: July 22nd</p>
                            <p className="text-xs text-amber-600">Full package payment due from each guest (30 days prior)</p>
                        </div>
                    </div>
                </div>
            </SectionCard> */}

      {/* Hotel Info */}
      <SectionCard>
        <SectionHeader>Hotel Details</SectionHeader>
        <div className="px-4 py-3 flex flex-col gap-2.5">
          {[
            { label: "Check-in", value: "4 PM" },
            { label: "Check-out", value: "11 AM" },
            { label: "Breakfast (The Atrium)", value: "6-11 AM" },
          ].map(({ label, value }) => (
            <div key={label} className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-sm text-brand">{label}</span>
              </div>
              <span className="text-sm font-medium text-brand">{value}</span>
            </div>
          ))}
        </div>
      </SectionCard>

      {/* Tee Times / Itinerary
            <SectionCard>
                <SectionHeader>Itinerary &amp; Tee Times</SectionHeader>
                <div className="divide-y divide-card-border">
                    {TEE_TIMES.map(({ day, course, times, address }) => (
                        <div key={day} className="px-4 py-3 flex flex-col gap-0.5">
                            <p className="text-xs font-bold uppercase tracking-wider text-muted">{day}</p>
                            <p className="text-sm font-semibold text-brand">{course}</p>
                            <div className="flex items-center justify-between mt-0.5">
                                <span className="text-sm text-brand/70">{times}</span>
                                <MapLink address={address} label="Map" />
                            </div>
                        </div>
                    ))}
                </div>
            </SectionCard> */}
    </div>
  );
}

function BropenParticipantRow({
  name,
  email,
  phone,
  registered,
  handicap,
  pendingHandicap,
  teeSheetHandicap,
  canEdit,
  eventId,
  profileUid,
  onLinked,
}: {
  name: string;
  email: string;
  phone: string;
  registered: boolean;
  handicap: number | null;
  pendingHandicap: number | null;
  teeSheetHandicap: number | null;
  canEdit: boolean;
  eventId: string;
  profileUid: string | null;
  onLinked?: () => void;
}) {
  const initials = getInitials(name);
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(String(handicap ?? pendingHandicap ?? ""));
  const [saving, setSaving] = useState(false);
  const [linking, setLinking] = useState(false);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [search, setSearch] = useState("");
  const [linkSaving, setLinkSaving] = useState(false);

  async function handleSave() {
    const parsed = parseFloat(value);
    if (isNaN(parsed) || !eventId) return;
    setSaving(true);
    if (profileUid) {
      await eventService.updateParticipantHandicap(eventId, profileUid, parsed);
    } else {
      await eventService.updatePendingHandicap(eventId, email, parsed);
    }
    setSaving(false);
    setEditing(false);
  }

  async function openLinking() {
    setLinking(true);
    setSearch("");
    if (allUsers.length === 0) {
      const users = await userService.listAllUsers();
      setAllUsers(users);
    }
  }

  async function handleLinkUser(uid: string) {
    setLinkSaving(true);
    await eventService.linkParticipant(eventId, email, uid);
    setLinkSaving(false);
    setLinking(false);
    onLinked?.();
  }

  const filteredUsers = allUsers.filter((u) => {
    const q = search.toLowerCase();
    return (
      u.displayName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-3 px-4 py-3">
        <div className="w-9 h-9 rounded-full bg-brand/10 flex items-center justify-center shrink-0">
          <span className="text-xs font-bold text-brand">{initials}</span>
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-brand truncate">{name}</p>
          <div className="h-5 flex items-center">
            {registered ? (
              <div className="flex items-center gap-1.5">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="w-3.5 h-3.5 text-green-500 shrink-0"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                  <polyline points="22 4 12 14.01 9 11.01" />
                </svg>
                {editing ? (
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      step="0.1"
                      value={value}
                      onChange={(e) => setValue(e.target.value)}
                      className="w-14 text-xs text-brand border border-card-border rounded px-1.5 py-0 leading-5 h-5 focus:outline-none focus:border-brand"
                      autoFocus
                    />
                    <button
                      onClick={handleSave}
                      disabled={saving}
                      className="text-xs font-semibold text-green-600 hover:text-green-700 disabled:opacity-50 leading-5"
                    >
                      {saving ? "…" : "Save"}
                    </button>
                    <button
                      onClick={() => setEditing(false)}
                      className="text-xs text-muted hover:text-brand leading-5"
                    >
                      ✕
                    </button>
                  </div>
                ) : (
                  <>
                    {handicap !== null && (
                      <span className="text-xs text-muted">HCP {handicap}</span>
                    )}
                    {teeSheetHandicap !== null && (
                      <span className="text-xs text-muted/60">
                        (TS {teeSheetHandicap})
                      </span>
                    )}
                    {canEdit && (
                      <button
                        onClick={() => setEditing(true)}
                        className="text-xs text-brand/50 hover:text-brand transition-colors"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          className="w-3 h-3"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={2}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                        </svg>
                      </button>
                    )}
                  </>
                )}
              </div>
            ) : canEdit ? (
              <div className="flex items-center gap-2">
                <button
                  onClick={openLinking}
                  className="flex items-center gap-1 text-xs font-medium text-amber-600 hover:text-amber-700 transition-colors"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="w-3 h-3"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                    <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                  </svg>
                  Link User
                </button>
                {editing ? (
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      step="0.1"
                      value={value}
                      onChange={(e) => setValue(e.target.value)}
                      className="w-14 text-xs text-brand border border-card-border rounded px-1.5 py-0 leading-5 h-5 focus:outline-none focus:border-brand"
                      autoFocus
                    />
                    <button
                      onClick={handleSave}
                      disabled={saving}
                      className="text-xs font-semibold text-green-600 hover:text-green-700 disabled:opacity-50 leading-5"
                    >
                      {saving ? "…" : "Save"}
                    </button>
                    <button
                      onClick={() => setEditing(false)}
                      className="text-xs text-muted hover:text-brand leading-5"
                    >
                      ✕
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1">
                    {pendingHandicap !== null && (
                      <span className="text-xs text-muted">
                        HCP {pendingHandicap}
                      </span>
                    )}
                    <button
                      onClick={() => {
                        setValue(String(pendingHandicap ?? ""));
                        setEditing(true);
                      }}
                      className="text-xs text-brand/50 hover:text-brand transition-colors"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className="w-3 h-3"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                      </svg>
                    </button>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </div>
        <div className="shrink-0 flex flex-col items-end gap-1">
          <a
            href={`tel:${phone.replace(/\D/g, "")}`}
            className="flex items-center gap-1 text-xs font-medium text-brand bg-brand/10 hover:bg-brand/20 px-2.5 py-1 rounded-full transition-colors"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="w-3 h-3"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 3.6 1.27h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 8.91a16 16 0 0 0 6 6l.91-.91a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
            </svg>
            {formatPhone(phone)}
          </a>
          <a
            href={`mailto:${email}`}
            className="text-xs text-muted hover:text-brand truncate max-w-[160px]"
          >
            {email.toLowerCase()}
          </a>
        </div>
      </div>

      {linking && (
        <div className="mx-4 mb-3 border border-card-border rounded-lg overflow-hidden">
          <div className="flex items-center gap-2 px-3 py-2 border-b border-card-border bg-card-bg">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="w-3.5 h-3.5 text-muted shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="text"
              placeholder="Search by name or email…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1 text-xs bg-transparent text-brand placeholder-muted focus:outline-none"
              autoFocus
            />
            <button
              onClick={() => setLinking(false)}
              className="text-muted hover:text-brand text-xs"
            >
              ✕
            </button>
          </div>
          <div className="max-h-48 overflow-y-auto divide-y divide-card-border">
            {filteredUsers.length === 0 ? (
              <p className="text-xs text-muted px-3 py-2">
                {allUsers.length === 0 ? "Loading…" : "No users found"}
              </p>
            ) : (
              filteredUsers.map((u) => (
                <button
                  key={u.uid}
                  disabled={linkSaving}
                  onClick={() => handleLinkUser(u.uid)}
                  className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-brand/5 transition-colors disabled:opacity-50"
                >
                  <div className="w-7 h-7 rounded-full bg-brand/10 flex items-center justify-center shrink-0">
                    <span className="text-xs font-bold text-brand">
                      {getInitials(u.displayName)}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-brand truncate">
                      {u.displayName}
                    </p>
                    <p className="text-xs text-muted truncate">{u.email}</p>
                  </div>
                  {linkSaving && <span className="text-xs text-muted">…</span>}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
