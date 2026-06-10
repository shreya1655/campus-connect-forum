import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";

import { db } from "../firebase";

const formatDate = (timestamp) => {
  if (!timestamp?.toDate) return "Just now";

  return timestamp.toDate().toLocaleString([], {
    dateStyle: "medium",
    timeStyle: "short",
  });
};

export default function Forum({ user }) {
  const [posts, setPosts] = useState([]);

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    const postsQuery = query(
      collection(db, "posts"),
      orderBy("createdAt", "desc")
    );

    const unsubscribe = onSnapshot(
      postsQuery,

      (snapshot) => {
        const postList = snapshot.docs.map((postDocument) => ({
          id: postDocument.id,
          ...postDocument.data(),
        }));

        setPosts(postList);
        setErrorMessage("");
      },

      (error) => {
        console.error("Could not load posts:", error);
        setErrorMessage("Could not load discussion posts.");
      }
    );

    return unsubscribe;
  }, []);

  const createPost = async (event) => {
    event.preventDefault();

    if (!title.trim() || !body.trim()) return;

    setSubmitting(true);
    setErrorMessage("");

    try {
      await addDoc(collection(db, "posts"), {
        title: title.trim(),
        body: body.trim(),
        authorId: user.uid,
        authorName: user.displayName || user.email.split("@")[0],
        authorEmail: user.email,
        createdAt: serverTimestamp(),
      });

      setTitle("");
      setBody("");
    } catch (error) {
      console.error("Could not create post:", error);
      setErrorMessage("Could not publish your post.");
    } finally {
      setSubmitting(false);
    }
  };

  const deletePost = async (post) => {
    if (post.authorId !== user.uid) return;

    const shouldDelete = window.confirm(
      "Delete this discussion and all its comments permanently?"
    );

    if (!shouldDelete) return;

    try {
      const commentsSnapshot = await getDocs(
        collection(db, "posts", post.id, "comments")
      );

      const batch = writeBatch(db);

      commentsSnapshot.forEach((commentDocument) => {
        batch.delete(commentDocument.ref);
      });

      batch.delete(doc(db, "posts", post.id));

      await batch.commit();
    } catch (error) {
      console.error("Could not delete post:", error);
      setErrorMessage("Could not delete this post.");
    }
  };

  return (
    <div className="forum-layout">
      <section className="create-post-card">
        <div className="section-heading">
          <h2>Start a Discussion</h2>
          <p>Ask a question, share an idea, or request advice.</p>
        </div>

        <form className="post-form" onSubmit={createPost}>
          <input
            type="text"
            placeholder="Discussion title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength="120"
            required
          />

          <textarea
            placeholder="Explain your topic..."
            value={body}
            onChange={(event) => setBody(event.target.value)}
            rows="5"
            maxLength="1200"
            required
          />

          <button className="primary-button" disabled={submitting}>
            {submitting ? "Posting..." : "Publish Post"}
          </button>
        </form>
      </section>

      <section>
        <div className="section-heading feed-heading">
          <h2>Community Feed</h2>

          <p>
            {posts.length} discussion post{posts.length !== 1 ? "s" : ""}
          </p>
        </div>

        {errorMessage && <p className="error-message">{errorMessage}</p>}

        {posts.length === 0 ? (
          <div className="empty-state">
            <h3>No discussions yet</h3>
            <p>Create the first post for your community.</p>
          </div>
        ) : (
          <div className="posts-list">
            {posts.map((post) => (
              <article className="post-card" key={post.id}>
                <div className="post-header">
                  <div>
                    <Link
                      className="post-title-link"
                      to={`/posts/${post.id}`}
                    >
                      <h3>{post.title}</h3>
                    </Link>

                    <p className="post-meta">
                      Posted by <strong>{post.authorName}</strong> ·{" "}
                      {formatDate(post.createdAt)}
                    </p>
                  </div>

                  {post.authorId === user.uid && (
                    <button
                      className="text-button danger-text"
                      onClick={() => deletePost(post)}
                    >
                      Delete
                    </button>
                  )}
                </div>

                <p className="post-body post-preview">{post.body}</p>

                <Link
                  className="open-discussion-link"
                  to={`/posts/${post.id}`}
                >
                  Open Discussion →
                </Link>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}