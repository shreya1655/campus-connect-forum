import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
} from "firebase/firestore";

import { db } from "../firebase";

const formatDate = (timestamp) => {
  if (!timestamp?.toDate) return "Just now";

  return timestamp.toDate().toLocaleString([], {
    dateStyle: "medium",
    timeStyle: "short",
  });
};

export default function PostPage({ user }) {
  const { postId } = useParams();

  const [post, setPost] = useState(null);
  const [comments, setComments] = useState([]);

  const [commentText, setCommentText] = useState("");
  const [loadingPost, setLoadingPost] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    const unsubscribe = onSnapshot(
      doc(db, "posts", postId),

      (snapshot) => {
        if (!snapshot.exists()) {
          setPost(null);
          setErrorMessage("This discussion post no longer exists.");
        } else {
          setPost({
            id: snapshot.id,
            ...snapshot.data(),
          });

          setErrorMessage("");
        }

        setLoadingPost(false);
      },

      (error) => {
        console.error("Could not load post:", error);
        setErrorMessage("Could not load this discussion.");
        setLoadingPost(false);
      }
    );

    return unsubscribe;
  }, [postId]);

  useEffect(() => {
    const commentsQuery = query(
      collection(db, "posts", postId, "comments"),
      orderBy("createdAt", "asc")
    );

    const unsubscribe = onSnapshot(
      commentsQuery,

      (snapshot) => {
        const commentList = snapshot.docs.map((commentDocument) => ({
          id: commentDocument.id,
          ...commentDocument.data(),
        }));

        setComments(commentList);
      },

      (error) => {
        console.error("Could not load comments:", error);
        setErrorMessage("Could not load comments.");
      }
    );

    return unsubscribe;
  }, [postId]);

  const submitComment = async (event) => {
    event.preventDefault();

    if (!commentText.trim() || submitting) return;

    setSubmitting(true);
    setErrorMessage("");

    try {
      await addDoc(collection(db, "posts", postId, "comments"), {
        text: commentText.trim(),
        authorId: user.uid,
        authorName: user.displayName || user.email.split("@")[0],
        authorEmail: user.email,
        createdAt: serverTimestamp(),
      });

      setCommentText("");
    } catch (error) {
      console.error("Could not add comment:", error);
      setErrorMessage("Could not publish your comment.");
    } finally {
      setSubmitting(false);
    }
  };

  const deleteComment = async (comment) => {
    if (comment.authorId !== user.uid) return;

    try {
      await deleteDoc(
        doc(db, "posts", postId, "comments", comment.id)
      );
    } catch (error) {
      console.error("Could not delete comment:", error);
      setErrorMessage("Could not delete your comment.");
    }
  };

  if (loadingPost) {
    return <div className="center-card">Loading discussion...</div>;
  }

  if (!post) {
    return (
      <section className="discussion-page">
        <Link className="back-link" to="/">
          ← Back to Discussions
        </Link>

        <div className="empty-state">
          <h2>Discussion Not Found</h2>
          <p>{errorMessage}</p>
        </div>
      </section>
    );
  }

  return (
    <section className="discussion-page">
      <Link className="back-link" to="/">
        ← Back to Discussions
      </Link>

      <article className="discussion-main-card">
        <p className="discussion-label">Discussion Thread</p>

        <h1>{post.title}</h1>

        <p className="post-meta">
          Posted by <strong>{post.authorName}</strong> ·{" "}
          {formatDate(post.createdAt)}
        </p>

        <p className="discussion-body">{post.body}</p>
      </article>

      <section className="discussion-comments-card">
        <div className="comments-page-heading">
          <div>
            <h2>Comments</h2>

            <p>
              {comments.length} comment{comments.length !== 1 ? "s" : ""}
            </p>
          </div>
        </div>

        {errorMessage && <p className="error-message">{errorMessage}</p>}

        {comments.length === 0 ? (
          <p className="muted-text">
            No comments yet. Be the first person to respond.
          </p>
        ) : (
          <div className="thread-comments-list">
            {comments.map((comment) => (
              <article className="thread-comment-card" key={comment.id}>
                <div className="comment-header">
                  <div>
                    <strong>{comment.authorName}</strong>
                    <span>{formatDate(comment.createdAt)}</span>
                  </div>

                  {comment.authorId === user.uid && (
                    <button
                      className="text-button danger-text"
                      onClick={() => deleteComment(comment)}
                    >
                      Delete
                    </button>
                  )}
                </div>

                <p>{comment.text}</p>
              </article>
            ))}
          </div>
        )}

        <form className="thread-comment-form" onSubmit={submitComment}>
          <textarea
            placeholder="Share your response..."
            value={commentText}
            onChange={(event) => setCommentText(event.target.value)}
            rows="4"
            maxLength="800"
            required
          />

          <button className="primary-button" disabled={submitting}>
            {submitting ? "Posting..." : "Post Comment"}
          </button>
        </form>
      </section>
    </section>
  );
}