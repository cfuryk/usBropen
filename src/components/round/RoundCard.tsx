import { Link } from 'react-router-dom'
import type { Round } from '@/types'
import { formatDate, formatTime } from '@/lib/formatters'
import { Card } from 'konsta/react'
import { colorMainBlue, colorMainGreen, colorMainRed, colorMainWhite } from '../layout/css'
import { Chip } from '@/components/ui/Chip'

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
