import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import type { Round } from '@/types'
import { formatDate, formatTime } from '@/lib/formatters'
import { Card } from 'konsta/react'
import { colorMainBlue, colorMainGreen, colorMainRed, colorMainWhite } from '../layout/css'
import { Chip, BulletList } from '@/components/ui'
import { BropenYear } from '@/data/bropenHistory';

interface Props {
    round: Round
    currentUserId: string
    showStatus?: boolean
    hostName?: string
    noLink?: boolean
    linkTo?: string
    addressMap?: React.ReactNode
}

export function RoundCard({ round, currentUserId: _currentUserId, showStatus: _showStatus, hostName: _hostName, noLink, linkTo, addressMap }: Props) {

    const to = linkTo ?? `/rounds/${round.roundId}`

    const inner = (
        <Card
            outline
            style={{marginBottom: "0px"}}
        >
            <div className="flex flex-col gap-0.5 min-w-0">
                <p className="font-bold truncate">{round.name}</p>
                <p className="font-bold truncate">{round.courseName}</p>
                <br/>
                <p className="text-sm opacity-50">{formatDate(round.date)} · {formatTime(round.date)}</p>
                {addressMap && <div>{addressMap}</div>}
                {(round.teeName || round.teeYardage != null) && (
                    <p className="text-sm opacity-50">
                        {round.teeName}{round.teeYardage != null ? ` · ${round.teeYardage.toLocaleString()} yds` : ''}
                    </p>
                )}
                {(round.teeRating != null || round.teeSlope != null) && (
                    <p className="text-sm opacity-50">
                        {[
                            round.teeRating != null ? `Rating ${round.teeRating}` : null,
                            round.teeSlope != null ? `Slope ${round.teeSlope}` : null,
                        ].filter(Boolean).join(' · ')}
                    </p>
                )}
            </div>
        </Card>
    )

    if (noLink) return inner
    return <Link to={to} className="block">{inner}</Link>
}

// ─── EventRoundCard ───────────────────────────────────────────────────────────

interface EventRoundCardProps {
    round: Round
    noLink?: boolean
    linkTo?: string
    addressMap?: React.ReactNode
    showTeeDetails?: boolean
}

const courseLogoMap: { key: string; src: string }[] = [
    { key: 'no. 2',   src: '/images/events/No2.png' },
    { key: 'no 2',    src: '/images/events/No2.png' },
    { key: 'no. 4',   src: '/images/events/No4.png' },
    { key: 'no 4',    src: '/images/events/No4.png' },
    { key: 'no. 8',   src: '/images/events/No8.png' },
    { key: 'no 8',    src: '/images/events/No8.png' },
    { key: 'no. 10',  src: '/images/events/No10.png' },
    { key: 'no 10',   src: '/images/events/No10.png' },
    { key: 'no. 11',  src: '/images/events/No11.png' },
    { key: 'no 11',   src: '/images/events/No11.png' },
    { key: 'cradle',  src: '/images/events/Cradle.png' },
    { key: 'thistle', src: '/images/events/Thistle.png' },
]

function getCourseLogoSrc(courseName: string): string {
    const lower = courseName.toLowerCase()
    return courseLogoMap.find(({ key }) => lower.includes(key))?.src ?? '/images/events/No4.png'
}

const statusStyle: Record<string, { label: string; color: string }> = {
    pending:   { label: 'Pending',   color: colorMainRed },
    active:    { label: 'Active',    color: colorMainBlue },
    completed: { label: 'Completed', color: colorMainGreen },
}

