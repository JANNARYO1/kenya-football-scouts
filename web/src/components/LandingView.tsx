import React, { useEffect, useState } from 'react';
import { Search, Trophy, Plus, CheckCircle2, Send, Users, MapPin, CalendarDays, ArrowUpRight, ShieldCheck } from 'lucide-react';
import { collection, getDocs, addDoc, doc, updateDoc, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { Tournament, UserPassport, TournamentJoinRequest } from '../../../shared/types';
import type { StandaloneTeam } from './TeamDirectoryRegister';

interface Props {
  uid: string | null;
  myPassport: UserPassport | null;
  selectedTournament: Tournament | null;
  onSelectTournament: (tournament: Tournament | null) => void;
  onOpenCreateTournament: () => void;
  onSignIn: () => void;
  onOpenPlayerDirectory: (query: string) => void;
  onOpenTeam: (team: StandaloneTeam) => void;
}

export const LandingView: React.FC<Props> = ({
  uid, myPassport, selectedTournament, onSelectTournament, onOpenCreateTournament, onSignIn, onOpenPlayerDirectory, onOpenTeam,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [players, setPlayers] = useState<UserPassport[]>([]);
  const [teams, setTeams] = useState<StandaloneTeam[]>([]);
  const [dataError, setDataError] = useState('');
  const [loading, setLoading] = useState(true);
  const [joinRequests, setJoinRequests] = useState<TournamentJoinRequest[]>([]);
  const [requestStatus, setRequestStatus] = useState('');

  const loadTournaments = async () => {
    setLoading(true);
    try {
      setDataError('');
      const [tournamentSnap, passportSnap, teamSnap] = await Promise.all([
        getDocs(collection(db, 'tournaments')),
        getDocs(collection(db, 'passports')),
        getDocs(collection(db, 'teams')),
      ]);
      setTournaments(tournamentSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Tournament, 'id'>) })));
      setPlayers(passportSnap.docs.map((d) => ({ uid: d.id, ...(d.data() as Omit<UserPassport, 'uid'>) })).filter((p) => p.role === 'player'));
      setTeams(teamSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StandaloneTeam, 'id'>) })));
    } catch (err) {
      console.error('Unable to load homepage records', err);
      setDataError('KFS could not load live records. Check your connection and Firebase configuration.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadTournaments(); }, [selectedTournament]);

  useEffect(() => {
    const loadRequests = async () => {
      if (!selectedTournament) { setJoinRequests([]); return; }
      try {
        const snap = await getDocs(collection(db, 'tournaments', selectedTournament.id, 'join_requests'));
        setJoinRequests(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TournamentJoinRequest, 'id'>) })));
      } catch (err) { console.error('Unable to load join requests', err); }
    };
    loadRequests();
  }, [selectedTournament]);

  const q = searchQuery.trim().toLowerCase();
  const safe = (value?: string) => (value || '').toLowerCase();
  const filtered = tournaments.filter((t) => !q || safe(t.name).includes(q) || safe(t.location).includes(q));
  const filteredPlayers = players.filter((p) => !q || safe(p.display_name).includes(q) || safe(p.passport_code).includes(q) || safe(p.current_team).includes(q) || safe(p.county_ward).includes(q));
  const filteredTeams = teams.filter((t) =>
    !q ||
    safe(t.team_name).includes(q) ||
    safe(t.county).includes(q) ||
    safe(t.home_ground).includes(q)
  );
  const featuredTournaments = [...tournaments].sort((a, b) => {
    const rank = (status: string) => status === 'Live' ? 0 : status === 'Registration_Open' ? 1 : status === 'Draft' ? 2 : 3;
    return rank(a.status) - rank(b.status) || new Date(a.start_datetime || 0).getTime() - new Date(b.start_datetime || 0).getTime();
  }).slice(0, 3);
  const recentPlayers = [...players].sort((a, b) =>
    new Date(b.updated_at || b.created_at || 0).getTime() - new Date(a.updated_at || a.created_at || 0).getTime()
  ).slice(0, 5);

  const handleRequestToJoin = async (tournament: Tournament) => {
    if (!uid) { onSignIn(); return; }
    if (!myPassport || myPassport.role !== 'team') {
      setRequestStatus('Create a Team passport under Passports before requesting to join.');
      return;
    }
    try {
      await addDoc(collection(db, 'tournaments', tournament.id, 'join_requests'), {
        tournament_id: tournament.id, team_passport_uid: myPassport.uid,
        team_name: myPassport.display_name, requested_by_uid: uid,
        contact_official_name: myPassport.contact_official_name || myPassport.display_name,
        status: 'Pending', created_at: new Date().toISOString(),
      });
      setRequestStatus(`Join request sent to ${tournament.name}.`);
    } catch (err: any) { setRequestStatus(`Could not send request: ${err.message}`); }
  };

  const handleApproveRequest = async (req: TournamentJoinRequest) => {
    if (!selectedTournament || !req.id) return;
    const teamId = `${selectedTournament.id}_${req.team_passport_uid}`;
    try {
      await setDoc(doc(db, 'tournaments', selectedTournament.id, 'teams', teamId), {
        id: teamId, tournament_id: selectedTournament.id, team_name: req.team_name,
        is_registered_club: false, authorized_official_ids: [req.requested_by_uid], staff: [], roster: [],
      });
      await updateDoc(doc(db, 'tournaments', selectedTournament.id, 'join_requests', req.id), { status: 'Approved' });
      setJoinRequests((prev) => prev.map((r) => r.id === req.id ? { ...r, status: 'Approved' } : r));
    } catch (err: any) { setRequestStatus(`Could not approve request: ${err.message}`); }
  };

  const isOrganizer = Boolean(uid && selectedTournament?.official_ids.includes(uid));
  const openCount = tournaments.filter((t) => t.status === 'Registration_Open').length;

  return (
    <div className="kfs-home">
      <section className="kfs-hero">
        <div className="kfs-hero-copy">
          <div className="kfs-eyebrow"><span className="kfs-live-dot" /> GRASSROOTS FOOTBALL RECORDS</div>
          <h1>Every player has a story.<br /><em>Keep it on record.</em></h1>
          <p>KFS documents local football, tournament results and player journeys — creating a reliable record that can be followed as talent grows.</p>
          <div className="kfs-hero-actions">
            <button className="kfs-btn kfs-btn-primary" onClick={() => document.getElementById('tournament-list')?.scrollIntoView({ behavior: 'smooth' })}>Explore tournaments <ArrowUpRight size={16} /></button>
            <button className="kfs-btn kfs-btn-quiet" onClick={() => uid ? onOpenCreateTournament() : onSignIn()}><Plus size={16} /> Create a tournament</button>
          </div>
          <div className="kfs-hero-note"><ShieldCheck size={15} /> Local records. Real match history. Better scouting references.</div>
        </div>
        <div className="kfs-hero-photo">
          <img src="/images/kfs-team.webp" alt="Local football team in green kits standing together on a community pitch" />
          <div className="kfs-photo-caption"><span>THE GAME STARTS HERE</span><strong>Local football. Lasting records.</strong></div>
        </div>
      </section>

      <section className="kfs-intro-row">
        <div><span className="kfs-section-kicker">A RECORD THAT GROWS WITH THE GAME</span><h2>From the first team sheet<br />to a player's football history.</h2></div>
        <p>Register teams and players, record match events and build a history that stays with the player — even when they move to another club or tournament.</p>
      </section>

      <section className="kfs-feature-strip">
        <article><span className="kfs-feature-number">01</span><div><Users size={19}/><h3>Player registry</h3><p>Build a record of players and the teams they represent.</p></div></article>
        <article><span className="kfs-feature-number">02</span><div><Trophy size={19}/><h3>Tournament archive</h3><p>Keep fixtures, results and standings connected.</p></div></article>
        <article><span className="kfs-feature-number">03</span><div><ShieldCheck size={19}/><h3>Scouting reference</h3><p>Make documented performances easier to discover.</p></div></article>
      </section>

      <section className="kfs-home-search" aria-label="Search KFS records">
        <div className="kfs-section-heading"><div><span className="kfs-section-kicker">FIND A RECORD</span><h2>Search KFS</h2><p>Search players, teams and tournaments from the records stored in KFS.</p></div></div>
        <label className="kfs-search kfs-global-search"><Search size={19}/><input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search player, team, tournament or location" aria-label="Search players, teams and tournaments" /></label>
        {q && <div className="kfs-search-results">
          <div className="kfs-search-result-group"><strong>Players ({filteredPlayers.length})</strong>
            {filteredPlayers.slice(0, 5).map((p) => <button key={p.uid} className="kfs-search-result" onClick={() => onOpenPlayerDirectory(p.display_name)}><span className="kfs-player-avatar">{p.photo_url ? <img src={p.photo_url} alt="" /> : (p.display_name || 'P').slice(0,1)}</span><span><b>{p.display_name}</b><small>{p.current_team || p.county_ward || 'Player passport'}{p.position ? ` · ${p.position}` : ''}</small></span><ArrowUpRight size={15}/></button>)}
            {filteredPlayers.length === 0 && <p className="kfs-search-empty">No matching player passports.</p>}
          </div>
          <div className="kfs-search-result-group"><strong>Teams ({filteredTeams.length})</strong>
            {filteredTeams.slice(0, 5).map((team) => (
              <button
                key={team.id}
                className="kfs-search-result"
                onClick={() => onOpenTeam(team)}
              >
                <span className="kfs-player-avatar">
                  <ShieldCheck size={16} />
                </span>
                <span>
                  <b>{team.team_name}</b>
                  <small>
                    {[team.home_ground, team.county]
                      .filter(Boolean)
                      .join(' · ') || 'Location not provided'}
                    {' · '}
                    {team.roster?.length || 0} players
                  </small>
                </span>
                <ArrowUpRight size={15} />
              </button>
            ))}
            {filteredTeams.length === 0 && (
              <p className="kfs-search-empty">No matching teams.</p>
            )}
          </div>
          <div className="kfs-search-result-group"><strong>Tournaments ({filtered.length})</strong>
            {filtered.slice(0, 5).map((t) => <button key={t.id} className="kfs-search-result" onClick={() => { onSelectTournament(t); document.getElementById('tournament-list')?.scrollIntoView({ behavior: 'smooth' }); }}><span className="kfs-player-avatar"><Trophy size={16}/></span><span><b>{t.name}</b><small>{t.location || 'Location not provided'} · {(t.status || 'Draft').replaceAll('_',' ')}</small></span><ArrowUpRight size={15}/></button>)}
            {filtered.length === 0 && <p className="kfs-search-empty">No matching tournaments.</p>}
          </div>
        </div>}
      </section>

      <section className="kfs-featured-tournaments">
        <div className="kfs-section-heading"><div><span className="kfs-section-kicker">COMPETITIONS ON THE RECORD</span><h2>Featured tournaments</h2><p>Current and upcoming competitions from the KFS database.</p></div><span className="kfs-live-record-label">LIVE DATABASE</span></div>
        {loading ? <div className="kfs-empty">Loading tournament records…</div> : dataError ? <div className="kfs-empty">{dataError}</div> : featuredTournaments.length === 0 ? <div className="kfs-empty"><Trophy size={22}/><strong>No tournaments published yet</strong><span>When tournaments are created, they will appear here.</span></div> : <div className="kfs-featured-grid">{featuredTournaments.map((t) => <button key={t.id} className="kfs-featured-card" onClick={() => { onSelectTournament(t); document.getElementById('tournament-list')?.scrollIntoView({ behavior: 'smooth' }); }}><span className={`kfs-status ${t.status === 'Registration_Open' ? 'status-open' : t.status === 'Completed' ? 'status-done' : 'status-live'}`}>{(t.status || 'Draft').replaceAll('_',' ')}</span><Trophy size={22}/><strong>{t.name}</strong><small><MapPin size={13}/>{t.location || 'Location to be announced'}</small><small><CalendarDays size={13}/>{t.start_datetime ? new Date(t.start_datetime).toLocaleDateString() : 'Date to be announced'}</small><span className="kfs-card-link">View tournament <ArrowUpRight size={14}/></span></button>)}</div>}
      </section>

      <section className="kfs-recent-players">
        <div className="kfs-section-heading"><div><span className="kfs-section-kicker">PLAYER RECORDS</span><h2>Recently updated player profiles</h2><p>Player passports most recently created or updated in KFS.</p></div><button className="kfs-text-button" onClick={() => onOpenPlayerDirectory('')}>Browse player directory <ArrowUpRight size={14}/></button></div>
        {loading ? <div className="kfs-empty">Loading player records…</div> : dataError ? <div className="kfs-empty">{dataError}</div> : recentPlayers.length === 0 ? <div className="kfs-empty"><Users size={22}/><strong>No player profiles yet</strong><span>Registered player passports will appear here.</span></div> : <div className="kfs-recent-player-list">{recentPlayers.map((p) => <button key={p.uid} className="kfs-recent-player" onClick={() => onOpenPlayerDirectory(p.display_name)}><span className="kfs-recent-photo">{p.photo_url ? <img src={p.photo_url} alt="" /> : <span className="kfs-avatar-fallback">KFS</span>}</span><span className="kfs-recent-player-copy"><b>{p.display_name}</b><small>{p.current_team || p.county_ward || 'Team not recorded'}</small><small>{p.position || 'Position not recorded'} · {p.passport_code || 'Passport pending'}</small></span><ArrowUpRight size={16}/></button>)}</div>}
      </section>

      <section id="tournament-list" className="kfs-tournaments">
        <div className="kfs-section-heading">
          <div><span className="kfs-section-kicker">FOLLOW THE LOCAL GAME</span><h2>Tournaments</h2><p>Find a competition, follow its progress or manage one you organise.</p></div>
          <button className="kfs-btn kfs-btn-dark" onClick={() => uid ? onOpenCreateTournament() : onSignIn()}><Plus size={16}/> Create tournament</button>
        </div>
        <div className="kfs-list-toolbar">
          <label className="kfs-search"><Search size={17}/><input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search by tournament or location" /></label>
          <span className="kfs-result-count">{loading ? 'Loading competitions…' : `${filtered.length} ${filtered.length === 1 ? 'tournament' : 'tournaments'}`}</span>
        </div>

        {loading ? <div className="kfs-empty">Loading tournament records…</div> : filtered.length === 0 ? (
          <div className="kfs-empty"><Trophy size={24}/><strong>No tournaments found</strong><span>{q ? 'Try another search term.' : 'Newly created tournaments will appear here.'}</span></div>
        ) : (
          <div className="kfs-tournament-list">
            {filtered.map((t) => {
              const selected = selectedTournament?.id === t.id;
              return <article className={`kfs-tournament-row ${selected ? 'is-selected' : ''}`} key={t.id}>
                <div className="kfs-trophy-mark"><Trophy size={20}/></div>
                <div className="kfs-tournament-main"><h3>{t.name}</h3><div className="kfs-tournament-meta"><span><MapPin size={13}/>{t.location}</span><span><CalendarDays size={13}/>{t.start_datetime ? new Date(t.start_datetime).toLocaleDateString() : 'Date to be announced'}</span><span><Users size={13}/>{t.max_teams} team places</span></div></div>
                <span className={`kfs-status ${t.status === 'Registration_Open' ? 'status-open' : t.status === 'Completed' ? 'status-done' : 'status-live'}`}>{t.status.replaceAll('_', ' ')}</span>
                <div className="kfs-row-actions"><button className="kfs-text-button" onClick={() => onSelectTournament(selected ? null : t)}>{selected ? 'Close' : 'Open'} <ArrowUpRight size={14}/></button>{t.status === 'Registration_Open' && <button className="kfs-join-button" onClick={() => handleRequestToJoin(t)}>Request to join</button>}</div>
              </article>;
            })}
          </div>
        )}
        {requestStatus && <p className="kfs-feedback">{requestStatus}</p>}
        {openCount > 0 && <p className="kfs-footnote">{openCount} {openCount === 1 ? 'tournament is' : 'tournaments are'} currently accepting team requests.</p>}
      </section>

      {isOrganizer && joinRequests.some((r) => r.status === 'Pending') && (
        <section className="kfs-requests">
          <div className="kfs-section-heading"><div><span className="kfs-section-kicker">ORGANISER WORKSPACE</span><h2>Team join requests</h2></div></div>
          {joinRequests.filter((r) => r.status === 'Pending').map((req) => <div className="kfs-request-row" key={req.id}><div><strong>{req.team_name}</strong><span>Contact: {req.contact_official_name}</span></div><button className="kfs-btn kfs-btn-primary" onClick={() => handleApproveRequest(req)}><CheckCircle2 size={15}/> Approve team</button></div>)}
        </section>
      )}

      <section className="kfs-player-story">
        <div className="kfs-player-photo"><img src="/images/kfs-players.jpg" alt="Two local footballers wearing green shirts with their names and squad numbers" /></div>
        <div className="kfs-player-story-copy"><span className="kfs-section-kicker">A PLAYER IS MORE THAN A RESULT</span><h2>Keep the names.<br /><em>Keep the journey.</em></h2><p>Every appearance, goal and tournament can become part of a player's documented football history. KFS helps preserve that story before the next opportunity arrives.</p><button className="kfs-btn kfs-btn-primary" onClick={() => uid ? onOpenCreateTournament() : onSignIn()}>Get involved <ArrowUpRight size={16}/></button></div>
      </section>
      <footer className="kfs-footer"><span>© {new Date().getFullYear()} Kenya Football Scouts</span><span>Grassroots football deserves a history.</span></footer>
    </div>
  );
};
