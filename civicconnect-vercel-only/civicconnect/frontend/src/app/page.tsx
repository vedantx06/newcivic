
'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { api } from '@/lib/api';
import {
  ShieldCheck,
  Landmark,
  ClipboardList,
  FilePlus2,
  LogOut,
  Search,
  Bell,
  ArrowUpRight,
  Clock3,
  CheckCircle2,
  AlertCircle,
  Users,
  BarChart3,
  RefreshCw,
  Camera,
  Paperclip,
  X
} from 'lucide-react';

type Profile = {
  id: string;
  full_name: string;
  email: string;
  role: 'citizen' | 'officer' | 'super_admin';
  department_id?: string | null;
};


type Complaint = {
  id: string;
  complaint_number: string;
  title: string;
  description: string;
  status: string;
  priority: string;
  location?: string;
  created_at: string;
  citizen_id: string;
  assigned_officer_id?: string | null;
};

type ComplaintHistory = {
  id: string;
  old_status: string | null;
  new_status: string;
  note: string | null;
  created_at: string;
  actor_id?: string | null;
};

type ComplaintAttachment = {
  id: string;
  original_filename: string;
  content_type: string;
  signed_url: string | null;
};

type ComplaintTracking = {
  complaint: Complaint;
  history: ComplaintHistory[];
  attachments: ComplaintAttachment[];
};


const statuses: Record<string, string> = {
  submitted: 'Submitted',
  under_review: 'Under review',
  assigned: 'Assigned',
  in_progress: 'In progress',
  resolved: 'Resolved',
  rejected: 'Rejected'
};

const badge: Record<string, string> = {
  submitted: 'bg-blue-50 text-blue-700',
  under_review: 'bg-amber-50 text-amber-700',
  assigned: 'bg-violet-50 text-violet-700',
  in_progress: 'bg-cyan-50 text-cyan-700',
  resolved: 'bg-emerald-50 text-emerald-700',
  rejected: 'bg-rose-50 text-rose-700'
};

