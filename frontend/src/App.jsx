import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Bell, BookOpen, Check, ChevronRight, Compass, Heart, Image as ImageIcon,
  LogIn, LogOut, MessageCircle, Megaphone, Plus, School, Send, Share2,
  ShieldCheck, Sparkles, Trash2, UploadCloud, UserRound, Video, X, Menu
} from 'lucide-react'

const API = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')
const apiOrigin = API.replace(/\/api$/, '')
const asset = value => value?.startsWith('http') ? value : `${apiOrigin}${value || ''}`

export default function App() {
  const [user, setUser] = useState(() => { try { return JSON.parse(localStorage.getItem('user') || 'null') } catch { return null } })
  const [token, setToken] = useState(() => localStorage.getItem('token') || '')
  const [posts, setPosts] = useState([])
  const [page, setPage] = useState('feed')
  const [authMode, setAuthMode] = useState('login')
  const [showAuth, setShowAuth] = useState(false)
  const [auth, setAuth] = useState({ name: '', email: '', password: '' })
  const [type, setType] = useState('text')
  const [body, setBody] = useState('')
  const [media, setMedia] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [mobileMenu, setMobileMenu] = useState(false)

  const isAdmin = user?.role === 'admin'
  const announcements = useMemo(() => posts.filter(post => post.type === 'announcement'), [posts])

  const request = useCallback(async (path, options = {}, authToken = token) => {
    const headers = { Accept: 'application/json', ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}), ...(options.headers || {}) }
    const response = await fetch(`${API}${path}`, { ...options, headers })
    const contentType = response.headers.get('content-type') || ''
    let data = {}
    if (contentType.includes('application/json')) data = await response.json()
    else {
      const text = await response.text()
      if (response.redirected) throw new Error('The server redirected this API request. Check Laravel API and authentication configuration.')
      if (text) data.message = text.slice(0, 180)
    }
    if (!response.ok) {
      const validation = data.errors ? Object.values(data.errors).flat().join(' ') : ''
      throw new Error(validation || data.message || `Request failed (${response.status})`)
    }
    return data
  }, [token])

  const loadPosts = useCallback(async (authToken = token) => {
    try {
      const data = await request('/posts', {}, authToken)
      setPosts(data.data || [])
      setError('')
    } catch (err) { setError(err.message) }
  }, [request, token])

  useEffect(() => { loadPosts() }, [loadPosts])

  useEffect(() => {
    const onPop = () => setPage(window.location.hash.replace('#', '') || 'feed')
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  function navigate(next) {
    setPage(next)
    setMobileMenu(false)
    window.history.pushState({}, '', `#${next}`)
    window.scrollTo({ top: 0, behavior: 'smooth' })
    setError('')
  }

  async function authenticate(event) {
    event.preventDefault()
    setBusy(true); setError('')
    try {
      const data = await request(`/${authMode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(auth)
      }, '')
      setUser(data.user); setToken(data.token)
      localStorage.setItem('user', JSON.stringify(data.user))
      localStorage.setItem('token', data.token)
      setAuth({ name: '', email: '', password: '' })
      setShowAuth(false)
      setNotice(authMode === 'register' ? 'Your account is ready. Welcome to MISSING SCHOOL GROUP!' : 'You are now signed in.')
      await loadPosts(data.token)
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }

  async function logout() {
    try { if (token) await request('/logout', { method: 'POST' }) } catch { /* local sign-out still proceeds */ }
    setUser(null); setToken('')
    localStorage.removeItem('user'); localStorage.removeItem('token')
    setNotice('You have signed out.'); navigate('feed')
    await loadPosts('')
  }

  async function publish(event) {
    event.preventDefault()
    if (!user) { setShowAuth(true); setAuthMode('login'); return }
    if (['photo', 'video'].includes(type) && !media) { setError(`Choose a ${type} before publishing.`); return }
    if (!body.trim() && !media) { setError('Add a message or select a file before publishing.'); return }
    setBusy(true); setError('')
    try {
      const form = new FormData()
      form.append('type', type); form.append('body', body)
      if (media) form.append('media', media)
      await request('/posts', { method: 'POST', body: form })
      setBody(''); setMedia(null); setType('text')
      event.target.reset()
      await loadPosts()
      setNotice('Your post has been published.')
      navigate('feed')
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }

  async function like(post) {
    if (!user) { setAuthMode('login'); setShowAuth(true); setError('Sign in to like and support posts.'); return }
    // Optimistic update makes the heart respond immediately.
    setPosts(current => current.map(item => item.id === post.id ? {
      ...item, liked_by_me: !item.liked_by_me,
      likes_count: Math.max(0, (item.likes_count || 0) + (item.liked_by_me ? -1 : 1))
    } : item))
    try {
      const result = await request(`/posts/${post.id}/like`, { method: 'POST' })
      setPosts(current => current.map(item => item.id === post.id ? { ...item, liked_by_me: result.liked, likes_count: result.likes_count } : item))
    } catch (err) { await loadPosts(); setError(err.message) }
  }

  async function comment(event, post) {
    event.preventDefault()
    if (!user) { setShowAuth(true); return }
    const field = event.currentTarget.elements.comment
    try {
      const result = await request(`/posts/${post.id}/comments`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ body: field.value })
      })
      field.value = ''
      await loadPosts()
      setNotice(result.message || 'Comment added.')
    } catch (err) { setError(err.message) }
  }

  async function remove(post) {
    if (!window.confirm('Delete this post permanently?')) return
    try { await request(`/posts/${post.id}`, { method: 'DELETE' }); setPosts(items => items.filter(item => item.id !== post.id)); setNotice('Post deleted.') }
    catch (err) { setError(err.message) }
  }

  async function share(post) {
    const url = `${window.location.origin}/#post-${post.id}`
    try {
      if (navigator.share) await navigator.share({ title: 'MISSING SCHOOL GROUP community', text: post.body || 'See this community post', url })
      else { await navigator.clipboard.writeText(url); setNotice('Post link copied to clipboard.') }
    } catch (err) { if (err.name !== 'AbortError') setError('Unable to share this post from this browser.') }
  }

  const shownPosts = page === 'announcements' ? announcements : posts
  const pageTitle = page === 'upload' ? 'Create something meaningful' : page === 'announcements' ? 'Community announcements' : page === 'profile' ? 'Your community space' : 'A community that feels like home'

  return <div className="app-shell">
    <div className="ambient ambient-one"/><div className="ambient ambient-two"/>
    <header className="topbar glass">
      <button className="brand" onClick={() => navigate('feed')} aria-label="MISSING SCHOOL GROUP home">
        <span className="brand-mark"><School size={22}/></span><span className="brand-copy"><strong>MISSING SCHOOL GROUP</strong><small>CONNECT · SHARE · BELONG</small></span>
      </button>
      <button className="mobile-menu" onClick={() => setMobileMenu(v => !v)} aria-label="Toggle navigation"><Menu/></button>
      <nav className={mobileMenu ? 'main-nav open' : 'main-nav'}>
        <button className={page === 'feed' ? 'nav-link active' : 'nav-link'} onClick={() => navigate('feed')}><Compass size={17}/> Community</button>
        <button className={page === 'announcements' ? 'nav-link active' : 'nav-link'} onClick={() => navigate('announcements')}><Bell size={17}/> Announcements</button>
        {user && <button className={page === 'upload' ? 'nav-link active' : 'nav-link'} onClick={() => navigate('upload')}><Plus size={17}/> Create post</button>}
      </nav>
      <div className="top-actions">
        {user ? <><span className="user-chip"><span className="user-avatar"><UserRound size={15}/></span><span>{user.name.split(' ')[0]}</span>{isAdmin && <ShieldCheck size={14} className="admin-icon"/>}</span><button className="logout-button" onClick={logout}><LogOut size={16}/><span>Sign out</span></button></> : <button className="signin-button" onClick={() => { setAuthMode('login'); setShowAuth(true) }}><LogIn size={16}/> Sign in</button>}
      </div>
    </header>

    <main className="main-content">
      <section className="hero glass">
        <div className="hero-copy"><span className="eyebrow"><Sparkles size={14}/> MISSING SCHOOL GROUP</span><h1>Good things happen<br/><span>when we connect.</span></h1><p>A bright place to share your stories, celebrate moments and stay in the loop with everyone.</p><div className="hero-buttons"><button className="button-primary" onClick={() => user ? navigate('upload') : setShowAuth(true)}><Plus size={17}/> Share something</button><button className="button-soft" onClick={() => navigate('announcements')}>Explore updates <ChevronRight size={16}/></button></div></div>
        <div className="hero-art"><div className="art-orbit orbit-a"/><div className="art-orbit orbit-b"/><div className="art-card"><School size={48}/><span>One community.<br/>Many stories.</span></div><span className="float-bubble bubble-heart"><Heart size={19} fill="currentColor"/></span><span className="float-bubble bubble-chat"><MessageCircle size={19}/></span><span className="float-star"><Sparkles size={22}/></span></div>
        <div className="hero-glow"/>
      </section>

      {(error || notice) && <div className={error ? 'feedback error' : 'feedback success'} role="status"><span>{error || notice}</span><button onClick={() => { setError(''); setNotice('') }} aria-label="Dismiss"><X size={16}/></button></div>}

      <div className="content-layout">
        <aside className="sidebar">
          <div className="side-card glass"><span className="side-label">YOUR SPACE</span>
            <button className={page === 'feed' ? 'side-link selected' : 'side-link'} onClick={() => navigate('feed')}><Compass size={18}/> Community feed <span>{posts.length}</span></button>
            <button className={page === 'announcements' ? 'side-link selected' : 'side-link'} onClick={() => navigate('announcements')}><Megaphone size={18}/> Announcements <span>{announcements.length}</span></button>
            {user && <button className={page === 'upload' ? 'side-link selected' : 'side-link'} onClick={() => navigate('upload')}><UploadCloud size={18}/> Create a post</button>}
          </div>
          <div className="side-note glass"><div className="note-icon"><BookOpen size={19}/></div><strong>Every voice matters.</strong><p>Share with kindness, encourage one another and help this community grow.</p></div>
        </aside>

        <section className="page-column">
          <div className="section-heading"><div><span className="eyebrow">{page === 'upload' ? 'YOUR CREATIVE CORNER' : page === 'announcements' ? 'STAY INFORMED' : 'THE LATEST FROM EVERYONE'}</span><h2>{pageTitle}</h2></div>{page !== 'upload' && <span className="post-count">{shownPosts.length} {shownPosts.length === 1 ? 'post' : 'posts'}</span>}</div>

          {page === 'upload' ? <section className="composer-card glass">
            {!user ? <div className="empty-state"><UploadCloud size={38}/><h3>Sign in to share</h3><p>You need an account to publish to the community.</p><button className="button-primary" onClick={() => setShowAuth(true)}>Sign in or register</button></div> : <>
              <div className="composer-intro"><div className="composer-avatar">{user.name.slice(0,1).toUpperCase()}</div><div><strong>Posting as {user.name}</strong><small>{isAdmin ? 'Administrator account' : 'Community member'}</small></div>{isAdmin && <span className="admin-pill"><ShieldCheck size={13}/> ADMIN</span>}</div>
              <form onSubmit={publish} className="composer-form">
                <label className="field-label">WHAT WOULD YOU LIKE TO SHARE?</label>
                <div className="post-type-grid">{[['text','Text update',MessageCircle],['photo','Photo',ImageIcon],['video','Video',Video],['announcement','Announcement',Megaphone]].map(([value,label,Icon]) => <button type="button" key={value} className={type === value ? 'type-tile active' : 'type-tile'} onClick={() => { setType(value); setMedia(null) }}><Icon size={20}/><span>{label}</span>{type === value && <Check size={15} className="type-check"/>}</button>)}</div>
                <label className="field-label" htmlFor="post-body">YOUR MESSAGE</label>
                <textarea id="post-body" value={body} onChange={e => setBody(e.target.value)} rows={6} maxLength={5000} placeholder={type === 'announcement' ? 'Share an important update with the community…' : 'What is happening in your world today?'} />
                {['photo','video'].includes(type) && <label className="upload-drop"><input type="file" accept={type === 'photo' ? 'image/*' : 'video/*'} onChange={e => setMedia(e.target.files?.[0] || null)}/><UploadCloud size={27}/><strong>{media ? media.name : `Choose a ${type} to upload`}</strong><span>{media ? `${(media.size / 1024 / 1024).toFixed(1)} MB · Ready to publish` : 'Click to browse your device · Maximum 50 MB'}</span></label>}
                <div className="composer-footer"><span><ShieldCheck size={15}/> Be respectful. Build community.</span><button className="button-primary" disabled={busy}>{busy ? 'Publishing…' : 'Publish post'} <Send size={16}/></button></div>
              </form>
            </>}
          </section> : <div className="feed-list">{shownPosts.length === 0 ? <div className="empty-state glass"><div className="empty-illustration"><School size={35}/></div><h3>{page === 'announcements' ? 'No announcements yet' : 'The first story starts here'}</h3><p>{page === 'announcements' ? 'Important community updates will appear here.' : 'There are no posts yet. Be the first to share something.'}</p>{user && <button className="button-primary" onClick={() => navigate('upload')}><Plus size={16}/> Create a post</button>}</div> : shownPosts.map(post => <article className="post-card glass" id={`post-${post.id}`} key={post.id}>
            <div className="post-top"><div className="post-avatar">{post.user?.name?.slice(0,1)?.toUpperCase() || 'M'}</div><div className="post-meta"><strong>{post.user?.name || 'Community member'}</strong><span>{new Date(post.created_at).toLocaleString()} · {post.type === 'photo' ? 'Photo' : post.type === 'video' ? 'Video' : post.type === 'announcement' ? 'Announcement' : 'Community post'}</span></div>{post.type === 'announcement' && <span className="announcement-tag"><Megaphone size={13}/> UPDATE</span>}{(isAdmin || user?.id === post.user_id) && <button className="delete-button" title="Delete post" onClick={() => remove(post)}><Trash2 size={17}/></button>}</div>
            {post.body && <p className="post-text">{post.body}</p>}
            {post.media_url && (post.type === 'video' ? <video className="post-media" src={asset(post.media_url)} controls preload="metadata"/> : <img className="post-media" src={asset(post.media_url)} alt="Community upload" loading="lazy"/>)}
            <div className="post-toolbar"><button className={post.liked_by_me ? 'action-button liked' : 'action-button'} onClick={() => like(post)}><Heart size={18} fill={post.liked_by_me ? 'currentColor' : 'none'}/><span>{post.likes_count || 0} Likes</span></button><span className="action-static"><MessageCircle size={18}/><span>{post.comments_count || 0} Comments</span></span><button className="action-button" onClick={() => share(post)}><Share2 size={18}/><span>Share</span></button></div>
            {user && <form className="comment-box" onSubmit={event => comment(event, post)}><input name="comment" placeholder="Add a thoughtful comment…" maxLength={1000} required/><button aria-label="Send comment"><Send size={16}/></button></form>}
            {(post.comments || []).slice(-3).map(item => <div className="comment-item" key={item.id}><span className="comment-avatar">{item.user?.name?.slice(0,1)?.toUpperCase() || 'M'}</span><p><strong>{item.user?.name || 'Member'}</strong>{item.body}</p></div>)}
          </article>)}</div>}
        </section>
      </div>
    </main>

    <footer className="footer"><div className="footer-brand"><School size={18}/> MISSING SCHOOL GROUP</div><span>Made for community, connection and belonging.</span><span>© {new Date().getFullYear()} MISSING SCHOOL GROUP</span></footer>

    {showAuth && <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setShowAuth(false) }}><section className="auth-modal glass"><button className="modal-close" onClick={() => setShowAuth(false)} aria-label="Close"><X size={18}/></button><div className="auth-emblem"><School size={25}/></div><span className="eyebrow">WELCOME TO MISSING SCHOOL GROUP</span><h2>{authMode === 'login' ? 'Good to see you again.' : 'Come join the community.'}</h2><p>{authMode === 'login' ? 'Sign in and catch up with everyone.' : 'Create your free account and share your story.'}</p><form onSubmit={authenticate} className="auth-form">{authMode === 'register' && <label><span>Full name</span><input autoComplete="name" placeholder="Your name" value={auth.name} onChange={e => setAuth({ ...auth, name: e.target.value })} required maxLength={100}/></label>}<label><span>Email address</span><input type="email" autoComplete="email" placeholder="you@example.com" value={auth.email} onChange={e => setAuth({ ...auth, email: e.target.value })} required/></label><label><span>Password</span><input type="password" autoComplete={authMode === 'login' ? 'current-password' : 'new-password'} placeholder="At least 8 characters" minLength={8} value={auth.password} onChange={e => setAuth({ ...auth, password: e.target.value })} required/></label><button className="button-primary auth-submit" disabled={busy}>{busy ? 'Please wait…' : authMode === 'login' ? 'Sign in' : 'Create account'} <ChevronRight size={17}/></button></form><div className="auth-switch">{authMode === 'login' ? 'New to the community?' : 'Already have an account?'} <button onClick={() => { setAuthMode(authMode === 'login' ? 'register' : 'login'); setError('') }}>{authMode === 'login' ? 'Create an account' : 'Sign in'}</button></div></section></div>}
  </div>
}

