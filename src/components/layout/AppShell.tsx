import { Outlet } from 'react-router-dom'
import { TopNav } from './TopNav'

export function AppShell() {
  return (
<<<<<<< HEAD
    <div className="flex flex-col min-h-dvh bg-white">
=======
    <div className="flex flex-col min-h-screen bg-gray-900">
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
      <TopNav />
      <main className="flex-1 pt-4 px-4 pb-8 max-w-lg mx-auto w-full">
        <Outlet />
      </main>
    </div>
  )
}
