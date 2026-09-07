import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import {createBrowserRouter , RouterProvider} from 'react-router-dom'
import './index.css'
import App from './App.jsx'
import Events from '../components/Events.jsx'
import SingleEvent from '../components/SingleEvent.jsx'
import Video from '../components/video.jsx'
import Signup from '../components/Signup.jsx'
import Login from '../components/Login.jsx'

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
    element: <SingleEvent />,
  },
  {
    path: "/video",
    element: <Video />,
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
