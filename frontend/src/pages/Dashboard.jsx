import React, { useEffect, useState } from 'react';
import { api } from '../api/client.js';

const STATUS_LABELS = {
  DRAFT: 'Draft',
  SCHEDULED: 'Scheduled',
  PUBLISHED: 'Published',
  FAILED: 'Failed',
};

function ComposeForm({ onCreated }) {
  const [content, setContent] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [visibility, setVisibility] = useState('PUBLIC');
  const [scheduledAt, setScheduledAt] = useState('');
  const [image, setImage] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const submit = async (publishNow) => {
    setSubmitting(true);
    setError(null);
    try {
      const form = new FormData();
      form.append('content', content);
      if (linkUrl) form.append('linkUrl', linkUrl);
      form.append('visibility', visibility);
      if (scheduledAt) form.append('scheduledAt', new Date(scheduledAt).toISOString());
      if (image) form.append('image', image);
      if (publishNow) form.append('publishNow', 'true');

      await api.createPost(form);
      setContent('');
      setLinkUrl('');
      setScheduledAt('');
      setImage(null);
      onCreated();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="card compose-card">
      <h2>Compose marketing content</h2>
      {error && <div className="error-banner">{error}</div>}
      <textarea
        placeholder="What do you want to share with your network?"
        rows={5}
        value={content}
        onChange={(e) => setContent(e.target.value)}
      />
      <div className="form-row">
        <label>
          Link URL (optional)
          <input value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} placeholder="https://…" />
        </label>
        <label>
          Visibility
          <select value={visibility} onChange={(e) => setVisibility(e.target.value)}>
            <option value="PUBLIC">Public</option>
            <option value="CONNECTIONS">Connections only</option>
          </select>
        </label>
      </div>
      <div className="form-row">
        <label>
          Image (optional, JPEG/PNG/GIF)
          <input type="file" accept="image/jpeg,image/png,image/gif" onChange={(e) => setImage(e.target.files[0])} />
        </label>
        <label>
          Schedule for later (optional)
          <input type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} />
        </label>
      </div>
      <div className="actions">
        <button disabled={submitting || !content.trim()} onClick={() => submit(false)}>
          {scheduledAt ? 'Schedule' : 'Save draft'}
        </button>
        <button
          className="primary"
          disabled={submitting || !content.trim() || !!scheduledAt}
          onClick={() => submit(true)}
        >
          Publish now
        </button>
      </div>
    </div>
  );
}

function PostRow({ post, onPublish, onDelete }) {
  return (
    <div className="post-row">
      <div className="post-row-main">
        <span className={`status-badge status-${post.status.toLowerCase()}`}>{STATUS_LABELS[post.status]}</span>
        <p>{post.content}</p>
        {post.linkUrl && (
          <a href={post.linkUrl} target="_blank" rel="noreferrer">
            {post.linkUrl}
          </a>
        )}
        {post.errorMessage && <div className="error-banner small">{post.errorMessage}</div>}
        <div className="post-meta">
          {post.scheduledAt && <span>Scheduled: {new Date(post.scheduledAt).toLocaleString()}</span>}
          {post.publishedAt && <span>Published: {new Date(post.publishedAt).toLocaleString()}</span>}
        </div>
      </div>
      <div className="post-row-actions">
        {post.status !== 'PUBLISHED' && <button onClick={() => onPublish(post.id)}>Publish now</button>}
        {post.status !== 'PUBLISHED' && (
          <button className="danger" onClick={() => onDelete(post.id)}>
            Delete
          </button>
        )}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const data = await api.listPosts();
    setPosts(data);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const handlePublish = async (id) => {
    try {
      await api.publishPost(id);
    } catch (err) {
      alert(err.message);
    } finally {
      load();
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this post?')) return;
    await api.deletePost(id);
    load();
  };

  return (
    <div className="dashboard">
      <ComposeForm onCreated={load} />
      <div className="card">
        <h2>Your content</h2>
        {loading ? (
          <p>Loading…</p>
        ) : posts.length === 0 ? (
          <p className="muted">No posts yet. Compose your first one above.</p>
        ) : (
          <div className="post-list">
            {posts.map((post) => (
              <PostRow key={post.id} post={post} onPublish={handlePublish} onDelete={handleDelete} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
