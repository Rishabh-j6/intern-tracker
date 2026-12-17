import { createContext, useContext, useState } from 'react';

// Context lets any component read the logged-in user without passing props down every level.
const AuthContext = createContext(null);

function readSavedAuth() {
  try {
    return JSON.parse(localStorage.getItem('auth')); // { token, user } or null
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(readSavedAuth); // restores the login after a page refresh

  function saveAuth(data) {
    localStorage.setItem('auth', JSON.stringify(data));
    setAuth(data);
  }

  function logout() {
    localStorage.removeItem('auth');
    setAuth(null);
  }

  return <AuthContext.Provider value={{ auth, saveAuth, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
