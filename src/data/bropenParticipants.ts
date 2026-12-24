export interface BropenParticipant {
    name: string
    email: string
    phone: string
}

export const BROPEN_PARTICIPANTS: BropenParticipant[] = [
    { name: 'Kyle Dowler', email: 'wvukyle@gmail.com', phone: '4125141302' },
    { name: 'Chris Furyk', email: 'chris.furyk@yahoo.com', phone: '4122253394' },
    { name: 'Kris Koeppl', email: 'kris.koeppl@gmail.com', phone: '4122876381' },
    { name: 'Justin Granger', email: 'justin.granger01@gmail.com', phone: '4128494933' },
    { name: 'Steve Hart', email: 'sdhart211@gmail.com', phone: '4128481746' },
    { name: 'Josh Dvorchak', email: 'Dvo1293@hotmail.com', phone: '7245571616' },
    { name: 'Ryan Shoplik', email: 'rshoplik@gmail.com', phone: '4129778606' },
    { name: 'TJ Obrien', email: 'tobrien0607@gmail.com', phone: '4127206057'},
    { name: 'Brian Marquette', email: 'tbd', phone: '7247195570' },
    { name: 'Mike Dvorchak', email: 'mjdvorchak@gmail.com', phone: '7245575936' },
    { name: 'Mike Hull', email: 'mhull07.mh@gmail.com', phone: '4127199358' },
    { name: 'Paul Mansfield', email: 'pjm251@gmail.com', phone: '7249891659' },
]

export const ROOM_ASSIGNMENTS: [string, string][] = [
    ['Kyle Dowler', 'Brian Marquette'],
    ['Steve Hart', 'Justin Granger'],
    ['Kris Koeppl', 'TJ Obrien'],
    ['Mike Hull', 'Paul Mansfield'],
    ['Josh Dvorchak', 'Mike Dvorchak'],
    ['Ryan Shoplik', 'Chris Furyk'],
]

export function formatPhone(raw: string): string {
    const digits = raw.replace(/\D/g, '')
    if (digits.length === 10) {
        return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`
    }
    return raw
}

export function getInitials(name: string): string {
    return name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('')
}
