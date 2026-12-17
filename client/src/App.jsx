import { useAuth } from './context/AuthContext.jsx';
import AuthPage from './pages/AuthPage.jsx';
import Dashboard from './pages/Dashboard.jsx';

// Two screens only, so a simple if/else is enough and no router is needed.
export default function App() {
  const { auth } = useAuth();
  return auth ? <Dashboard /> : <AuthPage />;
}