export default function Home() {
  const [session, setSession] = useState<any>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [officers, setOfficers] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [search, setSearch] = useState('');
  const [form, setForm] = useState({
    title: '',
    description: '',
    location: '',
    priority: 'normal'
  });
  const [attachments, setAttachments] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [assignments, setAssignments] = useState<Record<string, string>>({});
  const [report, setReport] = useState<any>(null);
  
const [trackingData, setTrackingData] =
  useState<ComplaintTracking | null>(null);

const [trackingLoading, setTrackingLoading] = useState(false);
const [trackingError, setTrackingError] = useState('');

  const [messageDrafts, setMessageDrafts] = useState<Record<string, string>>({});
const [sendingMessageId, setSendingMessageId] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session) {
      load();
    } else {
      setProfile(null);
      setComplaints([]);
    }
  }, [session]);

  async function load() {
    setBusy(true);
    setError('');

    try {
      const me = await api<{ profile: Profile }>('/me');
      setProfile(me.profile);

      const list = await api<{ complaints: Complaint[] }>('/complaints');
      setComplaints(list.complaints);

      if (me.profile.role === 'super_admin') {
        const [overview, staff, rep] = await Promise.all([
          api<any>('/admin/overview'),
          api<any>('/admin/officers'),
          api<any>('/admin/reports')
        ]);

        setStats(overview.stats);
        setOfficers(staff.officers);
        setReport(rep);
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function googleLogin() {
    setBusy(true);
    setError('');

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin
      }
    });

    if (error) {
      setError(error.message);
      setBusy(false);
    }
  }

  // --------------------------------------------------
  // USE MY CURRENT LOCATION - BROWSER GPS
  // No Google Maps billing required
  // --------------------------------------------------

  async function useMyLocation() {
    if (!navigator.geolocation) {
      setError('Location is not supported by this browser.');
      return;
    }

    setLocating(true);
    setError('');
    setMessage('');

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const latitude = pos.coords.latitude.toFixed(6);
        const longitude = pos.coords.longitude.toFixed(6);

        const coordinates = `Latitude: ${latitude}, Longitude: ${longitude}`;

        setForm(old => ({
          ...old,
          location: coordinates
        }));

        setMessage(
          'Current location detected. Please review or edit the location before submitting.'
        );

        setLocating(false);
      },
      (err) => {
        let errorMessage = 'Unable to detect your location.';

        if (err.code === 1) {
          errorMessage =
            'Location permission was denied. Please allow location access in your browser.';
        } else if (err.code === 2) {
          errorMessage =
            'Your current location is unavailable. Please try again.';
        } else if (err.code === 3) {
          errorMessage =
            'Location request timed out. Please try again.';
        }

        setError(errorMessage);
        setLocating(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0
      }
    );
  }

  async function getAiSuggestion() {
    setBusy(true);
    setError('');
    setMessage('');

    try {
      const result = await api<{ suggestion: any }>('/ai/complaint-assist', {
        method: 'POST',
        body: JSON.stringify({
          description: form.description
        })
      });

      setForm(old => ({
        ...old,
        title: result.suggestion.suggested_title || old.title,
        description:
          result.suggestion.concise_summary || old.description,
        priority: result.suggestion.urgency || old.priority
      }));

      setMessage(
        'AI suggestions added. Please review and edit before submitting.'
      );
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function authenticate(e: React.FormEvent) {
    e.preventDefault();

    setBusy(true);
    setError('');
    setMessage('');

    try {
      if (mode === 'register') {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: name
            }
          }
        });

        if (error) throw error;

        setMessage(
          'Account created. If email confirmation is enabled, check your inbox to verify your address.'
        );
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password
        });

        if (error) throw error;
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  // --------------------------------------------------
  // ATTACHMENTS
  // --------------------------------------------------

  function addAttachments(files: FileList | null) {
    if (!files) return;

    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
      'video/mp4',
      'video/webm',
      'application/pdf'
    ];

    const newFiles = Array.from(files);
    const currentFiles = [...attachments];

    for (const file of newFiles) {
      if (currentFiles.length >= 5) {
        setError('You can upload a maximum of 5 files.');
        break;
      }

      if (!allowedTypes.includes(file.type)) {
        setError(`File type not allowed: ${file.name}`);
        continue;
      }

      if (file.size > 10 * 1024 * 1024) {
        setError(`${file.name} exceeds the 10 MB limit.`);
        continue;
      }

      currentFiles.push(file);
    }

    setAttachments(currentFiles);
  }

  function removeAttachment(index: number) {
    setAttachments(previous =>
      previous.filter((_, i) => i !== index)
    );
  }

  // --------------------------------------------------
  // SUBMIT COMPLAINT
  // --------------------------------------------------

  async function submitComplaint(e: React.FormEvent) {
    e.preventDefault();

    setSubmitting(true);
    setBusy(true);
    setUploading(false);
    setError('');
    setMessage('');

    const uploadedPaths: string[] = [];

    try {
      // STEP 1: Register the complaint first

      const result = await api<{ complaint: Complaint }>('/complaints', {
        method: 'POST',
        body: JSON.stringify(form)
      });

      const complaintId = result.complaint.id;

      // STEP 2: Upload attachments, if any

      if (attachments.length > 0) {
        setUploading(true);

        const sessionResult = await supabase.auth.getSession();
        const currentSession = sessionResult.data.session;

        if (!currentSession) {
          throw new Error(
            'Please log in again before uploading attachments.'
          );
        }

        const attachmentRecords = [];

        for (const file of attachments) {
          const extension = file.name.split('.').pop() || 'file';

          const filePath = `${currentSession.user.id}/${complaintId}/${crypto.randomUUID()}.${extension}`;

          const { error: uploadError } = await supabase.storage
            .from('complaint-evidence')
            .upload(filePath, file, {
              contentType: file.type,
              upsert: false
            });

          if (uploadError) {
            throw uploadError;
          }

          uploadedPaths.push(filePath);

          attachmentRecords.push({
            file_name: file.name,
            file_path: filePath,
            file_type: file.type,
            file_size: file.size
          });
        }

        // STEP 3: Save attachment information in backend

        await api(`/complaints/${complaintId}/attachments`, {
          method: 'POST',
          body: JSON.stringify({
            attachments: attachmentRecords
          })
        });
      }

      // STEP 4: Show success and reset form

      setMessage(
        `Complaint registered successfully. Tracking ID: ${result.complaint.complaint_number}`
      );

      setForm({
        title: '',
        description: '',
        location: '',
        priority: 'normal'
      });

      setAttachments([]);

      await load();

    } catch (e: any) {
      // STEP 5: Clean up uploaded files if an upload/metadata step fails

      if (uploadedPaths.length > 0) {
        await supabase.storage
          .from('complaint-evidence')
          .remove(uploadedPaths);
      }

      setError(
        e.message ||
        'Something went wrong while submitting your complaint.'
      );

    } finally {
      setSubmitting(false);
      setBusy(false);
      setUploading(false);
    }
  }

  
