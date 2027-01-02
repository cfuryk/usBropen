const FALLBACK = '/images/events/courses/Default.png'

const courseLogoMap: { key: string; src: string }[] = [
    { key: '1781 Club', src: '/images/events/courses/1781.png' },
    { key: 'Avalon', src: '/images/events/courses/Avalon.png' },
    { key: 'Cedarbrook', src: '/images/events/courses/Cedarbrook.png' },
    { key: 'Chartier', src: '/images/events/courses/Chartiers.png' },
    { key: 'Cranberry Highlands Golf Course', src: '/images/events/courses/Cranberry.png' },
    { key: 'Diamond Run', src: '/images/events/courses/DiamondRun.png' },
    { key: 'Duck Hollow', src: '/images/events/courses/DuckHollow.png' },
    { key: 'Firestone Farms', src: '/images/events/courses/FirestoneFarms.png' },
    { key: 'Fox Chapel', src: '/images/events/courses/FoxChapel.png' },
    { key: 'Lindenwood', src: '/images/events/courses/Lindenwood.png' },
    { key: 'Madison Club', src: '/images/events/courses/MadisonClub.png' },
    { key: 'Nevillewood', src: '/images/events/courses/Nevillewood.png' },
    { key: 'Olde Stonewall', src: '/images/events/courses/OldeStonewall.png' },
    { key: 'Pinehurst Cc — No. 2',    src: '/images/events/courses/No2.png' },
    { key: 'Pinehurst Cc — No. 4',   src: '/images/events/courses/No4.png' },
    { key: 'Pinehurst Cc — No. 8',   src: '/images/events/courses/No8.png' },
    { key: 'Pinehurst CC — No. 10',  src: '/images/events/courses/No10.png' },
    { key: 'no. 11',  src: '/images/events/courses/No11.png' },
    { key: 'no 11',   src: '/images/events/courses/No11.png' },
    { key: 'Pinehurst CC — The Cradle',  src: '/images/events/courses/Cradle.png' },
    { key: 'Pinehurst CC — Thistle Dhu', src: '/images/events/courses/Thistle.png' },
    { key: 'Quicksilver', src: '/images/events/courses/Quicksilver.png' },
    { key: 'Rolling Green', src: '/images/events/courses/RollingGreen.png' },
    { key: 'South Hills', src: '/images/events/courses/SouthHills.png' },
    { key: 'South Park', src: '/images/events/courses/SouthPark.png' },
    { key: 'Southpointe', src: '/images/events/courses/Southpointe.png' },
    { key: 'Totteridge', src: '/images/events/courses/Totteridge.png' },
    { key: 'Treesdale', src: '/images/events/courses/Treesdale.png' },
    { key: 'Valley Brook', src: '/images/events/courses/ValleyBrook.png' },
    { key: 'Virginia Beach National', src: '/images/events/courses/VBNational.png' },
    { key: 'thistle', src: '/images/events/courses/Thistle.png' },
]

export function getCourseLogoSrc(courseName: string | null | undefined): string {
    if (!courseName) return FALLBACK
    const lower = courseName.toLowerCase()
    return courseLogoMap.find(({ key }) => lower.includes(key.toLowerCase()))?.src ?? FALLBACK
}
