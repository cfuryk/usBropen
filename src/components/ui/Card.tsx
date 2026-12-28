import { ReactNode } from 'react'
import { Card } from 'konsta/react'

interface Props {
  children: ReactNode
  className?: string
}

export function OldCard({ children, className = '' }: Props) {
  return (
    <div className={`bg-card-bg rounded-xl border border-card-border ${className}`}>
      {children}
    </div>
  )
}

export function USBropenCard(props: {
  header?: string,
  body: string | React.JSX.Element,
  footer?: string | React.JSX.Element,
  onClick?: () => void
}) {
  if (!props.header) {
    return (
      <Card
        outline
        footer={props.footer}
        onClick={props.onClick}
      >
        {props.body}
      </Card>
    )
  }
  else {
    return (
      <Card
        outline
        header={<p className="font-bold">{props.header}</p>}
        footer={props.footer}
        onClick={props.onClick}
      >
        {props.body}
      </Card>
    )
  }
}