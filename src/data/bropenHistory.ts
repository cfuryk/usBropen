export interface BropenYear {
  year: number
  location: string
  scrambleWinners: string[]
  bestInShow: string
  logo?: string  // path under /images/events/
}

export const BROPEN_HISTORY: BropenYear[] = [
  {
    year: 2021,
    location: 'Fowlers Mill Golf Course',
    scrambleWinners: ['No Scramble'],
    bestInShow: 'NA',
    logo: '/images/events/2021_History.png',
  },  
  {
    year: 2022,
    location: 'Sleepy Hollow Golf Course',
    scrambleWinners: ['No Scramble'],
    bestInShow: 'Michael Dvorchak',
    logo: '/images/events/2022_History.png',
  },
  {
    year: 2023,
    location: 'Eagle Sticks Golf Club',
    scrambleWinners: ['TJ Obrien', 'Paul Mansfield', 'Brandon Pfaff', 'Kris Koeppl'],
    bestInShow: 'Christopher Furyk',
    logo: '/images/events/2023_History.png',
  },
  {
    year: 2024,
    location: 'Avalon Lakes Country Club',
    scrambleWinners: ['JR Measures', 'Ryan Shoplik', 'Brandon Pfaff', 'Ryan Zelder'],
    bestInShow: 'Eric Kirsch',
    logo: '/images/events/2024_History.png',
  },
  {
    year: 2025,
    location: 'The Field Club at Avalon',
    scrambleWinners: ['Chris Furyk', 'Brad Payne', 'Justin Granger', 'Steve Bronder'],
    bestInShow: 'Josh Dvorchak',
    logo: '/images/events/2025_History.png',
  },
  {
    year: 2026,
    location: 'Squaw Creek Country Club',
    scrambleWinners: ['Josh Dvorchak','Brandon Pfaff','Nick Wasylik','Eric Kirsch'],
    bestInShow: 'Nick Wasylik',
    logo: '/images/events/2026_History.png',
  },
  {
    year: 2027,
    location: 'Pinehurst Resort',
    scrambleWinners: ['TBD'],
    bestInShow: 'TBD',
    logo: '/images/events/2027_History.png',
  },
]
