import { Outlet } from 'react-router-dom'
import { TopNav } from './TopNav';
import { UpdatePrompt } from '@/components/ui/UpdatePrompt'

export function AppShell() {
  return (
    <div className="flex flex-col h-dvh">
      <TopNav />
      <main className="flex-1 overflow-y-auto pt-4 px-4 pb-8">
        <div className="max-w-lg mx-auto w-full">
          <Outlet />
        </div>
      </main>
      <UpdatePrompt />
    </div>
  )
}