'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useApp, type BibleStudent, type ReportEntry } from '@/context/AppContext';
import WrapExperience from './_components/WrapExperience';
import { availableYears, computeWrap, type SentMonth } from './_lib/computeWrap';
import { dropDeletedStudents } from '@/lib/reportTotals';
import { decryptReport, decryptTotals } from '@/lib/encryption';
import { DEMO_PROFILE, DEMO_STUDENTS, demoReports } from './_lib/demoData';
import styles from './wrap.module.css';

interface WrapData {
  reports: ReportEntry[];
  sent: SentMonth[];
  students: Pick<BibleStudent, 'id' | 'name'>[];
}

function WrapLoading({ message = 'Wrapping up your year…' }: { message?: string }) {
  return (
    <div className={styles.loading}>
      <span className={styles.loadingDisc} />
      <p>{message}</p>
    </div>
  );
}

function WrapRoute() {
  const params = useSearchParams();
  const router = useRouter();
  const demo = params.get('demo') === '1';
  const { user, fbUser, isInitialized } = useApp();
  const [data, setData] = useState<WrapData | null>(null);
  const [error, setError] = useState('');
  // The wrap looks back on the year that is ending: in January it still shows last year.
  const now = new Date();
  const thisYear = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
  const [year, setYear] = useState<number | null>(() => Number(params.get('year')) || null);

  useEffect(() => {
    if (isInitialized && !fbUser && !demo) router.replace('/login');
  }, [isInitialized, fbUser, demo, router]);

  // One snapshot of everything the wrap needs. A wrap is a look back, so it does not need live updates.
  useEffect(() => {
    let cancelled = false;
    if (demo) {
      setData({ reports: [thisYear, thisYear - 1].flatMap(demoReports), sent: [], students: DEMO_STUDENTS });
      return;
    }
    if (!fbUser) return;
    const mine = (name: string) => query(collection(db, name), where('userId', '==', fbUser.uid));
    Promise.all([getDocs(mine('reports')), getDocs(mine('sent_reports')), getDocs(mine('bible_students'))])
      .then(([reports, sent, students]) => {
        if (cancelled) return;
        // Students who have been deleted are left out, so the wrap matches the reports page.
        const known = new Set(students.docs.map(d => d.id));
        setData({
          reports: reports.docs.map(d => {
            const r = decryptReport({ id: d.id, ...d.data() }, fbUser.uid);
            const cleaned = dropDeletedStudents(r.studentStudyCounts, known);
            return cleaned ? { ...r, studentStudyCounts: cleaned.counts, bibleStudies: cleaned.studied } : r;
          }),
          sent: sent.docs
            .map(d => {
              const s = d.data();
              return { ...s, totals: decryptTotals(s.totals, fbUser.uid) } as SentMonth;
            })
            .filter(s => typeof s.month === 'string')
            .map(s => {
              const cleaned = s.totals ? dropDeletedStudents(s.totals.studentStudyCounts, known) : null;
              if (!cleaned || !s.totals) return s;
              const bibleStudies = Math.max(cleaned.studied, (Number(s.totals.bibleStudies) || 0) - cleaned.removed);
              return { ...s, totals: { ...s.totals, studentStudyCounts: cleaned.counts, bibleStudies } };
            }),
          students: students.docs.map(d => ({ id: d.id, name: String(d.data().name || '') })),
        });
      })
      .catch(err => {
        console.error('Wrap: could not load reports', err);
        if (!cancelled) setError('We could not load your reports. Check your connection and try again.');
      });
    return () => {
      cancelled = true;
    };
  }, [demo, fbUser, thisYear]);

  const years = useMemo(() => (data ? availableYears(data.reports, data.sent) : []), [data]);
  const selectedYear = year ?? (years.includes(thisYear) ? thisYear : years[0] ?? thisYear);

  const stats = useMemo(() => {
    if (!data) return null;
    const profile = demo ? DEMO_PROFILE : { name: user?.name, role: user?.role };
    return computeWrap({ year: selectedYear, ...profile, ...data });
  }, [data, demo, user?.name, user?.role, selectedYear]);

  if (error) return <WrapLoading message={error} />;
  if (!stats || (!demo && !user)) return <WrapLoading />;

  return (
    <WrapExperience
      key={`${selectedYear}-${demo}`}
      stats={stats}
      years={years}
      demo={demo}
      onYearChange={setYear}
    />
  );
}

export default function WrapPage() {
  return (
    <Suspense fallback={<WrapLoading />}>
      <WrapRoute />
    </Suspense>
  );
}
