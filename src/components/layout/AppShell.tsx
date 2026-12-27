import { Outlet } from 'react-router-dom'
import { Page } from 'konsta/react';
import { TopNav } from './TopNav';

export function AppShell() {

  return (
    <Page>
      <TopNav/>
      <main className="flex-1 pt-4 px-4 pb-8 max-w-lg mx-auto w-full">
        <Outlet />
      </main>
    </Page>
  )
}