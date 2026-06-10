import { useState } from "react";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
} from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";

import { auth, db } from "../firebase";

export default function AuthPage() {
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [errorMessage, setErrorMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const isRegisterMode = mode === "register";

  const handleSubmit = async (event) => {
    event.preventDefault();

    setErrorMessage("");
    setSubmitting(true);

    try {
      if (isRegisterMode) {
        if (!name.trim()) {
          throw new Error("Please enter your name.");
        }

        const result = await createUserWithEmailAndPassword(
          auth,
          email.trim(),
          password
        );

        await updateProfile(result.user, {
          displayName: name.trim(),
        });

        await setDoc(doc(db, "users", result.user.uid), {
          uid: result.user.uid,
          name: name.trim(),
          email: result.user.email,
          status: "online",
          lastSeen: Date.now(),
        });
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
    } catch (error) {
      console.error(error);

      const readableMessage =
        error.code === "auth/email-already-in-use"
          ? "This email is already registered. Please log in."
          : error.code === "auth/invalid-credential"
          ? "Incorrect email or password."
          : error.code === "auth/weak-password"
          ? "Your password must contain at least 6 characters."
          : error.code === "auth/invalid-email"
          ? "Please enter a valid email address."
          : error.message || "Something went wrong.";

      setErrorMessage(readableMessage);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <section className="auth-card">
        <div className="auth-brand">
          <h1>Campus Connect</h1>
          <p>A discussion forum with private messaging.</p>
        </div>

        <h2>{isRegisterMode ? "Create your account" : "Welcome back"}</h2>

        <form className="auth-form" onSubmit={handleSubmit}>
          {isRegisterMode && (
            <label>
              Name
              <input
                type="text"
                placeholder="Enter your name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
              />
            </label>
          )}

          <label>
            Email
            <input
              type="email"
              placeholder="Enter your email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>

          <label>
            Password
            <input
              type="password"
              placeholder="Minimum 6 characters"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength="6"
              required
            />
          </label>

          {errorMessage && <p className="error-message">{errorMessage}</p>}

          <button className="primary-button full-width" disabled={submitting}>
            {submitting
              ? "Please wait..."
              : isRegisterMode
              ? "Register"
              : "Login"}
          </button>
        </form>

        <p className="auth-switch">
          {isRegisterMode
            ? "Already have an account?"
            : "Do not have an account?"}

          <button
            type="button"
            onClick={() => {
              setMode(isRegisterMode ? "login" : "register");
              setErrorMessage("");
            }}
          >
            {isRegisterMode ? "Login" : "Register"}
          </button>
        </p>
      </section>
    </div>
  );
}