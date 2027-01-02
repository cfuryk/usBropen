import { useState } from 'react'
import { createPortal } from 'react-dom'
import { ListInput, Dialog, DialogButton } from 'konsta/react'
import { CheckCircleIcon } from '@heroicons/react/24/solid'

export interface SelectOption {
  value: string
  label: string
  disabled?: boolean
}

interface Props {
  label: string
  options: SelectOption[]
  value?: string
  onChange?: (value: string) => void
  placeholder?: string
  defaultValue?: string
  info?: string
  media?: React.ReactNode
  inputClassName?: string
  outline?: boolean
}

export function SelectListInput({
  label,
  options,
  value,
  onChange,
  placeholder,
  defaultValue,
  info,
  media,
  inputClassName = 'text-sm',
  outline = true,
}: Props) {
  const [open, setOpen] = useState(false)

  const dialog = createPortal(
    <Dialog opened={open} onBackdropClick={() => setOpen(false)} title={label}>
      <div className="overflow-y-auto overflow-x-hidden" style={{ maxHeight: '50vh' }}>
        <div>
          {options.map((opt) => (
            <button
              key={opt.value}
              type="button"
              disabled={opt.disabled}
              className="flex items-center w-full px-4 py-3 gap-3 text-left disabled:opacity-40 active:bg-white/5 border-b border-white/10 last:border-0"
              onClick={() => {
                if (opt.disabled) return
                onChange?.(opt.value)
                setOpen(false)
              }}
            >
              <span className="flex-1 min-w-0 text-xs truncate">{opt.label}</span>
              {opt.value === value && <CheckCircleIcon className="w-5 h-5 text-blue-500 shrink-0" />}
            </button>
          ))}
        </div>
      </div>
      <DialogButton onClick={() => setOpen(false)}>Cancel</DialogButton>
    </Dialog>,
    document.getElementById('root')!,
  )

  return (
    <>
      {/* Transparent overlay intercepts the tap so the native select never opens */}
      <div style={{ position: 'relative' }}>
        <ListInput
          outline={outline}
          label={label}
          type="select"
          value={value}
          defaultValue={defaultValue}
          onChange={(e: React.ChangeEvent<HTMLSelectElement>) => onChange?.(e.target.value)}
          info={info}
          media={media}
          inputClassName={inputClassName}
        >
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map((opt) => (
            <option key={opt.value} value={opt.value} disabled={opt.disabled}>
              {opt.label}
            </option>
          ))}
        </ListInput>
        <div
          style={{ position: 'absolute', inset: 0, cursor: 'pointer' }}
          onClick={() => setOpen(true)}
        />
      </div>
      {dialog}
    </>
  )
}
