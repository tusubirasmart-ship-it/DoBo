import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, Bot, Check, ChevronRight, Cloud, CloudOff, FolderPlus, Menu, MessageSquare, Plus, Send, Settings2, ShieldCheck, Trash2, Wifi, WifiOff } from 'lucide-react';
import { addQueuedPrompt, deleteProject, getProjects, getQueuedPrompts, removeQueuedPrompt, saveProject, type ChatMessage, type Project } from './lib/db';

const makeId = () => crypto.randomUUID();
const welcome: ChatMessage = { id: 'welcome', role: 'assistant', content: 'Welcome to Global AI OS. Your workspace is ready. Create a project, ask a question, or continue working with locally saved conversations.\n\n**When one AI stops, your work continues.**', createdAt: Date.now() };

export default function App() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeId, setActiveId] = useState('');
  const [draft, setDraft] = useState('');
  const [online, setOnline] = useState(navigator.onLine);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('Your projects are saved on this device.');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const active = useMemo(() => projects.find(p => p.id === activeId), [projects, activeId]);
  const queuedCount = useMemo(() => projects.flatMap(p => p.messages).filter(m => m.status === 'queued').length, [projects]);

  const refresh = useCallback(async () => {
    const all = await getProjects();
    all.sort((a,b) => b.updatedAt - a.updatedAt);
    setProjects(all);
    if (!activeId && all[0]) setActiveId(all[0].id);
  }, [activeId]);

  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => {
    const onOnline = () => { setOnline(true); setNotice('Internet connection restored. Queued prompts are ready to send.'); };
    const onOffline = () => { setOnline(false); setNotice('You are offline. Your local work remains available.'); };
    window.addEventListener('online', onOnline); window.addEventListener('offline', onOffline);
    return () => { window.removeEventListener('online', onOnline); window.removeEventListener('offline', onOffline); };
  }, []);

  const createProject = async () => {
    const project: Project = { id: makeId(), name: `New project ${projects.length + 1}`, updatedAt: Date.now(), messages: [welcome] };
    await saveProject(project); setProjects(p => [project, ...p]); setActiveId(project.id); setSidebarOpen(false);
  };

  const updateActive = async (next: Project) => {
    await saveProject(next); setProjects(old => old.map(p => p.id === next.id ? next : p).sort((a,b) => b.updatedAt - a.updatedAt));
  };

  const sendPrompt = async (text = draft, project = active) => {
    const prompt = text.trim(); if (!prompt || !project || busy) return;
    setDraft('');
    const userMessage: ChatMessage = { id: makeId(), role: 'user', content: prompt, createdAt: Date.now(), status: online ? 'sent' : 'queued' };
    let next: Project = { ...project, updatedAt: Date.now(), messages: [...project.messages, userMessage] };
    await updateActive(next);
    if (!online) {
      await addQueuedPrompt({ id: userMessage.id, projectId: project.id, content: prompt, createdAt: Date.now() });
      setNotice('Prompt saved to the offline queue. It has not been sent to an AI provider.'); return;
    }
    setBusy(true);
    try {
      const response = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: next.messages.filter(m => m.id !== 'welcome').map(m => ({ role: m.role, content: m.content })) }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'The AI request failed.');
      const reply: ChatMessage = { id: makeId(), role: 'assistant', content: data.answer, createdAt: Date.now(), status: 'sent' };
      next = { ...next, updatedAt: Date.now(), messages: [...next.messages, reply] };
      await updateActive(next);
      setNotice(`Reply received from ${data.provider}${data.fallbackUsed ? ' after fallback' : ''}.`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Request failed.';
      const failed: ChatMessage = { id: makeId(), role: 'assistant', content: `**AI request not completed**\n\n${message}\n\nYour prompt is saved in this project. You can retry when ready.`, createdAt: Date.now(), status: 'error' };
      next = { ...next, messages: [...next.messages, failed] }; await updateActive(next); setNotice(message);
    } finally { setBusy(false); }
  };

  const retryQueued = async () => {
    if (!online || busy) return;
    setBusy(true);
    try {
      const queue = await getQueuedPrompts();
      for (const item of queue) {
        const project = (await getProjects()).find(p => p.id === item.projectId);
        if (!project) { await removeQueuedPrompt(item.id); continue; }
        setActiveId(project.id);
        const response = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: project.messages.filter(m => m.id !== 'welcome').map(m => ({ role: m.role, content: m.content })) }) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'A queued request could not be sent.');
        const messages = project.messages.map(m => m.id === item.id ? { ...m, status: 'sent' as const } : m);
        messages.push({ id: makeId(), role: 'assistant', content: data.answer, createdAt: Date.now(), status: 'sent' });
        await saveProject({ ...project, messages, updatedAt: Date.now() });
        await removeQueuedPrompt(item.id);
      }
      await refresh(); setNotice('Finished processing the offline queue.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not send queued prompts. They remain saved.');
    } finally { setBusy(false); }
  };

  const remove = async (id: string) => {
    if (!confirm('Delete this project from this device?')) return;
    await deleteProject(id); const rest = projects.filter(p => p.id !== id); setProjects(rest); setActiveId(rest[0]?.id || '');
  };

  return <div className="app-shell">
    <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
      <div className="brand"><div className="brand-mark">G</div><div><strong>Global AI OS</strong><small>PERSONAL WORKSPACE</small></div></div>
      <button className="new-project" onClick={createProject}><Plus size={17}/> New project</button>
      <div className="nav-label">WORKSPACE</div>
      <div className="project-list">{projects.map(p => <div key={p.id} className={`project-row ${activeId === p.id ? 'selected' : ''}`}><button onClick={() => {setActiveId(p.id);setSidebarOpen(false)}}><MessageSquare size={16}/><span>{p.name}</span></button><button className="delete-btn" aria-label="Delete project" onClick={() => remove(p.id)}><Trash2 size={14}/></button></div>)}</div>
      <div className="sidebar-bottom"><div className="offline-card"><div className="status-line">{online ? <Wifi size={15}/> : <WifiOff size={15}/>}<b>{online ? 'Online' : 'Offline mode'}</b></div><p>{online ? 'Cloud AI is available when configured.' : 'Local projects remain available.'}</p></div><button className="settings-link" onClick={() => setShowSettings(true)}><Settings2 size={17}/> Settings & setup</button></div>
    </aside>
    <main className="main-area">
      <header className="topbar"><button className="mobile-menu icon-button" onClick={() => setSidebarOpen(!sidebarOpen)}><Menu size={20}/></button><div className="breadcrumb">Workspace <ChevronRight size={14}/> <b>{active?.name || 'Overview'}</b></div><div className="top-actions"><span className={`connection ${online ? 'good' : 'warning'}`}>{online ? <Cloud size={15}/> : <CloudOff size={15}/>} {online ? 'Connected' : 'Offline'}</span><button className="avatar" title="Global AI OS">AI</button></div></header>
      {!active ? <section className="empty-state"><div className="hero-icon"><Bot size={32}/></div><p className="eyebrow">YOUR AI WORKSPACE</p><h1>One workspace.<br/><span>Many AI possibilities.</span></h1><p className="hero-copy">Keep your projects, conversations and ideas together. Your local workspace stays available even when your connection drops.</p><button className="primary-btn" onClick={createProject}><FolderPlus size={17}/> Create your first project</button><div className="feature-grid"><div><ShieldCheck/><b>Your work stays yours</b><small>Projects are stored locally on this device.</small></div><div><Activity/><b>AI fallback foundation</b><small>Configured providers are tried in order.</small></div><div><CloudOff/><b>Offline-ready</b><small>Open the app and review saved work offline.</small></div></div></section> : <>
        <section className="workspace-heading"><div><div className="eyebrow">PROJECT WORKSPACE</div><h1>{active.name}</h1><p>Your work is saved automatically on this device.</p></div><div className="heading-status"><span className="save-dot"/> Local save enabled</div></section>
        <div className="notice"><span>{online ? <Cloud size={16}/> : <CloudOff size={16}/>}</span><span>{notice}</span>{queuedCount > 0 && online && <button onClick={retryQueued}>Send {queuedCount} queued</button>}</div>
        <section className="chat-panel"><div className="messages">{active.messages.map(m => <article key={m.id} className={`message ${m.role}`}><div className="message-avatar">{m.role === 'assistant' ? <Bot size={17}/> : 'You'}</div><div className="message-body"><div className="message-meta">{m.role === 'assistant' ? 'GLOBAL AI OS' : 'YOU'} <span>{new Date(m.createdAt).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</span>{m.status === 'queued' && <em>Queued offline</em>}</div><div className="message-content">{m.content.split('\n').map((line,i) => <p key={i}>{line.startsWith('**') && line.endsWith('**') ? <b>{line.slice(2,-2)}</b> : line || '\u00a0'}</p>)}</div></div></article>)}{busy && <div className="thinking"><span/><span/><span/> Connecting to an available model…</div>}</div>
          <form className="composer" onSubmit={e => {e.preventDefault();sendPrompt()}}><textarea value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={e => {if(e.key === 'Enter' && !e.shiftKey){e.preventDefault();sendPrompt()}}} placeholder={online ? 'Ask Global AI OS anything…' : 'Write a prompt to queue until you reconnect…'} rows={2}/><div className="composer-footer"><span>{online ? 'Enter to send · Shift + Enter for a new line' : 'Offline · prompt will be saved on this device'}</span><button type="submit" disabled={!draft.trim() || busy}><Send size={16}/> Send</button></div></form>
        </section>
      </>}
      <footer className="footer"><span>GLOBAL AI OS</span><span>When one AI stops, your work continues.</span><span>{queuedCount} queued</span></footer>
    </main>
    {showSettings && <div className="modal-backdrop" onClick={() => setShowSettings(false)}><section className="modal" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={() => setShowSettings(false)}>×</button><div className="eyebrow">SETUP GUIDE</div><h2>Connect your AI providers</h2><p>This starter keeps provider keys on Vercel's server. Never paste secret keys into this app's chat or commit them to GitHub.</p><ol><li>Open your Vercel project.</li><li>Go to <b>Settings → Environment Variables</b>.</li><li>Add <code>OPENAI_API_KEY</code> and optionally <code>OPENROUTER_API_KEY</code>.</li><li>Set model names if needed, then redeploy.</li></ol><div className="modal-note"><ShieldCheck size={18}/> The server tries OpenAI first, then OpenRouter if configured and the first provider fails.</div><p className="muted">No provider keys are required to install or use the offline workspace. Cloud AI needs internet and at least one valid key.</p><button className="primary-btn" onClick={() => setShowSettings(false)}><Check size={16}/> Got it</button></section></div>}
  </div>;
}

