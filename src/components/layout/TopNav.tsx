import { useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate, Link} from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { Button, Navbar, Page, Panel, Link as KonstaLink, Icon, MenuList, MenuListItem } from 'konsta/react';
import { borderMain, colorMainBlack } from './css';
import { ChartBarIcon, CloudArrowDownIcon, IdentificationIcon, MinusCircleIcon, ShieldExclamationIcon, UserCircleIcon, XMarkIcon } from '@heroicons/react/24/solid'

function MenuSheet(props:{initials:string}) {

  const [menuSheetOpened, setMenuSheetOpened] = useState(false);
  const { currentUser, userProfile, signOut } = useAuth()
  const navigate = useNavigate();

  async function handleClearCache() {
      setMenuSheetOpened(false)
    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations()
      await Promise.all(registrations.map((r) => r.unregister()))
    }
    if ('caches' in window) {
      const keys = await caches.keys()
      await Promise.all(keys.map((k) => caches.delete(k)))
    }
    window.location.href = '/?updated=' + Date.now()
  }

  function actionRoute(route:string) {
    setMenuSheetOpened(false);
    navigate(route)
  }

  return (
    <>
      <Button
        rounded
        style={{height: "35px", width: "35px"}}
        onClick={() => setMenuSheetOpened(true)}>{props.initials}</Button>
      {createPortal(
        <Panel
          side="right"
          // floating
          opened={menuSheetOpened}
          onBackdropClick={() => setMenuSheetOpened(false)}
        >
          <Page>
            <Navbar
              innerClassName="!h-full"
              title="Menu"
              style={{
                backgroundColor: colorMainBlack,
                borderBottom: borderMain,
                height: "50px"
              }}
              right={
                <KonstaLink iconOnly onClick={() => setMenuSheetOpened(false)}>
                  <Icon 
                    ios={<XMarkIcon className="w-7 h-7" />}
                  />
                </KonstaLink>
              }
            />
            <MenuList>
                <MenuListItem
                  title="Profile"
                  onClick={() => actionRoute("/profile")}
                  media={<UserCircleIcon className="w-6 h-6 text-white" />}
                />
                <MenuListItem
                  title="My Scores"
                  onClick={() => actionRoute("/my-scores")}
                  media={<ChartBarIcon className="w-6 h-6 text-white" />}
                />
                {currentUser && (<MenuListItem
                  title="My Handicap Card"
                  onClick={() => actionRoute(`/golfer/${currentUser.uid}`)}
                  media={<IdentificationIcon className="w-6 h-6 text-white" />}
                />)}
                {userProfile?.isAdmin && (<MenuListItem
                  title="Admin"
                  onClick={() => actionRoute("/admin")}
                  media={<ShieldExclamationIcon className="w-6 h-6 text-white" />}
                />)}
                <MenuListItem
                  title="Update App"
                  onClick={() => handleClearCache()}
                  media={<CloudArrowDownIcon className="w-6 h-6 text-white" />}
                />
                <MenuListItem
                  title="Logout"
                  onClick={() => signOut()}
                  media={<MinusCircleIcon className="w-6 h-6 text-white" />}
                />
            </MenuList>
          </Page>
        </Panel>,
        document.getElementById('root')!
      )}
    </>
  )
}

export function TopNav() {

  const { userProfile } = useAuth()
  const { pathname } = useLocation()

  const initials = userProfile?.displayName
    ? userProfile.displayName.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('')
    : '?'

  return (
      <Navbar
        innerClassName="!h-full"
        style={{
          backgroundColor: colorMainBlack,
          borderBottom: borderMain,
          height: "55px",
        }}
        left={
          <div className="flex items-center h-full">
            <Link to="/">
              <img src="/images/events/USBROPEN_Basic_27.png" alt="TeeSheet" style={{ height: '35px' }} />
            </Link>
          </div>
        }
        right={
          <div className="flex items-center gap-2 h-full">
            {userProfile?.scrambleAccess && (
              <Link
                to="/scramble"
                className={`inline-flex items-center px-3 h-8 rounded-lg text-sm font-bold transition-colors ${
                  pathname.startsWith('/scramble')
                    ? 'bg-red-700 text-white'
                    : 'bg-red-600 text-white hover:bg-red-700'
                }`}
              >
                Scramble
              </Link>
            )}
            <MenuSheet initials={initials} />
          </div>
        }
    />
  )
}