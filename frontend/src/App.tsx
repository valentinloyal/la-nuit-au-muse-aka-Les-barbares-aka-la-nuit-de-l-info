import { useState } from 'react'
import { AccountPanel } from './AccountPanel'
import { CasinoGallery } from './casino/CasinoGallery'
import { supabase } from './supabase'

export default function App() {
  const { pathname } = window.location
  return pathname === '/casino' || pathname === '/casino/' ? <CasinoGallery /> : <Museum />
}

function Museum() {
  const [status, setStatus] = useState('')

  async function checkApi() {
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/health`)
      if (!response.ok) throw new Error(`HTTP ${response.status}`)

      const data = await response.json()
      setStatus(`API : ${data.status}`)
    } catch {
      setStatus('API inaccessible')
    }
  }

  return (
    <main className="mx-auto max-w-xl p-8">
      <h1 className="text-3xl font-bold">La Nuit au Musée</h1>
      <button
        type="button"
        onClick={checkApi}
        className="mt-4 rounded bg-indigo-600 px-4 py-2 text-white"
      >
        Tester l’API
      </button>
      <p className="mt-2" role="status">{status}</p>
      <a className="mt-4 inline-block text-indigo-700 underline" href="/casino">
        Galerie du casino
      </a>
      {supabase && <AccountPanel client={supabase} />}
    </main>
  )
}
