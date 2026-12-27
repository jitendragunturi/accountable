import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createBrowserRouter, Outlet } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { Toaster } from 'sonner'
import { Sidebar } from './components/Sidebar'
import { ContactPage } from './pages/ContactPage'
import { Contacts } from './pages/Contacts'
import { Dashboard } from './pages/Dashboard'
import { DealPage } from './pages/DealPage'
import { Deals } from './pages/Deals'
import { NotFound } from './pages/NotFound'
import { OrganizationPage } from './pages/OrganizationPage'
import { Organizations } from './pages/Organizations'
import { Pipeline } from './pages/Pipeline'

function Layout() {
  return (
    <div className="grid min-h-screen grid-cols-[216px_minmax(0,1fr)]">
      <Sidebar />
      <main className="px-7 pt-6 pb-8">
        <Outlet />
      </main>
    </div>
  )
}

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <Dashboard /> },
      { path: '/organizations', element: <Organizations /> },
      { path: '/organizations/:id', element: <OrganizationPage /> },
      { path: '/contacts', element: <Contacts /> },
      { path: '/contacts/:id', element: <ContactPage /> },
      { path: '/deals', element: <Deals /> },
      { path: '/deals/:id', element: <DealPage /> },
      { path: '/pipeline', element: <Pipeline /> },
      { path: '*', element: <NotFound /> },
    ],
  },
])

// The server is on this computer, so failing again straight away is the likely result of a retry
const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false, networkMode: 'always' },
    mutations: { networkMode: 'always' },
  },
})

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <Toaster
        position="bottom-center"
        toastOptions={{
          style: { fontFamily: 'var(--font-sans)', color: 'var(--color-ink)' },
          actionButtonStyle: { background: 'var(--color-green)', color: 'var(--color-ink)' },
        }}
      />
    </QueryClientProvider>
  )
}
