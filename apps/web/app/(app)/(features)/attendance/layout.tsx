import type { Metadata } from 'next';

export const metadata: Metadata = { title: { default: 'Attendance', template: '%s · Attendance · KYA KARU?' } };

export default function AttendanceLayout({ children }: { children: React.ReactNode }) {
  return children;
}
