import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight, BarChart3, Check, ChevronDown, CircleHelp, CircleUserRound,
  Clock3, Crown, Gamepad2, History, LogIn, LogOut, Menu, Moon, RotateCcw,
  Settings2, ShieldCheck, Sparkles, Sun, Trophy, UserPlus, Volume2, VolumeX, X
} from 'lucide-react';
import { supabase, isSupabaseConfigured } from './lib/supabase';
import { chooseEasyMove, evaluate } from './lib/game';

const EMPTY = Array(9).fill(null);
const dateLabel = value => new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value));

function Logo() {
  return <div className="brand-mark" aria-hidden="true"><span className="brand-x">×</span><span className="brand-o" /></div>;
}

function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem('tictac-theme') || 'light');
  const [sound, setSound] = useState(() => localStorage.getItem('tictac-sound') !== 'off');
  const [mode, setMode] = useState('local');
  const [board, setBoard] = useState(EMPTY);
  const [turn, setTurn] = useState('X');
  const [result, setResult] = useState(null);
  const [scores, setScores] = useState({ X: 0, O: 0, draws: 0 });
  const [view, setView] = useState('game');
  const [user, setUser] = useState(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authMessage, setAuthMessage] = useState('');
  const [history, setHistory] = useState([]);
  const [historyBusy, setHistoryBusy] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [toast, setToast] = useState('');
  const audioRef = useRef(null);
  const finishedRef = useRef(false);

  useEffect(() => {
    localStorage.setItem('tictac-theme', theme);
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  useEffect(() => { localStorage.setItem('tictac-sound', sound ? 'on' : 'off'); }, [sound]);

  const ping = useCallback((frequency = 440, duration = 0.08) => {
    if (!sound) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      const ctx = audioRef.current || (audioRef.current = new AudioContext());
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.055, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      oscillator.connect(gain); gain.connect(ctx.destination);
      oscillator.start(); oscillator.stop(ctx.currentTime + duration);
    } catch { /* Audio is optional; gameplay never depends on it. */ }
  }, [sound]);

  const loadHistory = useCallback(async currentUser => {
    if (!supabase || !currentUser) { setHistory([]); return; }
    setHistoryBusy(true);
    const { data, error } = await supabase.from('matches').select('*').eq('user_id', currentUser.id).order('created_at', { ascending: false }).limit(50);
    if (!error) setHistory(data || []);
    else setToast('Could not load match history.');
    setHistoryBusy(false);
  }, []);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
      if (data.session?.user) loadHistory(data.session.user);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (session?.user) loadHistory(session.user);
      else setHistory([]);
    });
    return () => listener.subscription.unsubscribe();
  }, [loadHistory]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  const finishRound = useCallback(async (nextBoard, outcome) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setResult(outcome);
    if (outcome.winner) {
      setScores(prev => ({ ...prev, [outcome.winner]: prev[outcome.winner] + 1 }));
      ping(660, 0.18);
    } else {
      setScores(prev => ({ ...prev, draws: prev.draws + 1 }));
      ping(300, 0.15);
    }
    if (!supabase || !user) return;
    const humanWon = mode === 'computer' ? outcome.winner === 'X' : outcome.winner === 'X';
    const record = {
      user_id: user.id,
      mode,
      result: outcome.draw ? 'draw' : (humanWon ? 'win' : 'loss'),
      player_symbol: 'X',
      opponent: mode === 'computer' ? 'Computer (Easy)' : 'Player O',
      moves: nextBoard.map((symbol, index) => symbol ? { square: index, symbol } : null).filter(Boolean)
    };
    const { error } = await supabase.from('matches').insert(record);
    if (error) setToast('Round finished, but saving your match failed.');
    else loadHistory(user);
  }, [loadHistory, mode, ping, user]);

  const applyMove = useCallback((index, symbol = turn) => {
    if (board[index] || result || (mode === 'computer' && symbol === 'O')) return;
    const next = [...board]; next[index] = symbol;
    setBoard(next); ping(symbol === 'X' ? 520 : 390);
    const outcome = evaluate(next);
    if (outcome.winner || outcome.draw) finishRound(next, outcome);
    else setTurn(symbol === 'X' ? 'O' : 'X');
  }, [board, finishRound, mode, ping, result, turn]);

  useEffect(() => {
    if (mode !== 'computer' || turn !== 'O' || result) return;
    const timer = setTimeout(() => {
      const move = chooseEasyMove(board);
      if (move !== null) {
        const next = [...board]; next[move] = 'O';
        setBoard(next); ping(390);
        const outcome = evaluate(next);
        if (outcome.winner || outcome.draw) finishRound(next, outcome);
        else setTurn('X');
      }
    }, 520);
    return () => clearTimeout(timer);
  }, [board, finishRound, mode, ping, result, turn]);

  const resetRound = () => { setBoard([...EMPTY]); setTurn('X'); setResult(null); finishedRef.current = false; };
  const newMatch = () => { resetRound(); setScores({ X: 0, O: 0, draws: 0 }); setToast('A fresh match is ready.'); };
  const changeMode = next => { setMode(next); resetRound(); setScores({ X: 0, O: 0, draws: 0 }); };
  const stats = useMemo(() => history.reduce((acc, item) => {
    acc[item.result] = (acc[item.result] || 0) + 1; acc.total += 1; return acc;
  }, { win: 0, loss: 0, draw: 0, total: 0 }), [history]);

  async function submitAuth(event) {
    event.preventDefault(); setAuthBusy(true); setAuthMessage('');
    if (!supabase) { setAuthMessage('Add your Supabase URL and anon key to .env to enable accounts.'); setAuthBusy(false); return; }
    const action = authMode === 'signup'
      ? supabase.auth.signUp({ email, password })
      : supabase.auth.signInWithPassword({ email, password });
    const { data, error } = await action;
    if (error) setAuthMessage(error.message);
    else if (authMode === 'signup' && !data.session) setAuthMessage('Account created. Check your email to confirm, then sign in.');
    else { setAuthOpen(false); setEmail(''); setPassword(''); setAuthMessage(''); }
    setAuthBusy(false);
  }
  async function signOut() {
    if (supabase) await supabase.auth.signOut();
    setUser(null); setView('game'); setToast('You have signed out.');
  }

  const activeLabel = result
    ? result.draw ? 'It’s a draw!' : `${result.winner === 'X' ? 'Player X' : mode === 'computer' ? 'Computer' : 'Player O'} wins!`
    : mode === 'computer' && turn === 'O' ? 'Computer is thinking…' : `${turn === 'X' ? 'Player X' : 'Player O'}’s turn`;
  const showDashboard = view === 'dashboard';

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" onClick={e => { e.preventDefault(); setView('game'); }}>
          <Logo /><span>TicTac<span className="brand-accent"> Pro</span><small>PLAY SMARTER. HAVE FUN.</small></span>
        </a>
        <nav className={`nav-links ${mobileMenu ? 'open' : ''}`}>
          <button className={`nav-link ${view === 'game' ? 'active' : ''}`} onClick={() => { setView('game'); setMobileMenu(false); }}>Play</button>
          <button className={`nav-link ${view === 'dashboard' ? 'active' : ''}`} onClick={() => { setView('dashboard'); setMobileMenu(false); }}>My stats</button>
          <a className="nav-link" href="#how-to-play" onClick={() => setMobileMenu(false)}>How to play</a>
        </nav>
        <div className="top-actions">
          <button className="icon-button" aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'} onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>{theme === 'light' ? <Moon size={18}/> : <Sun size={18}/>}</button>
          {user ? <div className="account-wrap"><button className="account-button" onClick={() => setView('dashboard')}><span className="avatar">{(user.email || 'P')[0].toUpperCase()}</span><span className="account-email">{user.email}</span><ChevronDown size={15}/></button><button className="icon-button signout" aria-label="Sign out" onClick={signOut}><LogOut size={17}/></button></div> : <button className="login-button" onClick={() => { setAuthMode('login'); setAuthOpen(true); }}><LogIn size={16}/> Sign in</button>}
          <button className="icon-button mobile-toggle" aria-label="Toggle navigation" onClick={() => setMobileMenu(v => !v)}><Menu size={19}/></button>
        </div>
      </header>

      <main className="main-content">
        {showDashboard ? (
          <section className="dashboard-view">
            <div className="page-heading"><div><div className="eyebrow"><BarChart3 size={14}/> PLAYER OVERVIEW</div><h1>Your game, <span>your progress.</span></h1><p>A little friendly competition goes a long way.</p></div><button className="primary-button" onClick={() => setView('game')}><Gamepad2 size={17}/> Play a game</button></div>
            {!user && <div className="notice-card"><ShieldCheck size={20}/><div><strong>Sign in to build your game history</strong><p>Guest games are playable, but only signed-in games can be saved to your account.</p></div><button className="text-button" onClick={() => { setAuthMode('signup'); setAuthOpen(true); }}>Create account <ArrowRight size={15}/></button></div>}
            <div className="stats-grid">
              <StatCard icon={<Gamepad2/>} label="Total games" value={stats.total} tone="violet"/>
              <StatCard icon={<Trophy/>} label="Wins" value={stats.win} tone="green"/>
              <StatCard icon={<X/>} label="Losses" value={stats.loss} tone="rose"/>
              <StatCard icon={<CircleHelp/>} label="Draws" value={stats.draw} tone="amber"/>
            </div>
            <section className="panel history-panel"><div className="panel-heading"><div><h2>Recent matches</h2><p>Your latest game activity</p></div><span className="history-count">{history.length} RECORDS</span></div>
              {!user ? <EmptyHistory onSignIn={() => { setAuthMode('login'); setAuthOpen(true); }}/> : historyBusy ? <div className="loading-state">Loading your match history…</div> : history.length === 0 ? <EmptyHistory onSignIn={() => setView('game')} guest/> : <div className="history-list">{history.map(item => <div className="history-row" key={item.id}><div className={`history-icon ${item.result}`}><Gamepad2 size={17}/></div><div className="history-main"><strong>{item.mode === 'computer' ? 'vs. Computer' : 'Local multiplayer'}</strong><span>{dateLabel(item.created_at)} · {item.opponent}</span></div><span className={`result-pill ${item.result}`}>{item.result}</span></div>)}</div>}
            </section>
          </section>
        ) : (
          <>
            <section className="hero">
              <div className="hero-copy"><div className="eyebrow"><Sparkles size={14}/> THE CLASSIC, REIMAGINED</div><h1>Think ahead.<br/><span>Make your move.</span></h1><p>Big brain energy, tiny little squares. Challenge a friend or take on the computer.</p><div className="hero-pills"><span><ShieldCheck size={14}/> Free to play</span><span><UsersIcon/> 2 game modes</span><span><Sparkles size={14}/> Instant fun</span></div></div>
              <div className="hero-art" aria-hidden="true"><div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/><div className="art-tile tile-x">×</div><div className="art-tile tile-o">○</div><div className="art-spark">✦</div><div className="art-dot"/></div>
            </section>
            <section className="game-layout">
              <div className="game-column">
                <div className="mode-switch"><button className={mode === 'local' ? 'selected' : ''} onClick={() => changeMode('local')}><UsersIcon/> 2 Players</button><button className={mode === 'computer' ? 'selected' : ''} onClick={() => changeMode('computer')}><Sparkles size={16}/> vs Computer <span className="easy-tag">EASY</span></button></div>
                <div className="game-card">
                  <div className="game-card-top"><div><span className="live-dot"/><span className="game-label">NOW PLAYING</span></div><button className="sound-control" onClick={() => setSound(v => !v)}>{sound ? <Volume2 size={16}/> : <VolumeX size={16}/>} <span>Sound {sound ? 'on' : 'off'}</span></button></div>
                  <div className={`turn-banner ${result ? 'finished' : ''}`}><div className="turn-symbol">{result?.draw ? '＝' : result?.winner || turn}</div><div><strong>{activeLabel}</strong><span>{result ? 'Round complete — nice game!' : 'Make your move on the board'}</span></div><span className="turn-status">{result ? 'FINISHED' : 'YOUR TURN'}</span></div>
                  <div className="board" role="group" aria-label="Tic Tac Toe board">{board.map((cell, index) => <button key={index} className={`square ${cell ? `mark-${cell.toLowerCase()}` : ''} ${result?.line?.includes(index) ? 'winning-square' : ''}`} onClick={() => applyMove(index)} disabled={Boolean(cell || result || (mode === 'computer' && turn === 'O'))} aria-label={`Square ${index + 1}${cell ? `, ${cell}` : ', empty'}`}>{cell && <span className="mark">{cell === 'X' ? '×' : '○'}</span>}</button>)}</div>
                  <div className="board-footer"><span><span className="legend-x">×</span> Player X</span><span><span className="legend-o">○</span> {mode === 'computer' ? 'Computer' : 'Player O'}</span></div>
                  <div className="game-actions"><button className="secondary-button" onClick={resetRound}><RotateCcw size={16}/> Reset round</button><button className="primary-button" onClick={newMatch}><Sparkles size={16}/> New match</button></div>
                </div>
                <div className="scoreboard"><div className="score-heading"><h3>Match scoreboard</h3><span>THIS SESSION</span></div><div className="score-grid"><Score label="Player X" value={scores.X} symbol="X" color="x"/><Score label={mode === 'computer' ? 'Computer' : 'Player O'} value={scores.O} symbol="O" color="o"/><Score label="Draws" value={scores.draws} symbol="＝" color="draw"/></div></div>
              </div>
              <aside className="side-column">
                <div className="side-card tip-card"><div className="side-icon"><Crown size={19}/></div><span className="side-kicker">A LITTLE STRATEGY</span><h3>Own the center.</h3><p>The middle square is part of four possible winning lines. Claim it early to open up more ways to win.</p><div className="tip-board"><span>×</span><span>·</span><span>○</span><span>·</span><span className="center-cell">×</span><span>·</span><span>·</span><span>○</span><span>·</span></div></div>
                <div className="side-card how-card" id="how-to-play"><div className="how-heading"><div className="side-icon soft"><CircleHelp size={18}/></div><h3>How to play</h3></div><ol><li><span>01</span><p>Choose your game mode.</p></li><li><span>02</span><p>Take turns placing X and O.</p></li><li><span>03</span><p>Get three in a row to win!</p></li></ol><div className="draw-note"><Sparkles size={15}/><span>Fill all 9 squares with no winner? That’s a draw.</span></div></div>
                <div className="side-quote"><span>“</span><p>One more round?<br/><strong>Always one more round.</strong></p><div className="quote-dots">● ● ●</div></div>
              </aside>
            </section>
          </>
        )}
      </main>
      <footer className="footer"><div className="footer-brand"><Logo/><strong>TicTac<span> Pro</span></strong></div><span>Made for the love of the game.</span><span className="powered">Powered by <strong>Codyza</strong></span></footer>
      {toast && <div className="toast"><Check size={16}/>{toast}</div>}
      {authOpen && <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setAuthOpen(false); }}><div className="auth-modal"><button className="modal-close" onClick={() => setAuthOpen(false)} aria-label="Close"><X size={19}/></button><div className="modal-logo"><Logo/></div><div className="eyebrow centered">YOUR GAME, SAVED</div><h2>{authMode === 'login' ? 'Welcome back.' : 'Create your account.'}</h2><p className="modal-subtitle">Keep your wins close. Your match history, all in one place.</p><form onSubmit={submitAuth}><label>Email address<input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email"/></label><label>Password<input type="password" required minLength={6} value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 6 characters" autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}/></label>{authMessage && <div className="auth-message">{authMessage}</div>}<button className="primary-button auth-submit" disabled={authBusy}>{authBusy ? 'Please wait…' : authMode === 'login' ? 'Sign in' : 'Create account'} <ArrowRight size={16}/></button></form><div className="auth-switch">{authMode === 'login' ? 'New to TicTac Pro?' : 'Already have an account?'} <button onClick={() => { setAuthMode(authMode === 'login' ? 'signup' : 'login'); setAuthMessage(''); }}>{authMode === 'login' ? 'Create account' : 'Sign in'}</button></div>{!isSupabaseConfigured && <div className="setup-hint">Guest mode is ready. Configure Supabase in your <code>.env</code> file to enable accounts.</div>}</div></div>}
    </div>
  );
}

function StatCard({ icon, label, value, tone }) { return <div className="stat-card"><div className={`stat-icon ${tone}`}>{React.cloneElement(icon, { size: 19 })}</div><div><span>{label}</span><strong>{value}</strong></div></div>; }
function Score({ label, value, symbol, color }) { return <div className="score-item"><div className={`score-symbol ${color}`}>{symbol === 'X' ? '×' : symbol === 'O' ? '○' : '＝'}</div><span>{label}</span><strong>{value}</strong></div>; }
function EmptyHistory({ onSignIn, guest }) { return <div className="empty-history"><div className="empty-icon"><History size={22}/></div><strong>{guest ? 'No matches saved yet' : 'Your next win starts here'}</strong><p>{guest ? 'Finish a game while signed in and it will show up here.' : 'Sign in to see your saved games and track your progress over time.'}</p><button className="text-button" onClick={onSignIn}>{guest ? 'Start playing' : 'Sign in to continue'} <ArrowRight size={15}/></button></div>; }
function UsersIcon() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>; }

export default App;
