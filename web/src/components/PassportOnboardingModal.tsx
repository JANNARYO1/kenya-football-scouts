import React, { useState } from 'react';
import { User, Shield, Flag, X, CheckCircle2 } from 'lucide-react';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { PassportRole, UserPassport } from '../../../shared/types';

interface Props {
  uid: string;
  isOpen: boolean;
  onClose: () => void;
  onCreated: (passport: UserPassport) => void;
}

export const PassportOnboardingModal: React.FC<Props> = ({ uid, isOpen, onClose, onCreated }) => {
  const [role, setRole] = useState<PassportRole>('player');
  const [displayName, setDisplayName] = useState('');
  const [countyWard, setCountyWard] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [consentGranted, setConsentGranted] = useState(false);

  const [dob, setDob] = useState('');
  const [position, setPosition] = useState<'GK' | 'DEF' | 'MID' | 'FWD'>('MID');
  const [preferredFoot, setPreferredFoot] = useState<'Left' | 'Right' | 'Both'>('Right');
  const [currentTeam, setCurrentTeam] = useState('');

  const [badgeLevel, setBadgeLevel] = useState<UserPassport['fkf_badge_level']>('Grassroots / Uncertified');
  const [yearsExp, setYearsExp] = useState<number>(1);

  const [isRegisteredClub, setIsRegisteredClub] = useState(false);
  const [homeGround, setHomeGround] = useState('');
  const [officialName, setOfficialName] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consentGranted) return;
    setSaving(true);
    setError('');

    const prefix = role === 'player' ? 'P' : role === 'referee' ? 'R' : 'T';
    const passportCode = `KFS-${prefix}-${uid.slice(0, 5).toUpperCase()}`;

    const newPassport: UserPassport = {
      uid,
      role,
      passport_code: passportCode,
      display_name: displayName.trim(),
      county_ward: countyWard.trim(),
      phone_number: phoneNumber.trim(),
      consent_granted: true,
      created_at: new Date().toISOString(),
      ...(role === 'player' && {
        dob,
        position,
        preferred_foot: preferredFoot,
        current_team: currentTeam.trim() || 'Free Agent / Unattached',
      }),
      ...(role === 'referee' && {
        fkf_badge_level: badgeLevel,
        years_experience: Number(yearsExp),
      }),
      ...(role === 'team' && {
        is_registered_club: isRegisteredClub,
        home_ground: homeGround.trim(),
        contact_official_name: officialName.trim(),
      }),
    };

    try {
      await setDoc(doc(db, 'passports', uid), newPassport);
      onCreated(newPassport);
      onClose();
    } catch (err: any) {
      setError(`Could not save passport: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-end sm:items-center justify-center p-3">
      <div className="w-full max-w-md bg-[#0E1512] border border-emerald-500/30 rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-4 py-3.5 border-b border-slate-800 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-400">KFS Digital Passport</span>
            <h2 className="text-base font-extrabold text-white">Create Your Profile</h2>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3.5 overflow-y-auto">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">Select Profile Type</label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'player' as const, label: 'Player', icon: User },
                { id: 'referee' as const, label: 'Referee', icon: Flag },
                { id: 'team' as const, label: 'Team', icon: Shield },
              ].map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setRole(id)}
                  className={`flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl border text-xs font-bold transition ${
                    role === id
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                      : 'bg-[#090D16] border-slate-800 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              {role === 'team' ? 'Team / Club Name' : 'Full Name'}
            </label>
            <input
              type="text"
              required
              placeholder=""
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full bg-[#090D16] border border-slate-700 focus:border-emerald-400 focus:outline-none rounded-xl px-3.5 py-2 text-sm text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">County / Ward</label>
              <input type="text" required placeholder="" value={countyWard} onChange={(e) => setCountyWard(e.target.value)} className="w-full bg-[#090D16] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Phone Number</label>
              <input type="tel" required placeholder="07XX XXX XXX" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} className="w-full bg-[#090D16] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
            </div>
          </div>

          {role === 'player' && (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Date of Birth</label>
                  <input type="date" required value={dob} onChange={(e) => setDob(e.target.value)} className="w-full bg-[#090D16] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white [color-scheme:dark]" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Primary Position</label>
                  <select value={position} onChange={(e) => setPosition(e.target.value as any)} className="w-full bg-[#090D16] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white">
                    <option value="GK">Goalkeeper (GK)</option>
                    <option value="DEF">Defender (DEF)</option>
                    <option value="MID">Midfielder (MID)</option>
                    <option value="FWD">Forward (FWD)</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Preferred Foot</label>
                  <select value={preferredFoot} onChange={(e) => setPreferredFoot(e.target.value as any)} className="w-full bg-[#090D16] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white">
                    <option value="Right">Right</option>
                    <option value="Left">Left</option>
                    <option value="Both">Both</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Current Squad</label>
                  <input type="text" placeholder="Optional / Free Agent" value={currentTeam} onChange={(e) => setCurrentTeam(e.target.value)} className="w-full bg-[#090D16] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
                </div>
              </div>
            </>
          )}

          {role === 'referee' && (
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Officiating Tier</label>
                <select value={badgeLevel} onChange={(e) => setBadgeLevel(e.target.value as any)} className="w-full bg-[#090D16] border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white">
                  <option value="Grassroots / Uncertified">Grassroots / Local</option>
                  <option value="County">FKF County</option>
                  <option value="National">FKF National</option>
                  <option value="FIFA">FIFA Badge</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Years Active</label>
                <input type="number" min={0} max={50} required value={yearsExp} onChange={(e) => setYearsExp(Number(e.target.value))} className="w-full bg-[#090D16] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
              </div>
            </div>
          )}

          {role === 'team' && (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Home Ground</label>
                  <input type="text" required placeholder="" value={homeGround} onChange={(e) => setHomeGround(e.target.value)} className="w-full bg-[#090D16] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Lead Official Name</label>
                  <input type="text" required placeholder="Coach / Manager" value={officialName} onChange={(e) => setOfficialName(e.target.value)} className="w-full bg-[#090D16] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-300">
                <input type="checkbox" checked={isRegisteredClub} onChange={(e) => setIsRegisteredClub(e.target.checked)} className="accent-emerald-500" />
                Formally registered with FKF / Sports Registrar
              </label>
            </>
          )}

          <label className="flex items-start gap-2 text-[11px] text-slate-400 leading-snug pt-1">
            <input type="checkbox" required checked={consentGranted} onChange={(e) => setConsentGranted(e.target.checked)} className="mt-0.5 accent-emerald-500" />
            <span>I consent to storing and displaying this KFS scouting passport data in compliance with the Kenya Data Protection Act.</span>
          </label>

          {error && <p className="text-xs text-rose-400">{error}</p>}

          <button type="submit" disabled={saving} className="w-full flex items-center justify-center gap-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold uppercase tracking-wider py-3 rounded-xl text-xs shadow-lg shadow-emerald-500/20">
            <CheckCircle2 className="w-4 h-4" />
            {saving ? 'Creating Passport...' : `Create ${role} passport`}
          </button>
        </form>
      </div>
    </div>
  );
};
