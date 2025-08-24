import React from 'react'
import ReactDOM from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import App from './App'
import Home from './routes/Home'
import Register from './routes/Register'
import Dashboard from './routes/Dashboard'
import Group from './routes/Group'
import Profile from './routes/Profile'
import Post from './routes/Post'
import NotFound from './routes/NotFound'
import './index.css'

const router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
    errorElement: <NotFound />,
    children: [
      { index: true, element: <Home /> },
      { path: 'register', element: <Register /> },
      { path: 'dashboard', element: <Dashboard /> },
      { path: 'groups/:id', element: <Group /> },
      { path: 'profile/:id', element: <Profile /> },
      { path: 'posts/:id', element: <Post /> },
      { path: '*', element: <NotFound /> },
    ],
  },
])

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>,
)
