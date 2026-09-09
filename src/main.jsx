import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import {createBrowserRouter , RouterProvider} from 'react-router-dom'
import './index.css'
import App from './App.jsx'
import Events from '../components/Events.jsx'
import SingleEvent from '../components/SingleEvent.jsx'
import Story from '../components/story.jsx'
import Signup from '../components/Signup.jsx'
import Login from '../components/Login.jsx'
import { isAuthenticated } from './auth.js'
import { Navigate } from 'react-router-dom'

function ProtectedRoute({ children }) {
  return isAuthenticated() ? children : <Navigate to="/login" replace />;
}

const router = createBrowserRouter([
  {
    path: "/",
    element: <App />,
  },
  {
    path: "/events",
    element: <Events />,
  },
  {
    path: "/events/:eventId",
    element: (
        <SingleEvent />
    ),
  },
  {
    path: "/events/:eventId/:storyId",
    element: (
      <ProtectedRoute>
        <Story />
      </ProtectedRoute>
    ),
  },
  {
    path: "/signup",
    element: <Signup />,
  },
  {
    path: "/login",
    element: <Login />,
  },
]);

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <RouterProvider router={router}/>
  </StrictMode>
);
