import { NavLink, Outlet } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'

export default function App() {
  return (
    <div className="min-h-screen bg-neutral-50">
      <header className="border-b bg-white">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center gap-4">
          <NavLink to="/" className="text-xl font-semibold">Social SPA</NavLink>
          <nav className="ml-auto flex items-center gap-4 text-sm">
            <NavLink to="/" className={({isActive})=>`hover:text-blue-600 ${isActive? 'text-blue-600 font-medium':''}`}>Home</NavLink>
            <NavLink to="/dashboard" className={({isActive})=>`hover:text-blue-600 ${isActive? 'text-blue-600 font-medium':''}`}>Dashboard</NavLink>
            <NavLink to="/register" className={({isActive})=>`hover:text-blue-600 ${isActive? 'text-blue-600 font-medium':''}`}>Register</NavLink>
          </nav>
        </div>
      </header>
      <main>
        <Outlet />
      </main>
      <Toaster position="top-right" />
    </div>
  )
}
