import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { createPortal } from "react-dom";
import { useEvent } from "@/hooks/useEvent";
import { EventRoundCard } from "@/components/round/RoundCard";
import { Spinner, Alert, Chip } from "@/components/ui";
import { useAuth } from "@/hooks/useAuth";
import { roundService } from "@/services/roundService";
import { userService } from "@/services/userService";
import { eventService } from "@/services/eventService";
import { groupService } from "@/services/groupService";
import type { Round, UserProfile } from "@/types";
import {
  BROPEN_PARTICIPANTS,
  ROOM_ASSIGNMENTS,
  formatPhone,
  getInitials,
} from "@/data/bropenParticipants";
import { BROPEN_HISTORY } from "@/data/bropenHistory";
import { Card, Button, Dialog, DialogButton, List, ListItem } from "konsta/react";
import { USBropenCard } from "@/components/ui/Card";
import { TabBar } from "@/components/ui/TabBar";
import { colorMainBlue, colorMainWhite } from "@/components/layout/css";

type PairingResult = {
  overPaired: { nameA: string; nameB: string; count: number }[];
  neverPaired: { nameA: string; nameB: string }[];
  mean: number;
  threshold: number;
  totalRounds: number;
};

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
  const navigate = useNavigate();
  const [rounds, setRounds] = useState<Round[]>([]);
  const [roundsLoading, setRoundsLoading] = useState(false);
  const [memberProfiles, setMemberProfiles] = useState<UserProfile[]>([]);
  const [activeTab, setActiveTab] = useState<TabKey>(getInitialTab);
  const [profilesRefresh, setProfilesRefresh] = useState(0);
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);
  const [pairingAnalysis, setPairingAnalysis] = useState<PairingResult | null>(null);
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
    if (!event) return;
    setPairingLoading(true);
    try {
      const allGroupsNested = await Promise.all(
        event.roundIds.map((rid) => groupService.getGroupsForRound(rid))
      );

      // Build name map from loaded member profiles
      const nameMap: Record<string, string> = {};
      for (const p of memberProfiles) nameMap[p.uid] = p.displayName;

      // Count pairings — guard against oversized groups (scramble merges two foursomes)
      const pairCounts: Record<string, number> = {};
      for (const groups of allGroupsNested) {
        for (const group of groups) {
          // For large groups (>5), use team sub-units; otherwise use golferIds as-is
          const units: string[][] =
            group.golferIds.length > 5 && group.teams
              ? [group.teams.teamA, group.teams.teamB]
              : [group.golferIds];

          for (const unit of units) {
            for (let i = 0; i < unit.length; i++) {
              for (let j = i + 1; j < unit.length; j++) {
                const key = [unit[i], unit[j]].sort().join("|");
                pairCounts[key] = (pairCounts[key] ?? 0) + 1;
              }
            }
          }
        }
      }

      // Build all possible pairs from registered members
      const uids = memberProfiles.map((p) => p.uid);
      const allPairs: { key: string; nameA: string; nameB: string; count: number }[] = [];
      for (let i = 0; i < uids.length; i++) {
        for (let j = i + 1; j < uids.length; j++) {
          const key = [uids[i], uids[j]].sort().join("|");
          allPairs.push({
            key,
            nameA: nameMap[uids[i]] ?? uids[i],
            nameB: nameMap[uids[j]] ?? uids[j],
            count: pairCounts[key] ?? 0,
          });
        }
      }

      if (allPairs.length === 0) {
        setPairingAnalysis({ overPaired: [], neverPaired: [], mean: 0, threshold: 0, totalRounds: event.roundIds.length });
        return;
      }

      // Compute mean and standard deviation
      const counts = allPairs.map((p) => p.count);
      const mean = counts.reduce((a, b) => a + b, 0) / counts.length;
      const variance = counts.reduce((a, b) => a + (b - mean) ** 2, 0) / counts.length;
      const stdDev = Math.sqrt(variance);
      const threshold = mean + stdDev;

      const overPaired = allPairs
        .filter((p) => p.count > threshold)
        .sort((a, b) => b.count - a.count);

      const neverPaired = allPairs
        .filter((p) => p.count === 0)
        .sort((a, b) => a.nameA.localeCompare(b.nameA));

      setPairingAnalysis({ overPaired, neverPaired, mean, threshold, totalRounds: event.roundIds.length });
    } finally {
      setPairingLoading(false);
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
        <p className="font-semibold">This event is private.</p>
        <p className="text-sm opacity-50">You need an invitation to view this event.</p>
      </div>
    );
  }

  const tabs = [
    { key: "info", label: "Info" },
    { key: "rounds", label: "Rounds" },
    { key: "participants", label: "Players" },
    { key: "history", label: "History" },
  ];

  return (
    <>
      <div className="flex flex-col">
        {/* Tab switcher — negative margin cancels AppShell's pt-4 so tabs sit flush */}
        <div className="-mt-4">
          <TabBar tabs={tabs} active={activeTab} onChange={handleTabChange} />
        </div>

        <div className="flex flex-col pt-4">
          {/* **************** Rounds tab **************** */}
          {activeTab === "rounds" && (
            <div className="flex flex-col">
              {roundsLoading ? (
                <div className="flex items-center justify-center pt-10">
                  <Spinner size="lg" />
                </div>
              ) : rounds.length === 0 ? (
                <USBropenCard body={<p className="text-center text-sm py-2 opacity-50">No rounds yet.</p>} />
              ) : (
                rounds.map((round) => {
                  const address = TEE_TIMES.find((c) => c.course === round.courseName)?.address;
                  const map = address && <MapLink address={address} label="Map" />;
                  return (
                    <EventRoundCard key={round.roundId} round={round} addressMap={map} />
                  );
                })
              )}
              <div className="flex flex-col gap-3 pt-5">
                  {isCreator && (
                    <Button rounded onClick={() => navigate(`/rounds/new/full?eventId=${event.eventId}`)}>
                      + Add Round
                    </Button>
                  )}
                  {isAdmin && rounds.length > 0 && (
                    <Button outline rounded onClick={handlePairingAnalysis} disabled={pairingLoading}>
                      {pairingLoading ? "Analysing…" : "Repeated Pairings Analysis"}
                    </Button>
                  )}
              </div>
            </div>
          )}

          {/* **************** Participants tab **************** */}
          {activeTab === "participants" && (
            <div className="flex flex-col pb-4">
              {ROOM_ASSIGNMENTS.map(([nameA, nameB], i) => {
                const pA = BROPEN_PARTICIPANTS.find((p) => p.name === nameA)!;
                const pB = BROPEN_PARTICIPANTS.find((p) => p.name === nameB)!;
                const linkedUidA = event.linkedParticipants?.[pA.email.replace(/\./g, "_")];
                const linkedUidB = event.linkedParticipants?.[pB.email.replace(/\./g, "_")];
                const profileA = memberProfiles.find(
                  (mp) => mp.uid === linkedUidA || mp.email.toLowerCase() === pA.email.toLowerCase(),
                );
                const profileB = memberProfiles.find(
                  (mp) => mp.uid === linkedUidB || mp.email.toLowerCase() === pB.email.toLowerCase(),
                );
                return (
                  <Card key={i} outline contentWrapPadding="" style={{ marginBottom: 0 }}>
                    <div className="px-4 pt-2.5 pb-2 border-b ios:border-white/10">
                      <span className="text-xs font-semibold opacity-40 uppercase tracking-wider">Room {i + 1}</span>
                    </div>
                    <div className="divide-y ios:divide-white/10">
                      <BropenParticipantRow
                        name={pA.name} email={pA.email} phone={pA.phone}
                        registered={!!profileA}
                        handicap={profileA ? (event.handicaps[profileA.uid] ?? null) : null}
                        pendingHandicap={!profileA ? (event.pendingHandicaps?.[pA.email.replace(/\./g, "_")] ?? null) : null}
                        teeSheetHandicap={profileA?.teeSheetHandicap ?? null}
                        canEdit={canEdit} eventId={event.eventId}
                        profileUid={profileA?.uid ?? null}
                        onLinked={() => setProfilesRefresh((n) => n + 1)}
                      />
                      <BropenParticipantRow
                        name={pB.name} email={pB.email} phone={pB.phone}
                        registered={!!profileB}
                        handicap={profileB ? (event.handicaps[profileB.uid] ?? null) : null}
                        pendingHandicap={!profileB ? (event.pendingHandicaps?.[pB.email.replace(/\./g, "_")] ?? null) : null}
                        teeSheetHandicap={profileB?.teeSheetHandicap ?? null}
                        canEdit={canEdit} eventId={event.eventId}
                        profileUid={profileB?.uid ?? null}
                        onLinked={() => setProfilesRefresh((n) => n + 1)}
                      />
                    </div>
                  </Card>
                );
              })}
            </div>
          )}

          {/* **************** Info tab **************** */}
          {activeTab === "info" && (
            <EventInfoPanel
              eventId={event.eventId}
              uid={uid}
              myVote={event.bestInShowVotes?.[uid] ?? null}
              locked={!!event.bestInShowLocked}
            />
          )}

          {/* **************** History tab **************** */}
          {activeTab === "history" && (
            <div className="flex flex-col pb-4">
              {[...BROPEN_HISTORY].reverse().map((yr) => (
                <Card key={yr.year} header={`${yr.year} US Bropen`} headerDivider contentWrapPadding="">
                  <div className="divide-y ios:divide-white/10">
                    <div className="px-4 py-3 flex items-start justify-between gap-4">
                      <div className="flex flex-col gap-1 flex-1">
                        <p className="text-xs font-bold uppercase tracking-widest opacity-40 mb-1">Location</p>
                        <p className="text-sm">{yr.location}</p>
                      </div>
                      {yr.logo && (
                        <img
                          src={yr.logo} alt={`${yr.year}`}
                          className="h-20 w-auto shrink-0 cursor-pointer active:opacity-80"
                          onClick={() => setLightboxImg(yr.logo!)}
                        />
                      )}
                    </div>
                    <div className="px-4 py-3">
                      <p className="text-xs font-bold uppercase tracking-widest opacity-40 mb-2">Scramble Winners</p>
                      <div className="flex flex-col gap-1">
                        {yr.scrambleWinners.map((name) => (
                          <div key={name} className="flex items-center gap-2">
                            <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5 text-amber-500 shrink-0" viewBox="0 0 24 24" fill="currentColor">
                              <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                            </svg>
                            <span className="text-sm">{name}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="px-4 py-3">
                      <p className="text-xs font-bold uppercase tracking-widest opacity-40 mb-1">Best in Show</p>
                      <div className="flex items-center gap-2">
                        <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5 shrink-0 opacity-70" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                          <circle cx="12" cy="8" r="6" />
                          <path d="M15.477 12.89L17 22l-5-3-5 3 1.523-9.11" />
                        </svg>
                        <span className="text-sm font-semibold">{yr.bestInShow}</span>
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* **************** Pairing analysis dialog **************** */}
      {createPortal(
        <Dialog
          opened={pairingAnalysis !== null}
          onBackdropClick={() => setPairingAnalysis(null)}
          title="Pairing Analysis"
          content={
            <div className="overflow-y-auto max-h-80 -mx-4 text-left">
              {pairingAnalysis && (
                <>
                  <p className="px-4 pb-2 text-xs opacity-50">
                    Avg: {pairingAnalysis.mean.toFixed(1)}× per pair · {pairingAnalysis.totalRounds} rounds
                  </p>
                  {pairingAnalysis.overPaired.length === 0 && pairingAnalysis.neverPaired.length === 0 ? (
                    <p className="px-4 py-4 text-sm text-center opacity-50">All pairings within normal range.</p>
                  ) : (
                    <>
                      {pairingAnalysis.overPaired.length > 0 && (
                        <>
                          <p className="px-4 pt-2 pb-1 text-xs font-bold uppercase tracking-widest opacity-40">Over-paired</p>
                          <List>
                            {pairingAnalysis.overPaired.map(({ nameA, nameB, count }) => (
                              <ListItem
                                key={`over|${nameA}|${nameB}`}
                                title={`${nameA} & ${nameB}`}
                                after={<span className="text-xs font-semibold text-amber-500">{count}×</span>}
                                titleFontSizeIos="text-xs"
                                titleFontSizeMaterial="text-xs"
                              />
                            ))}
                          </List>
                        </>
                      )}
                      {pairingAnalysis.neverPaired.length > 0 && (
                        <>
                          <p className="px-4 pt-3 pb-1 text-xs font-bold uppercase tracking-widest opacity-40">Never played together</p>
                          <List>
                            {pairingAnalysis.neverPaired.map(({ nameA, nameB }) => (
                              <ListItem
                                key={`never|${nameA}|${nameB}`}
                                title={`${nameA} & ${nameB}`}
                                titleFontSizeIos="text-xs"
                                titleFontSizeMaterial="text-xs"
                              />
                            ))}
                          </List>
                        </>
                      )}
                    </>
                  )}
                </>
              )}
            </div>
          }
          buttons={
            <DialogButton onClick={() => setPairingAnalysis(null)}>Close</DialogButton>
          }
        />,
        document.getElementById("root")!
      )}

      {lightboxImg && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-white px-6"
          onClick={() => setLightboxImg(null)}
        >
          <img
            src={lightboxImg} alt="Logo"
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
      <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
        <circle cx="12" cy="10" r="3" />
      </svg>
      {label}
    </a>
  );
}

function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-col gap-1.5">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2 text-sm">
          <span className="opacity-30 mt-0.5 shrink-0">•</span>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

const TEE_TIMES = [
  { day: "Friday, August 21st", course: "Avalon Field Club At New Castle", times: "1:00 – 1:50 PM", address: "511 Country Clb Dr, New Castle, PA 16105" },
  { day: "Saturday, August 22nd", course: "Avalon Lakes Golf Club", times: "10:40 – 11:30 AM", address: "1 American Way, Warren, OH 44484" },
  { day: "Sunday, August 23rd", course: "Squaw Creek Country Club", times: "9:10 – 10:00 AM", address: "761 Youngstown Kingsville Rd SE #8615, Vienna, OH 44473" },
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
  const navigate = useNavigate();
  return (
<USBropenCard
body={
          <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[17px] font-bold">Pinehurst Resort</p>
              <p className="opacity-50">The Carolina Hotel<br/>80 Carolina Vista<br/>Pinehurst, NC 28374</p>
            </div>
            <img src="/images/events/Pinehurst.svg" alt="Pinehurst" className="h-14 w-auto shrink-0" />
          </div>
          <div className="border-t ios:border-white/10 pt-3">
            <p className="text-xs font-bold uppercase tracking-widest opacity-40 mb-2">Package Includes</p>
            <BulletList items={[
              "6 Rounds of Golf",
              "Accommodations for 3 nights",
              "Course Premium Fees",
              "Breakfast and dinner each day",
              "Practice facilities and club storage",
              "Fitness center and pools",
              "Transportation shuttles",
            ]} />
          </div>
        </div>
}
footer={
        <Button
        rounded
        onClick={() => navigate(`/events/${eventId}/best-in-show`)}
        className="mb-4"
      >
        {locked ? "Best in Show Results" : myVote ? "Update Best in Show Vote" : "Vote for Best in Show"}
      </Button>
}
/>
  );
}

function BropenParticipantRow({
  name, email, phone, registered, handicap, pendingHandicap,
  teeSheetHandicap: _teeSheetHandicap, canEdit, eventId, profileUid, onLinked,
}: {
  name: string; email: string; phone: string; registered: boolean;
  handicap: number | null; pendingHandicap: number | null;
  teeSheetHandicap: number | null; canEdit: boolean; eventId: string;
  profileUid: string | null; onLinked?: () => void;
}) {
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
    return u.displayName.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
  });

  const displayHcp = handicap ?? pendingHandicap;

  return (
    <div className="flex flex-col">
      <div className="flex flex-col gap-1.5 px-4 py-3">
        {/* Row 1: name + phone */}
        <div className="flex items-center gap-2">
          <p className="text-sm font-semibold truncate flex-1 min-w-0">{name}</p>
          <a
            href={`tel:${phone.replace(/\D/g, "")}`}
            className="shrink-0 flex items-center gap-1 text-xs font-normal px-2.5 py-0.5 rounded-full transition-colors"
            style={{ color: colorMainWhite, backgroundColor: `${colorMainWhite}22` }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 3.6 1.27h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 8.91a16 16 0 0 0 6 6l.91-.91a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
            </svg>
            {formatPhone(phone)}
          </a>
        </div>

        {/* Row 2: HCP / Link User + email */}
        <div className="flex items-center gap-1.5">
          <div className="shrink-0 flex items-center gap-1">
            {!registered && canEdit ? (
              <button onClick={openLinking} className="flex items-center gap-1 text-xs font-medium text-amber-500 hover:text-amber-400 transition-colors">
                <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                  <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                </svg>
                Link User
              </button>
            ) : editing ? (
              <div className="flex items-center gap-1">
                <input type="number" step="0.1" value={value} onChange={(e) => setValue(e.target.value)}
                  className="w-14 text-xs border border-card-border rounded px-1.5 py-0 leading-5 h-5 bg-transparent focus:outline-none focus:border-brand" autoFocus />
                <button onClick={handleSave} disabled={saving} className="text-xs font-semibold text-green-600 hover:text-green-700 disabled:opacity-50 leading-5">{saving ? "…" : "Save"}</button>
                <button onClick={() => setEditing(false)} className="text-xs opacity-50 hover:opacity-100 leading-5">✕</button>
              </div>
            ) : (
              <>
                {displayHcp !== null && (
                  canEdit
                    ? <button onClick={() => { setValue(String(displayHcp ?? "")); setEditing(true); }}><Chip label={`HCP ${displayHcp}`} color={colorMainBlue} /></button>
                    : <Chip label={`HCP ${displayHcp}`} color={colorMainBlue} />
                )}
              </>
            )}
          </div>
          <a
            href={`mailto:${email}`}
            className="ml-auto min-w-0 shrink text-xs font-normal px-2.5 py-0.5 rounded-full transition-colors truncate"
            style={{ color: colorMainWhite, backgroundColor: `${colorMainWhite}22` }}
          >
            {email.toLowerCase()}
          </a>
        </div>
      </div>

      {linking && (
        <div className="mx-4 mb-3 border ios:border-white/10 rounded-lg overflow-hidden">
          <div className="flex items-center gap-2 px-3 py-2 border-b ios:border-white/10">
            <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5 opacity-40 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input type="text" placeholder="Search by name or email…" value={search} onChange={(e) => setSearch(e.target.value)}
              className="flex-1 text-xs bg-transparent placeholder:opacity-40 focus:outline-none" autoFocus />
            <button onClick={() => setLinking(false)} className="text-xs opacity-40 hover:opacity-80">✕</button>
          </div>
          <div className="max-h-48 overflow-y-auto divide-y ios:divide-white/10">
            {filteredUsers.length === 0 ? (
              <p className="text-xs opacity-40 px-3 py-2">{allUsers.length === 0 ? "Loading…" : "No users found"}</p>
            ) : (
              filteredUsers.map((u) => (
                <button key={u.uid} disabled={linkSaving} onClick={() => handleLinkUser(u.uid)}
                  className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-white/5 transition-colors disabled:opacity-50">
                  <div className="w-7 h-7 rounded-full bg-brand/10 flex items-center justify-center shrink-0">
                    <span className="text-xs font-bold text-brand">{getInitials(u.displayName)}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold truncate">{u.displayName}</p>
                    <p className="text-xs opacity-40 truncate">{u.email}</p>
                  </div>
                  {linkSaving && <span className="text-xs opacity-40">…</span>}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