export function EventRoundCard({ round, noLink, linkTo, addressMap, showTeeDetails }: EventRoundCardProps) {
    const to = linkTo ?? `/rounds/${round.roundId}`
    const status = statusStyle[round.status] ?? statusStyle.pending

    const inner = (
        <Card outline style={{ marginBottom: 0 }}>
            {/* Main content */}
            <div className="flex gap-3">
                {/* Left: text info */}
                <div className="flex flex-col flex-1 min-w-0 gap-1">
                    <p className="font-bold text-base leading-tight truncate">{round.name}</p>
                    <p className="text-sm font-semibold opacity-60 truncate">{round.courseName}</p>
                    <div className="mt-2 pt-2 flex flex-col gap-0.5">
                        <p className="text-xs opacity-50">{formatDate(round.date)} · {formatTime(round.date)}</p>
                        {addressMap && <div className="text-xs">{addressMap}</div>}
                        {showTeeDetails && (round.teeName || round.teeYardage != null) && (
                            <p className="text-xs opacity-50">
                                {round.teeName}{round.teeYardage != null ? ` · ${round.teeYardage.toLocaleString()} yds` : ''}
                            </p>
                        )}
                        {showTeeDetails && (round.teeRating != null || round.teeSlope != null) && (
                            <p className="text-xs opacity-50">
                                {[
                                    round.teeRating != null ? `Rating ${round.teeRating}` : null,
                                    round.teeSlope != null ? `Slope ${round.teeSlope}` : null,
                                ].filter(Boolean).join(' · ')}
                            </p>
                        )}
                    </div>
                </div>

                {/* Right: course logo */}
                <div className="shrink-0 w-15 h-15 rounded-xl overflow-hidden ios:border ios:border-white/10 bg-white/5 flex items-center justify-center">
                    <img
                        src={getCourseLogoSrc(round.courseName)}
                        alt={round.courseName}
                        className="w-full h-full object-contain"
                    />
                </div>
            </div>

            {/* Footer strip — bleed to card edges */}
            <div className="-mx-4 -mb-4 mt-3 px-4 py-2.5 border-t ios:border-white/10 flex items-center justify-between gap-2">
                <Chip label={status.label} color={status.color} />
                <Chip label={round.memberIds?.length ?? 0} color={colorMainWhite} />
            </div>
        </Card>
    )

    if (noLink) return inner
    return <Link to={to} className="block">{inner}</Link>
}

export function EventRoundHistoryCard({ yr }: { yr: BropenYear }) {
    const [lightboxOpen, setLightboxOpen] = useState(false)

    return (
        <>
            <Card outline style={{ marginBottom: 0 }}>
                <div className="flex gap-3">
                    <div className="flex flex-col flex-1 min-w-0 gap-1">
                        <p className="font-bold text-base leading-tight">{yr.year} US Bropen</p>
                        <p className="text-sm font-semibold truncate">{yr.location}</p>
                        <div className="mt-2 flex flex-col gap-3">
                            <div>
                                <p className="text-xs font-bold uppercase tracking-widest opacity-40 mb-2">Scramble Winners</p>
                                <BulletList items={yr.scrambleWinners} />
                            </div>
                            <div>
                                <p className="text-xs font-bold uppercase tracking-widest opacity-40 mb-1">Best in Show</p>
                                <BulletList items={[yr.bestInShow]} />
                            </div>
                        </div>
                    </div>
                    {yr.logo && (
                        <button
                            onClick={() => setLightboxOpen(true)}
                            className="shrink-0 w-16 h-16 rounded-xl overflow-hidden ios:border ios:border-white/10 bg-white/5 flex items-center justify-center active:opacity-70"
                        >
                            <img src={yr.logo} alt={`${yr.year}`} className="w-full h-full object-contain" />
                        </button>
                    )}
                </div>
            </Card>

            {lightboxOpen && yr.logo && createPortal(
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 px-6"
                    onClick={() => setLightboxOpen(false)}
                >
                    <button
                        onClick={() => setLightboxOpen(false)}
                        className="absolute top-6 right-6 w-9 h-9 flex items-center justify-center rounded-full bg-white/10 text-white/80 hover:bg-white/20"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
                            <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                    </button>
                    <img
                        src={yr.logo}
                        alt={`${yr.year} US Bropen`}
                        className="max-w-full max-h-full rounded-2xl shadow-2xl"
                        onClick={(e) => e.stopPropagation()}
                    />
                </div>,
                document.getElementById('root')!
            )}
        </>
    )
}