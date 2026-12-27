import React from 'react'
import ReactDOM from 'react-dom/client'
import { App } from 'konsta/react'
import App_Router from './App.tsx'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App theme="ios" dark={true}>
      <App_Router />
    </App>
  </React.StrictMode>,
)
