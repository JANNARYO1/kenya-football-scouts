import React, { useEffect, useState } from 'react';
import { Check, Plus, X, Award, Trophy, ShieldCheck, Copy } from 'lucide-react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db, storage } from '../lib/firebase';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import type { PlayerProfile } from '../../../shared/types';

export const PlayerPassportForm: React.FC = () => {
  const currentUid = auth.currentUser?.uid || '';
  const [profile, setProfile] = useState<PlayerProfile | null>(null)
;const [profilePhoto, setProfilePhoto] = useState<File | null>(null);
const [photoPreview, setPhotoPreview] = useState('');
  const [fullName, setFullName] = useState('');
  const [headline, setHeadline] = useState('');
  const [dob, setDob] = useState('');
  const [position, setPosition] = useState<PlayerProfile['primary_position']>('MID');
  const [preferredFoot, setPreferredFoot] = useState<PlayerProfile['preferred_foot']>('Right');
  const [county, setCounty] = useState('Mombasa');
  const [clubInput, setClubInput] = useState('');
  const [clubs, setClubs] = useState<string[]>([]);
  const [consentGranted, setConsentGranted] = useState(false);
  const [editing, setEditing] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!currentUid) return;
    getDoc(doc(db, 'players', currentUid)).then((snap) => {
      if (snap.exists()) {
        const data = snap.data() as PlayerProfile;
        setProfile(data);
        setFullName(data.full_name);
        setHeadline(data.headline || '');
        setDob(data.dob);
        setPosition(data.primary_position);
        setPreferredFoot(data.preferred_foot);
        setCounty(data.county);
        setClubs(data.clubs || []);
        setConsentGranted(data.consent_granted);
        setEditing(false);
      }
    });
  }, [currentUid]);

  const handleAddClub = () => {
    const trimmed = clubInput.trim();
    if (!trimmed || clubs.includes(trimmed)) return;
    setClubs([...clubs, trimmed]);
    setClubInput(''); };
