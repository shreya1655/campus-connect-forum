import { useEffect, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import {
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";

import { auth, db } from "./firebase";
import AuthPage from "./components/AuthPage";
import DMPanel from "./components/DMPanel";
import Forum from "./components/Forum";
import PostPage from "./components/PostPage";

import "./App.css";

export default function App() {
  const [user, setUser] = useState(null);
  const [checkingLogin, setCheckingLogin] = useState(true);

  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setCheckingLogin(false);
    });

    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!user) return undefined;

    const updatePresence = async () => {
      try {
        await setDoc(
          doc(db, "users", user.uid),
          {
            uid: user.uid,
            name: user.displayName || user.email.split("@")[0],
            email: user.email,
            status: "online",
            lastSeen: Date.now(),
          },
          { merge: true }
        );
      } catch (error) {
        console.error("Could not update presence:", error);
      }
    };

    updatePresence();

    const intervalId = setInterval(updatePresence, 15000);

    return () => {
      clearInterval(intervalId);
    };
  }, [user]);

  const handleLogout = async () => {
    try {
      if (user) {
        await setDoc(
          doc(db, "users", user.uid),
          {
            status: "offline",
            lastSeen: Date.now(),
          },
          { merge: true }
        );
      }

      await signOut(auth);
      navigate("/");
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  if (checkingLogin) {
    return <div className="center-screen">Loading Campus Connect...</div>;
  }

  if (!user) {
    return <AuthPage />;
  }

  const messagesTabIsActive = location.pathname === "/messages";

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <h1>Campus Connect</h1>
          <p>Discuss ideas and connect privately.</p>
        </div>

        <div className="topbar-user">
          <div>
            <strong>{user.displayName || user.email.split("@")[0]}</strong>
            <span>{user.email}</span>
          </div>

          <button className="secondary-button" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </header>

      <nav className="tabbar">
        <button
          className={!messagesTabIsActive ? "tab active-tab" : "tab"}
          onClick={() => navigate("/")}
        >
          Discussion Forum
        </button>

        <button
          className={messagesTabIsActive ? "tab active-tab" : "tab"}
          onClick={() => navigate("/messages")}
        >
          Direct Messages
        </button>
      </nav>

      <main className="page-content">
        <Routes>
          <Route path="/" element={<Forum user={user} />} />

          <Route
            path="/posts/:postId"
            element={<PostPage user={user} />}
          />

          <Route
            path="/messages"
            element={<DMPanel currentUser={user} />}
          />
        </Routes>
      </main>
    </div>
  );
}