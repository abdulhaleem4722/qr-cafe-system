import { useEffect, useState } from 'react'
import axios from 'axios'

function App() {
  const [status, setStatus] = useState('Checking...')

  useEffect(() => {
    axios
      .get('http://localhost:5000/')
      .then((res) => setStatus(res.data))
      .catch(() => setStatus('Server se connect nahi hua ❌'))
  }, [])

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-amber-50">
      <h1 className="text-4xl font-bold text-amber-700">QR Cafe System</h1>
      <p className="text-gray-700">{status}</p>
    </div>
  )
}

export default App