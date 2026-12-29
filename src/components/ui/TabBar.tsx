import { colorMainBlue } from "@/components/layout/css";

interface Tab {
  key: string
  label: string
  alertCount?: number
}

interface Props {
  tabs: Tab[]
  active: string
  onChange: (key: string) => void
}

export function TabBar({ tabs, active, onChange }: Props) {
  return (
    <div className="sticky top-0 z-30 bg-white ios:bg-black border-b border-black/10 ios:border-white/10 flex -mx-4 px-4">
      {tabs.map((tab) => {
        const isActive = active === tab.key;
        return (
          <button
            key={tab.key}
            type="button"
            onClick={() => onChange(tab.key)}
            style={isActive ? { color: colorMainBlue, borderColor: colorMainBlue } : undefined}
            className={`flex-1 py-2.5 text-sm transition-colors border-b-2 -mb-px relative inline-flex items-center justify-center gap-1.5 ${
              isActive
                ? 'font-semibold'
                : 'border-transparent text-black/40 ios:text-white/40 font-medium hover:text-brand'
            }`}
          >
            {tab.label}
            {tab.alertCount != null && tab.alertCount > 0 && (
              <span className="relative flex items-center justify-center">
                <span className="animate-ping absolute inline-flex h-4 w-4 rounded-full bg-blue-600 opacity-60" />
                <span className="relative inline-flex items-center justify-center h-4 w-4 rounded-full bg-blue-600 text-white text-[10px] font-bold leading-none">
                  {tab.alertCount}
                </span>
              </span>
            )}
          </button>
        );
      })}
    </div>
  )
}
