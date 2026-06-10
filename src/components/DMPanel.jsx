import { useEffect, useMemo, useState } from "react";
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";

import { db } from "../firebase";

const formatTime = (timestamp) => {
  if (!timestamp?.toDate) return "Sending...";

  return timestamp.toDate().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
};

const isOnline = (user) => {
  const activeRecently = Date.now() - Number(user.lastSeen || 0) < 45000;

  return user.status === "online" && activeRecently;
};

export default function DMPanel({ currentUser }) {
  const [users, setUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);

  const [messages, setMessages] = useState([]);
  const [messageText, setMessageText] = useState("");

  const [errorMessage, setErrorMessage] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, "users"),

      (snapshot) => {
        const userList = snapshot.docs
          .map((userDocument) => ({
            id: userDocument.id,
            ...userDocument.data(),
          }))
          .filter((user) => user.id !== currentUser.uid)
          .sort((firstUser, secondUser) =>
            (firstUser.name || "").localeCompare(secondUser.name || "")
          );

        setUsers(userList);
        setErrorMessage("");

        setSelectedUser((existingUser) => {
          if (!existingUser) return null;

          return (
            userList.find((user) => user.id === existingUser.id) || null
          );
        });
      },

      (error) => {
        console.error("Could not load users:", error);

        setErrorMessage(
          "Could not load users. Publish the Firestore security rules."
        );
      }
    );

    return unsubscribe;
  }, [currentUser.uid]);

  const participantIds = useMemo(() => {
  if (!selectedUser) return [];

  return [currentUser.uid, selectedUser.id].sort();
}, [currentUser.uid, selectedUser]);

const chatId = useMemo(() => {
  if (participantIds.length !== 2) return null;

  return participantIds.join("_");
}, [participantIds]);

  useEffect(() => {
    if (!chatId) {
      setMessages([]);
      return undefined;
    }

    const messagesQuery = query(
      collection(db, "chats", chatId, "messages"),
      orderBy("createdAt", "asc")
    );

    const unsubscribe = onSnapshot(
      messagesQuery,

      (snapshot) => {
        const messageList = snapshot.docs.map((messageDocument) => ({
          id: messageDocument.id,
          ...messageDocument.data(),
        }));

        setMessages(messageList);
        setErrorMessage("");
      },

      (error) => {
        console.error("Could not load messages:", error);

        setErrorMessage(
          "Could not load this conversation. Check your Firestore rules."
        );
      }
    );

    return unsubscribe;
  }, [chatId]);

  const sendMessage = async (event) => {
    event.preventDefault();

    if (!selectedUser || !chatId || !messageText.trim() || sending) return;

    const trimmedMessage = messageText.trim();

    setSending(true);
    setErrorMessage("");

    try {
      await setDoc(
  doc(db, "chats", chatId),
  {
    participantIds,
    participantNames: {
      [currentUser.uid]:
        currentUser.displayName || currentUser.email.split("@")[0],

      [selectedUser.id]: selectedUser.name || selectedUser.email,
    },
    lastMessage: trimmedMessage,
    updatedAt: serverTimestamp(),
  },
  { merge: true }
);

      await addDoc(collection(db, "chats", chatId, "messages"), {
        text: trimmedMessage,
        senderId: currentUser.uid,
        senderName:
          currentUser.displayName || currentUser.email.split("@")[0],
        receiverId: selectedUser.id,
        createdAt: serverTimestamp(),
      });

      setMessageText("");
    } catch (error) {
      console.error("Could not send message:", error);

      setErrorMessage(
        "Message could not be sent. Check your Firestore rules and try again."
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="dm-layout">
      <aside className="users-sidebar">
        <div className="sidebar-heading">
          <h2>Direct Messages</h2>
          <p>Select a user to start chatting.</p>
        </div>

        {users.length === 0 ? (
          <p className="muted-text sidebar-empty">
            No other users found. Register another account in an incognito
            browser window.
          </p>
        ) : (
          <div className="users-list">
            {users.map((user) => {
              const selected = selectedUser?.id === user.id;

              return (
                <button
                  key={user.id}
                  className={
                    selected ? "user-row selected-user" : "user-row"
                  }
                  onClick={() => setSelectedUser(user)}
                >
                  <span
                    className={
                      isOnline(user)
                        ? "status-dot online-dot"
                        : "status-dot offline-dot"
                    }
                  />

                  <span className="user-details">
                    <strong>{user.name || user.email}</strong>
                    <small>{isOnline(user) ? "Online" : "Offline"}</small>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </aside>

      <section className="chat-panel">
        {!selectedUser ? (
          <div className="chat-placeholder">
            <h2>Your Messages</h2>

            <p>
              Choose a user from the sidebar to open a private conversation.
            </p>

            {errorMessage && (
              <p className="error-message">{errorMessage}</p>
            )}
          </div>
        ) : (
          <>
            <header className="chat-header">
              <div>
                <h2>{selectedUser.name || selectedUser.email}</h2>

                <p>
                  {isOnline(selectedUser)
                    ? "Online now"
                    : "Currently offline"}
                </p>
              </div>
            </header>

            <div className="messages-container">
              {messages.length === 0 ? (
                <div className="empty-chat">
                  <p>No messages yet. Say hello 👋</p>
                </div>
              ) : (
                messages.map((message) => {
                  const sentByMe = message.senderId === currentUser.uid;

                  return (
                    <div
                      className={
                        sentByMe
                          ? "message-row message-row-mine"
                          : "message-row"
                      }
                      key={message.id}
                    >
                      <div
                        className={
                          sentByMe
                            ? "message-bubble my-message"
                            : "message-bubble received-message"
                        }
                      >
                        <p>{message.text}</p>
                        <span>{formatTime(message.createdAt)}</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {errorMessage && (
              <p
                className="error-message"
                style={{ padding: "0 14px" }}
              >
                {errorMessage}
              </p>
            )}

            <form className="message-form" onSubmit={sendMessage}>
              <input
                type="text"
                placeholder={`Message ${selectedUser.name || "user"}...`}
                value={messageText}
                onChange={(event) => setMessageText(event.target.value)}
                maxLength="600"
              />

              <button
                className="small-primary-button"
                disabled={sending}
              >
                {sending ? "Sending..." : "Send"}
              </button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}