const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
  const file = e.target.files?.[0];

  if (!file) return;

  // Optional: limit to 5 MB
  if (file.size > 5 * 1024 * 1024) {
    setMessage('Profile photo must be less than 5 MB.');
    return;
  }

  setProfilePhoto(file);
  setPhotoPreview(URL.createObjectURL(file));
};


  const handleRemoveClub = (clubToRemove: string) => {
    setClubs(clubs.filter((c) => c !== clubToRemove));
  };

  const handleCopyId = () => {
    if (!currentUid) return;
    navigator.clipboard?.writeText(currentUid);
    setMessage('Player ID copied. Share with your coach to link tournament stats.');
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUid || !consentGranted) {
      setMessage('Please sign in at the top right and accept data consent.');
      return;
    }

    setSaving(true);
    const defaultStats = {
      appearances: 0,
      goals: 0,
      assists: 0,
      yellow_cards: 0,
      red_cards: 0,
      tournaments_played: 0,
let photoUrl = profile?.photo_url;

if (profilePhoto) {
  const photoRef = ref(
    storage,
    `player-profiles/${currentUid}/profile-photo`
  );

  await uploadBytes(photoRef, profilePhoto);
  photoUrl = await getDownloadURL(photoRef);
}
    };

    const payload: PlayerProfile = {
      id: currentUid,
      full_name: fullName.trim(),
      headline: headline.trim() || `${position} • ${clubs[0] || county}`,
      dob,
      primary_position: position,
      preferred_foot: preferredFoot,
      county: county.trim(),
      clubs,
photo_url: photoUrl,
      consent_granted: true,
      career_stats: profile?.career_stats || defaultStats,
      verified_stats: profile?.verified_stats || defaultStats,
      tournament_history: profile?.tournament_history || [],
      created_at: profile?.created_at || new Date().toISOString(),
    };

    try {
      await setDoc(doc(db, 'players', currentUid), payload, { merge: true });
      setProfile(payload);
      setEditing(false);
      setMessage('Career passport updated.');
    } catch (err: any) {
      setMessage(`Error: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="max-w-md mx-auto space-y-4">
      {profile && (
        <div className="bg-white rounded-2xl border border-gray-200/80 overflow-hidden shadow-xs">
          <div className="h-16 bg-gradient-to-r from-[#0F9D58] to-emerald-700" />
          <div className="px-4 pb-4 -mt-8 space-y-3">
            <div className="flex items-end justify-between">
              <div className="w-16 h-16 rounded-2xl bg-gray-900 text-white border-4 border-white flex items-center justify-center text-xl font-bold shadow-xs">
                {profile.full_name.slice(0, 2).toUpperCase()}
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={handleCopyId} className="inline-flex items-center gap-1 text-xs font-medium bg-gray-100 hover:bg-gray-200 text-gray-800 px-2.5 py-1.5 rounded-lg">
                  <Copy className="w-3.5 h-3.5" /> ID: {profile.id.slice(0, 6)}
                </button>
                <button type="button" onClick={() => setEditing(!editing)} className="text-xs font-semibold text-[#0F9D58] border border-[#0F9D58]/30 px-2.5 py-1.5 rounded-lg">
                  {editing ? 'Close' : 'Edit'}
                </button>
              </div>
            </div>

            <div>
              <div className="flex items-center gap-1.5">
                <h2 className="text-lg font-bold text-gray-900">{profile.full_name}</h2>
                <span className="text-[11px] font-bold bg-emerald-50 text-[#0F9D58] border border-emerald-200 px-2 py-0.5 rounded">
                  {profile.primary_position}
                </span>
              </div>
              <p className="text-xs text-gray-600 mt-0.5">{profile.headline}</p>
              <p className="text-[11px] text-gray-400 mt-0.5">
                {profile.county} • {profile.preferred_foot} Foot • Born {profile.dob}
              </p>
            </div>

            {profile.clubs?.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {profile.clubs.map((club) => (
                  <span key={club} className="text-[11px] font-medium bg-gray-100 text-gray-700 px-2.5 py-1 rounded-full">
                    {club}
                  </span>
                ))}
              </div>
            )}

            <div className="grid grid-cols-4 gap-2 text-center pt-2 border-t border-gray-100">
              {[
                { label: 'Apps', val: profile.verified_stats.appearances },
                { label: 'Goals', val: profile.verified_stats.goals },
                { label: 'Assists', val: profile.verified_stats.assists },
                { label: 'Cups', val: profile.verified_stats.tournaments_played },
              ].map((stat) => (
                <div key={stat.label} className="bg-gray-50 rounded-xl p-2">
                  <p className="text-base font-bold text-gray-900">{stat.val}</p>
                  <p className="text-[11px] text-gray-500">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {profile && (
        <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
              <Trophy className="w-4 h-4 text-[#0F9D58]" /> Tournament Experience
            </h3>
            <span className="text-[11px] text-gray-400">Official matches</span>
          </div>

          {profile.tournament_history && profile.tournament_history.length > 0 ? (
            <div className="divide-y divide-gray-100">
              {profile.tournament_history.map((item) => (
                <div key={item.tournament_id} className="py-3 first:pt-1 last:pb-1 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-gray-900">{item.tournament_name}</p>
                      <p className="text-xs text-gray-600">{item.team_name} {item.jersey_number ? `• #${item.jersey_number}` : ''}</p>
                      <p className="text-[11px] text-gray-400">{item.date} • {item.location}</p>
                    </div>
                    {item.verified && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#0F9D58] bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full shrink-0">
                        <ShieldCheck className="w-3 h-3" /> Verified
                      </span>
                    )}
                  </div>
                  <div className="flex gap-3 text-xs font-medium text-gray-700 bg-gray-50 px-3 py-1.5 rounded-lg">
                    <span>{item.appearances} Apps</span>
                    <span>•</span>
                    <span>{item.goals} Goals</span>
                    <span>•</span>
                    <span>{item.assists} Assists</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-gray-500 bg-gray-50 p-3 rounded-xl">
              No verified tournaments yet. Share your Player ID with your coach before kickoff to build your career timeline here.
            </p>
          )}
        </div>
      )}

      {(!profile || editing) && (
        <form onSubmit={handleSaveProfile} className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-xs space-y-3.5">
<div className="flex flex-col items-center gap-3 pb-2">
  <div className="w-24 h-24 rounded-full overflow-hidden bg-gray-100 border border-gray-300 flex items-center justify-center">
    {photoPreview ? (
      <img
        src={photoPreview}
        alt="Profile preview"
        className="w-full h-full object-cover"
      />
    ) : (
      <span className="text-xs text-gray-500 text-center px-2">
        No photo
      </span>
    )}
  </div>

  <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gray-900 text-white text-sm font-medium hover:bg-gray-800">
    <span>📷</span>
    <span>{photoPreview ? 'Change photo' : 'Add profile photo'}</span>

    <input
      type="file"
      accept="image/jpeg,image/png,image/webp"
      onChange={handlePhotoChange}
      className="hidden"
    />
  </label>

  <p className="text-[11px] text-gray-500">
    Optional • Passport-size photo recommended
  </p>
</div>
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
              <Award className="w-4 h-4 text-[#0F9D58]" />
              {profile ? 'Update Career Profile' : 'Create Player Passport'}
            </h3>
            {consentGranted && <Check className="w-4 h-4 text-[#0F9D58]" />}
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Full name</label>
            <input type="text" required placeholder="Juma Omar" value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full border border-gray-300 rounded-xl px-3.5 py-2 text-sm text-gray-900" />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Scouting headline</label>
            <input type="text" placeholder="e.g. Left-footed Winger • Likoni United FC" value={headline} onChange={(e) => setHeadline(e.target.value)} className="w-full border border-gray-300 rounded-xl px-3.5 py-2 text-sm text-gray-900" />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Date of birth</label>
              <input type="date" required value={dob} onChange={(e) => setDob(e.target.value)} className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm text-gray-900" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">County</label>
              <input type="text" required placeholder="Mombasa" value={county} onChange={(e) => setCounty(e.target.value)} className="w-full border border-gray-300 rounded-xl px-3.5 py-2 text-sm text-gray-900" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Primary position</label>
              <select value={position} onChange={(e) => setPosition(e.target.value as PlayerProfile['primary_position'])} className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm text-gray-900 bg-white">
                <option value="GK">Goalkeeper (GK)</option>
                <option value="DEF">Defender (DEF)</option>
                <option value="MID">Midfielder (MID)</option>
                <option value="FWD">Forward (FWD)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Preferred foot</label>
              <select value={preferredFoot} onChange={(e) => setPreferredFoot(e.target.value as PlayerProfile['preferred_foot'])} className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm text-gray-900 bg-white">
                <option value="Right">Right</option>
                <option value="Left">Left</option>
                <option value="Both">Both</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Clubs you play for</label>
            <div className="flex gap-2">
              <input type="text" placeholder="e.g. Likoni United FC" value={clubInput} onChange={(e) => setClubInput(e.target.value)} className="flex-1 border border-gray-300 rounded-xl px-3 py-2 text-sm text-gray-900" />
              <button type="button" onClick={handleAddClub} className="inline-flex items-center gap-1 bg-gray-900 text-white px-3 py-2 rounded-xl text-xs font-medium">
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>
            {clubs.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {clubs.map((club) => (
                  <span key={club} className="inline-flex items-center gap-1 bg-emerald-50 text-[#0F9D58] border border-emerald-200 px-2.5 py-1 rounded-full text-xs font-medium">
                    {club}
                    <button type="button" onClick={() => handleRemoveClub(club)}>
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <label className="flex items-start gap-2 text-xs text-gray-600 leading-relaxed">
            <input type="checkbox" required checked={consentGranted} onChange={(e) => setConsentGranted(e.target.checked)} className="mt-0.5 accent-[#0F9D58]" />
            <span>
              I consent to storing my player profile, club history, and verified tournament statistics on KFS under the Kenya Data Protection Act.
            </span>
          </label>

          <button type="submit" disabled={saving} className="w-full bg-[#0F9D58] hover:bg-[#0D8A4D] text-white font-semibold py-3 rounded-xl text-sm">
            {saving ? 'Saving...' : 'Save career passport'}
          </button>
        </form>
      )}

      {message && (
        <p className="text-xs font-medium text-[#0F9D58] bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-xl">
          {message}
        </p>
      )}
    </div>
  );
};