async function trackComplaint(id: string) {
  setTrackingLoading(true);
  setTrackingError('');
  setTrackingData(null);

  try {
    const result = await api<ComplaintTracking>(
      `/complaints/${id}`
    );

    setTrackingData(result);

  } catch (e: any) {
    setTrackingError(
      e.message || 'Could not load complaint details.'
    );
  } finally {
    setTrackingLoading(false);
  }
}

  async function changeStatus(id: string, status: string) {
    setBusy(true);
    setError('');

    try {
      await api(`/complaints/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      });

      setMessage('Complaint status updated.');
      await load();

    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }


async function sendComplaintMessage(id: string) {
  const note = (messageDrafts[id] || '').trim();

  if (!note) {
    setError('Please enter a message.');
    return;
  }

  setSendingMessageId(id);
  setError('');
  setMessage('');

  try {
    await api(`/complaints/${id}/messages`, {
      method: 'POST',
      body: JSON.stringify({ note })
    });

    setMessage('Update sent to the citizen.');

    setMessageDrafts(prev => ({
      ...prev,
      [id]: ''
    }));
  } catch (e: any) {
    setError(e.message || 'Could not send update.');
  } finally {
    setSendingMessageId(null);
  }
}

  
  async function assign(id: string) {
    const officer_id = assignments[id];

    if (!officer_id) return;

    setBusy(true);
    setError('');

    try {
      await api(`/admin/complaints/${id}/assign`, {
        method: 'POST',
        body: JSON.stringify({ officer_id })
      });

      setMessage('Complaint assigned successfully.');
      await load();

    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    await supabase.auth.signOut();
    setMessage('You have been signed out.');
  }

  const filtered = useMemo(
    () =>
      complaints.filter(c =>
        `${c.title} ${c.complaint_number} ${c.status}`
          .toLowerCase()
          .includes(search.toLowerCase())
      ),
    [complaints, search]
  );

  // --------------------------------------------------
  // LOGIN / REGISTER SCREEN
  // --------------------------------------------------

  if (!session) {
    return (
      <main className="min-h-screen grid lg:grid-cols-2 bg-white">
        <section
          className="hidden lg:flex flex-col justify-between p-14 text-white relative overflow-hidden"
          style={{
            background:
              'linear-gradient(145deg,#102A43,#173F69 60%,#2457C5)'
          }}
        >
          <div className="absolute -right-32 -bottom-32 w-96 h-96 rounded-full border border-white/10" />
          <div className="absolute right-20 bottom-20 w-64 h-64 rounded-full border border-white/10" />

          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-white/15 grid place-items-center">
              <Landmark />
            </div>
            <div>
              <div className="font-extrabold text-xl">CivicConnect</div>
              <div className="text-xs text-blue-100">PUBLIC SERVICE PORTAL</div>
            </div>
          </div>

          <div className="max-w-xl relative">
            <div className="text-sm uppercase tracking-[.22em] text-blue-200 mb-5">
              Your voice. Our responsibility.
            </div>

            <h1 className="text-5xl font-extrabold leading-tight">
              A better way to make your community heard.
            </h1>

            <p className="text-blue-100 text-lg mt-6 leading-8">
              Register concerns, follow every update, and help build a more responsive public service.
            </p>

            <div className="flex gap-6 mt-10 text-sm text-blue-100">
              <span className="flex items-center gap-2">
                <ShieldCheck size={17} /> Secure access
              </span>
              <span className="flex items-center gap-2">
                <ClipboardList size={17} /> Trackable requests
              </span>
            </div>
          </div>

          <div className="text-xs text-blue-200">
            CivicConnect · Transparent services, stronger communities
          </div>
        </section>

        <section className="flex items-center justify-center p-6 sm:p-12 bg-mist">
          <form
            onSubmit={authenticate}
            className="panel w-full max-w-md p-8 sm:p-10"
          >
            <div className="lg:hidden flex items-center gap-2 mb-8 text-navy font-extrabold text-xl">
              <Landmark /> CivicConnect
            </div>

            <div className="text-sm font-bold text-brand uppercase tracking-widest">
              Welcome {mode === 'login' ? 'back' : 'aboard'}
            </div>

            <h2 className="text-3xl font-extrabold mt-2">
              {mode === 'login'
                ? 'Sign in to your account'
                : 'Create your account'}
            </h2>

            <p className="muted mt-2 mb-8">
              {mode === 'login'
                ? 'Access your complaints and service updates.'
                : 'Join the citizen service platform.'}
            </p>

            {mode === 'register' && (
              <label className="block text-sm font-semibold mb-4">
                Full name
                <input
                  className="field mt-2"
                  required
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="Your full name"
                />
              </label>
            )}

            <label className="block text-sm font-semibold mb-4">
              Email address
              <input
                className="field mt-2"
                type="email"
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </label>

            <label className="block text-sm font-semibold mb-6">
              Password
              <input
                className="field mt-2"
                type="password"
                minLength={8}
                required
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="At least 8 characters"
              />
            </label>

            {error && (
              <div className="rounded-xl bg-rose-50 text-rose-700 p-3 text-sm mb-4">
                {error}
              </div>
            )}

            {message && (
              <div className="rounded-xl bg-emerald-50 text-emerald-700 p-3 text-sm mb-4">
                {message}
              </div>
            )}

            <button
              disabled={busy}
              className="btn btn-primary w-full py-3"
            >
              {busy
                ? 'Please wait…'
                : mode === 'login'
                  ? 'Sign in'
                  : 'Create account'}
              <ArrowUpRight size={17} />
            </button>

            <div className="relative my-5 text-center">
              <span className="bg-white px-3 text-xs text-slate-400 relative z-10">
                OR CONTINUE WITH
              </span>
              <div className="absolute top-1/2 left-0 right-0 border-t border-slate-200" />
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={googleLogin}
              className="btn btn-quiet w-full py-3"
            >
              Continue with Google
            </button>

            <p className="text-sm text-center muted mt-6">
              {mode === 'login'
                ? 'New to CivicConnect?'
                : 'Already registered?'}
              {' '}
              <button
                type="button"
                className="text-brand font-bold"
                onClick={() => {
                  setMode(mode === 'login' ? 'register' : 'login');
                  setError('');
                  setMessage('');
                }}
              >
                {mode === 'login' ? 'Create an account' : 'Sign in'}
              </button>
            </p>

            <p className="text-xs text-center text-slate-400 mt-8">
              By continuing, you agree to use this service responsibly.
            </p>
          </form>
        </section>
      </main>
    );
  }

  const isAdmin = profile?.role === 'super_admin';
  const isOfficer = profile?.role === 'officer';

  // --------------------------------------------------
  // MAIN DASHBOARD
  // --------------------------------------------------

  return (
    <main className="min-h-screen">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-5 lg:px-8 h-18 min-h-[72px] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-navy text-white grid place-items-center">
              <Landmark size={20} />
            </div>

            <div>
              <div className="font-extrabold text-lg text-navy">
                CivicConnect
              </div>
              <div className="text-[10px] tracking-[.18em] text-slate-400 font-bold">
                CITIZEN SERVICES
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden sm:block text-sm text-slate-500">
              {profile?.full_name} ·{' '}
              <b className="text-navy">
                {profile?.role?.replace('_', ' ')}
              </b>
            </span>

            <button
              onClick={load}
              className="btn btn-quiet !p-2"
              title="Refresh"
            >
              <RefreshCw size={17} />
            </button>

            <button
              onClick={logout}
              className="btn btn-quiet !p-2"
              title="Sign out"
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-5 lg:px-8 py-9">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <div className="text-xs uppercase tracking-[.2em] text-brand font-bold mb-2">
              {isAdmin
                ? 'SYSTEM OVERVIEW'
                : isOfficer
                  ? 'OFFICER WORKSPACE'
                  : 'CITIZEN PORTAL'}
            </div>

            <h1 className="text-3xl sm:text-4xl font-extrabold">
              {isAdmin
                ? 'Command centre'
                : isOfficer
                  ? 'Assigned complaints'
                  : `Hello, ${profile?.full_name?.split(' ')[0] || 'there'}`}
            </h1>

            <p className="muted mt-2">
              {isAdmin
                ? 'Monitor service delivery and manage incoming complaints.'
                : isOfficer
                  ? 'Review assigned cases and keep citizens informed.'
                  : 'Submit a concern or follow the progress of your requests.'}
            </p>
          </div>

          <div className="text-xs text-slate-400 flex items-center gap-2">
            <span className="w-2 h-2 bg-emerald-500 rounded-full" />
            Secure session active
          </div>
        </div>

        {(error || message) && (
          <div
            className={`mb-6 p-4 rounded-xl text-sm ${
              error
                ? 'bg-rose-50 text-rose-700'
                : 'bg-emerald-50 text-emerald-700'
            }`}
          >
            {error || message}
          </div>
        )}

        {isAdmin && stats && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            {[
              ['Total complaints', stats.total, ClipboardList],
              ['Pending', stats.pending, Clock3],
              ['In progress', stats.in_progress, AlertCircle],
              ['Resolved', stats.resolved, CheckCircle2],
              ['Rejected', stats.rejected, X],
              ['Urgent priority', stats.urgent, AlertCircle],
              ['High priority', stats.high, AlertCircle],
              ['Normal priority', stats.normal, ClipboardList],
              ['Low priority', stats.low, Clock3]
            ].map(([label, value, Icon]: any) => (
              <div className="panel p-5" key={label}>
                <div className="flex justify-between text-slate-500 text-sm">
                  <span>{label}</span>
                  <Icon size={18} />
                </div>

                <div className="text-3xl font-extrabold mt-3">
                  {value ?? 0}
                </div>

                <div className="text-xs text-slate-400 mt-1">
                  Live database count
                </div>
              </div>
            ))}
          </div>
        )}

        <div
          className={`grid gap-6 ${
            !isOfficer && !isAdmin
              ? 'lg:grid-cols-[.85fr_1.5fr]'
              : ''
          }`}
        >
          {!isOfficer && !isAdmin && (
            <section className="panel p-6 h-fit">
              <div className="flex items-center gap-3 mb-5">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-brand grid place-items-center">
                  <FilePlus2 />
                </div>

                <div>
                  <h2 className="font-extrabold text-xl">
                    New complaint
                  </h2>
                  <p className="text-xs muted">
                    Tell us what needs attention
                  </p>
                </div>
              </div>

              <form onSubmit={submitComplaint} className="space-y-4">
                <label className="block text-sm font-semibold">
                  Complaint title
                  <input
                    className="field mt-2"
                    required
                    minLength={5}
                    value={form.title}
                    onChange={e =>
                      setForm({
                        ...form,
                        title: e.target.value
                      })
                    }
                    placeholder="Briefly describe the issue"
                  />
                </label>

                <label className="block text-sm font-semibold">
                  Details
                  <textarea
                    className="field mt-2 min-h-28"
                    required
                    minLength={20}
                    value={form.description}
                    onChange={e =>
                      setForm({
                        ...form,
                        description: e.target.value
                      })
                    }
                    placeholder="Include relevant details (at least 20 characters)"
                  />
                </label>

                <button
                  type="button"
                  disabled={busy || form.description.length < 20}
                  onClick={getAiSuggestion}
                  className="btn btn-quiet w-full text-sm"
                >
                  ✦ Improve with Gemini AI
                </button>

                {/* LOCATION INPUT */}

                <label className="block text-sm font-semibold">
                  Location
                  <input
                    className="field mt-2"
                    value={form.location}
                    onChange={e =>
                      setForm({
                        ...form,
                        location: e.target.value
                      })
                    }
                    placeholder="Area, street, landmark or detected coordinates"
                  />
                </label>

                {/* CURRENT LOCATION BUTTON */}

                <button
                  type="button"
                  disabled={locating}
                  onClick={useMyLocation}
                  className="btn btn-quiet w-full text-sm"
                >
                  {locating
                    ? 'Detecting Location...'
                    : 'Use My Current Location'}
                </button>

                {/* CAMERA AND ATTACHMENT UPLOAD */}

                <div className="space-y-3 mt-4">
                  <label className="block text-sm font-semibold">
                    Attach Photos, Videos or Documents
                  </label>

                  <div>
                    <label className="btn btn-quiet w-full text-sm flex items-center justify-center gap-2 cursor-pointer">
                      <Camera size={18} />
                      Take a Photo

                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        className="hidden"
                        disabled={busy}
                        onChange={e => {
                          addAttachments(e.target.files);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>

                  <div>
                    <label className="btn btn-quiet w-full text-sm flex items-center justify-center gap-2 cursor-pointer">
                      <Paperclip size={18} />
                      Choose Photos, Videos or PDFs

                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,application/pdf"
                        multiple
                        className="hidden"
                        disabled={busy}
                        onChange={e => {
                          addAttachments(e.target.files);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>

                  {attachments.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-sm font-medium">
                        Selected files ({attachments.length}/5)
                      </p>

                      {attachments.map((file, index) => (
                        <div
                          key={`${file.name}-${index}`}
                          className="flex items-center justify-between gap-3 rounded-lg border p-3 text-sm"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium">
                              {file.name}
                            </p>

                            <p className="text-xs opacity-70">
                              {(file.size / (1024 * 1024)).toFixed(2)} MB
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => removeAttachment(index)}
                            disabled={busy}
                            className="text-red-500"
                            aria-label={`Remove ${file.name}`}
                          >
                            <X size={18} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <p className="text-xs opacity-70">
                    Maximum 5 files. Each file must be 10 MB or smaller.
                    Accepted formats: JPG, PNG, WEBP, MP4, WEBM and PDF.
                  </p>
                </div>

                <label className="block text-sm font-semibold">
                  Priority
                  <select
                    className="field mt-2"
                    value={form.priority}
                    onChange={e =>
                      setForm({
                        ...form,
                        priority: e.target.value
                      })
                    }
                  >
                    <option value="low">Low</option>
                    <option value="normal">Normal</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </label>

                {/* SUBMIT BUTTON */}

                <button
                  type="submit"
                  disabled={submitting || busy}
                  className={`btn btn-primary w-full ${
                    submitting
                      ? 'opacity-60 cursor-not-allowed'
                      : ''
                  }`}
                >
                  {submitting ? 'Submitting...' : 'Submit complaint'}
                  <ArrowUpRight size={16} />
                </button>
              </form>
            </section>
          )}

          {/* COMPLAINT LIST */}

          <section className="panel p-6 min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div>
                <h2 className="text-xl font-extrabold">
                  {isAdmin
                    ? 'All complaints'
                    : isOfficer
                      ? 'Your assigned cases'
                      : 'Your complaints'}
                </h2>

                <p className="text-xs muted mt-1">
                  {filtered.length} record(s) from the database
                </p>
              </div>

              <div className="relative">
                <Search
                  className="absolute left-3 top-3 text-slate-400"
                  size={16}
                />

                <input
                  className="field !pl-9 !py-2.5 sm:w-56"
                  placeholder="Search complaints…"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                />
              </div>
            </div>

            {busy && !complaints.length ? (
              <div className="py-12 text-center muted">
                Loading records…
              </div>
            ) : filtered.length === 0 ? (
              <div className="py-14 text-center">
                <ClipboardList
                  className="mx-auto text-slate-300"
                  size={34}
                />

                <p className="font-bold mt-3">
                  No complaints found
                </p>

                <p className="text-sm muted mt-1">
                  New records will appear here.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filtered.map(c => (
                  <article
                    key={c.id}
                    className="border border-slate-100 rounded-xl p-4 hover:border-blue-100 transition"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-2">
                          <span className="text-xs font-bold text-brand">
                            {c.complaint_number}
                          </span>

                          <span
                            className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                              badge[c.status] ||
                              'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {statuses[c.status] || c.status}
                          </span>

                          <span className="text-[11px] text-slate-400 uppercase">
                            {c.priority}
                          </span>
                        </div>

                        <h3 className="font-bold text-[15px]">
                          {c.title}
                        </h3>

                        <p className="text-sm muted mt-1 line-clamp-2">
                          {c.description}
                        </p>

                        <p className="text-xs text-slate-400 mt-3">
                          {c.location || 'Location not provided'} ·{' '}
                          {new Date(c.created_at).toLocaleDateString()}
                        </p>
                      </div>

                      {(isOfficer || isAdmin) && (
                        <div className="flex flex-col sm:min-w-44 gap-2">
                          {isAdmin && (
                            <>
                              <select
                                className="field !py-2 text-xs"
                                value={assignments[c.id] || ''}
                                onChange={e =>
                                  setAssignments({
                                    ...assignments,
                                    [c.id]: e.target.value
                                  })
                                }
                              >
                                <option value="">
                                  Assign officer…
                                </option>

                                {officers.map(o => (
                                  <option key={o.id} value={o.id}>
                                    {o.full_name || o.email}
                                  </option>
                                ))}
                              </select>

                              <button
                                className="btn btn-quiet !py-2 text-xs"
                                onClick={() => assign(c.id)}
                              >
                                Assign case
                              </button>
                            </>
                          )}

                          {isOfficer && (
                            <select
                              className="field !py-2 text-xs"
                              value={c.status}
                              onChange={e =>
                                changeStatus(c.id, e.target.value)
                              }
                            >
                              <option value="assigned">Assigned</option>
                              <option value="under_review">
                                Under review
                              </option>
                              <option value="in_progress">
                                In progress
                              </option>
                              <option value="resolved">Resolved</option>
                              <option value="rejected">Rejected</option>
                            </select>
                          )}
                        </div>
                      )}
                  
                    </div>

                   
                    {/* STAFF MESSAGE TO CITIZEN */}

                    {(isOfficer || isAdmin) && (
                      <div className="mt-4 border-t pt-4">
                        <label className="block text-sm font-bold mb-2">
                          Send update to citizen
                        </label>

                        <textarea
                          className="field min-h-24"
                          placeholder="Example: Your complaint has been inspected and the issue has been fixed."
                          maxLength={2000}
                          value={messageDrafts[c.id] || ''}
                          onChange={e =>
                            setMessageDrafts(prev => ({
                              ...prev,
                              [c.id]: e.target.value
                            }))
                          }
                        />

                        <button
                          type="button"
                          disabled={
                            !messageDrafts[c.id]?.trim() ||
                            sendingMessageId === c.id
                          }
                          onClick={() => sendComplaintMessage(c.id)}
                          className="btn btn-primary mt-3 w-full sm:w-auto"
                        >
                          {sendingMessageId === c.id
                            ? 'Sending...'
                            : 'Send Update'}
                        </button>
                      </div>
                    )}

                    {/* CITIZEN COMPLAINT TRACKING */}

                    {profile?.role === 'citizen' && (
                      <button
                        type="button"
                        onClick={() => trackComplaint(c.id)}
                        className="btn btn-quiet mt-4 w-full sm:w-auto"
                      >
                        Track Complaint
                        <ArrowUpRight size={16} />
                      </button>
                    )}

                  </article>

                ))}
              </div>
            )}
          </section>
        </div>

        {/* ADMIN REPORT */}

        {isAdmin && report && (
          <section className="panel p-6 mt-6">
            <div className="flex items-center gap-3 mb-4">
              <BarChart3 className="text-brand" />

              <div>
                <h2 className="font-extrabold text-xl">
                  Service delivery report
                </h2>

                <p className="text-xs muted">
                  Aggregated from live complaint records
                </p>
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              {Object.entries(report.by_status || {}).map(([k, v]: any) => (
                <div className="bg-mist rounded-xl p-4" key={k}>
                  <div className="text-xs muted">
                    {statuses[k] || k}
                  </div>

                  <div className="text-2xl font-extrabold mt-1">
                    {v}
                  </div>
                </div>
              ))}
            </div>

            <button
              className="btn btn-quiet mt-5"
              onClick={() => {
                const rows = [
                  ['Status', 'Count'],
                  ...Object.entries(report.by_status || {})
                ];

                const csv = rows.map(r => r.join(',')).join('\n');
                const a = document.createElement('a');

                a.href = URL.createObjectURL(
                  new Blob([csv], { type: 'text/csv' })
                );

                a.download = 'civicconnect-report.csv';
                a.click();

                URL.revokeObjectURL(a.href);
              }}
            >
              Export status report (CSV)
            </button>
          </section>
        )}

        <footer className="text-center text-xs text-slate-400 py-10">
          CivicConnect · Public service with transparency and accountability

          

{/* --------------------------------------------------
    COMPLAINT TRACKING POPUP
-------------------------------------------------- */}

{profile?.role === 'citizen' && (trackingLoading || trackingError || trackingData) && (
  <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
    <section className="panel bg-white w-full max-w-2xl max-h-[85vh] overflow-y-auto p-6">

      <div className="flex justify-between items-center mb-5">
        <h2 className="text-xl font-extrabold">
          Complaint Tracking
        </h2>

        <button
          type="button"
          onClick={() => {
            setTrackingData(null);
            setTrackingError('');
            setTrackingLoading(false);
          }}
          className="text-slate-500 hover:text-red-500"
        >
          <X size={24} />
        </button>
      </div>

      {trackingLoading && (
        <div className="text-center py-10">
          <RefreshCw className="animate-spin mx-auto mb-3" />
          Loading complaint tracking...
        </div>
      )}

      {trackingError && (
        <div className="bg-rose-50 text-rose-700 rounded-xl p-4">
          {trackingError}
        </div>
      )}

      {trackingData && (
        <>
          <div className="border-b pb-5 mb-5">
            <p className="text-xs muted">TRACKING ID</p>

            <h3 className="font-extrabold text-lg mt-1">
              {trackingData.complaint.complaint_number}
            </h3>

            <p className="font-semibold mt-2">
              {trackingData.complaint.title}
            </p>

            <span className={`inline-block mt-3 text-xs font-bold px-3 py-2 rounded-full ${
              badge[trackingData.complaint.status] || 'bg-slate-100 text-slate-700'
            }`}>
              {statuses[trackingData.complaint.status] || trackingData.complaint.status}
            </span>

            <p className="text-xs muted mt-3">
              Submitted: {new Date(trackingData.complaint.created_at).toLocaleString()}
            </p>
          </div>

          <h3 className="font-extrabold mb-4">
            Complaint Progress
          </h3>

          {trackingData.history.length === 0 ? (
            <p className="text-sm muted">
              No status history available yet.
            </p>
          ) : (
            <div className="space-y-5">
              {trackingData.history.map((item, index) => (
                <div key={item.id} className="flex gap-3">
                  <CheckCircle2 className="text-blue-600 shrink-0" size={21} />

                  <div>
                    <p className="font-bold text-sm">
                      {statuses[item.new_status] || item.new_status}
                    </p>

                    <p className="text-xs muted mt-1">
                      {new Date(item.created_at).toLocaleString()}
                    </p>

                    {item.note && (
                      <p className="text-sm mt-2">
                        {item.note}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {trackingData.attachments.length > 0 && (
            <div className="border-t mt-6 pt-5">
              <h3 className="font-extrabold mb-3">
                Complaint Evidence
              </h3>

              {trackingData.attachments.map(file => (
                <div key={file.id} className="flex justify-between items-center gap-3 bg-mist rounded-lg p-3 mb-2">
                  <span className="text-sm truncate">
                    {file.original_filename}
                  </span>

                  {file.signed_url ? (
                    <a
                      href={file.signed_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-blue-600 font-bold"
                    >
                      View
                    </a>
                  ) : (
                    <span className="text-xs muted">Unavailable</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      <button
        type="button"
        className="btn btn-quiet w-full mt-6"
        onClick={() => {
          setTrackingData(null);
          setTrackingError('');
        }}
      >
        Close
      </button>

    </section>
  </div>
)}

        </footer>
      </div>
    </main>
  );
}
