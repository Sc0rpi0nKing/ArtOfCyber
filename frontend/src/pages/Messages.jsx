import React, { useEffect, useState } from 'react';
import { api } from '../api/client.js';

function NewConversationForm({ onSent }) {
  const [recipientUrn, setRecipientUrn] = useState('');
  const [participantName, setParticipantName] = useState('');
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const submit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await api.startConversation({ recipientUrn: recipientUrn.trim(), participantName: participantName.trim(), body });
      setRecipientUrn('');
      setParticipantName('');
      setBody('');
      onSent();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="card">
      <h2>New message</h2>
      {error && <div className="error-banner">{error}</div>}
      <div className="form-row">
        <label>
          Recipient LinkedIn URN
          <input
            value={recipientUrn}
            onChange={(e) => setRecipientUrn(e.target.value)}
            placeholder="urn:li:person:xxxxxxxx"
          />
        </label>
        <label>
          Display name (optional)
          <input value={participantName} onChange={(e) => setParticipantName(e.target.value)} />
        </label>
      </div>
      <textarea rows={3} placeholder="Message body" value={body} onChange={(e) => setBody(e.target.value)} />
      <div className="actions">
        <button className="primary" disabled={submitting || !recipientUrn.trim() || !body.trim()} onClick={submit}>
          Send
        </button>
      </div>
    </div>
  );
}

function Thread({ conversation, onSent }) {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const data = await api.listMessages(conversation.id);
      setMessages(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [conversation.id]);

  const sendReply = async () => {
    setSending(true);
    setError(null);
    try {
      await api.replyToConversation(conversation.id, reply.trim());
      setReply('');
      await load();
      onSent();
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="thread">
      <h3>{conversation.participantName}</h3>
      {loading ? (
        <p>Loading…</p>
      ) : (
        <div className="message-list">
          {messages.length === 0 && <p className="muted">No messages synced yet.</p>}
          {messages.map((m) => (
            <div key={m.id} className={`message-bubble ${m.direction === 'OUTBOUND' ? 'outbound' : 'inbound'}`}>
              <p>{m.body}</p>
              <span className="message-time">{new Date(m.sentAt).toLocaleString()}</span>
              {m.status === 'FAILED' && <span className="error-banner small">{m.errorMessage}</span>}
            </div>
          ))}
        </div>
      )}
      {error && <div className="error-banner">{error}</div>}
      <div className="reply-box">
        <textarea rows={2} placeholder="Reply…" value={reply} onChange={(e) => setReply(e.target.value)} />
        <button className="primary" disabled={sending || !reply.trim()} onClick={sendReply}>
          Reply
        </button>
      </div>
    </div>
  );
}

export default function Messages() {
  const [conversations, setConversations] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const data = await api.listConversations();
    setConversations(data);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const selected = conversations.find((c) => c.id === selectedId);

  return (
    <div className="messages-page">
      <div className="conversation-list card">
        <h2>Conversations</h2>
        <p className="muted small">
          Reading and sending LinkedIn messages requires your app to have Marketing Developer Platform / Talent
          Solutions partner access. Without it, LinkedIn returns 403 and only messages sent from this app are shown.
        </p>
        {loading ? (
          <p>Loading…</p>
        ) : conversations.length === 0 ? (
          <p className="muted">No conversations yet.</p>
        ) : (
          conversations.map((c) => (
            <button
              key={c.id}
              className={`conversation-item ${c.id === selectedId ? 'active' : ''}`}
              onClick={() => setSelectedId(c.id)}
            >
              <strong>{c.participantName}</strong>
              {c.lastMessageAt && <span>{new Date(c.lastMessageAt).toLocaleDateString()}</span>}
            </button>
          ))
        )}
      </div>

      <div className="conversation-detail">
        {selected ? <Thread conversation={selected} onSent={load} /> : <div className="card muted">Select a conversation, or start a new one below.</div>}
        <NewConversationForm onSent={load} />
      </div>
    </div>
  );
}
