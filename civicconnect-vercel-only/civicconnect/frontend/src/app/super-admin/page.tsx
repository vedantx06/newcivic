
'use client';

import { useEffect, useState } from 'react';
import Home from '../page';
import { supabase } from '@/lib/supabase';
import { api } from '@/lib/api';

export default function SuperAdminPage() {
  const [access, setAccess] = useState<
    'checking' | 'login' | 'allowed' | 'denied'
  >('checking');

  useEffect(() => {
    let active = true;

    async function verifyUser(session: any) {
      if (!session) {
        if (active) setAccess('login');
        return;
      }

      if (active) setAccess('checking');

      try {
        const result = await api<{ profile: { role: string } }>('/me');

        if (active) {
          setAccess(
            result.profile.role === 'super_admin'
              ? 'allowed'
              : 'denied'
          );
        }
      } catch {
        if (active) setAccess('denied');
      }
    }

    supabase.auth.getSession().then(({ data }) => {
      verifyUser(data.session);
    });

    const { data: { subscription } } =
      supabase.auth.onAuthStateChange((_event, session) => {
        void verifyUser(session);
      });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  if (access === 'checking') {
    return <main className="min-h-screen grid place-items-center">
      Verifying administrator access...
    </main>;
  }

  if (access === 'denied') {
    return <main className="min-h-screen grid place-items-center p-6">
      <div className="panel p-8 text-center max-w-md">
        <h1 className="text-2xl font-bold">Access denied</h1>
        <p className="mt-3 text-slate-500">
          This portal is only available to Super Admin accounts.
        </p>
        <a href="/" className="btn btn-primary inline-block mt-5">
          Return to main portal
        </a>
      </div>
    </main>;
  }

  return <Home />;
}
