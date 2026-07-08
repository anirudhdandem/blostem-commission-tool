'use client';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

const NAV = [
  { href: '/', icon: '▦', label: 'Rate Card' },
  { href: '/versions', icon: '↺', label: 'Version History' },
  { href: '/analytics', icon: '◔', label: 'Issuer Analytics' },
  { href: '/partner-analytics', icon: '◑', label: 'Partner Analytics' },
  { href: '/overview', icon: '≣', label: 'Full Overview' },
];

export default function Shell({ children }) {
  const pathname = usePathname();
  const [email, setEmail] = useState('');

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => j && setEmail(j.email))
      .catch(() => {});
  }, []);

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = '/login';
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-logo">B</div>
          <div>
            <div className="brand-name">Blostem</div>
            <div className="brand-sub">Commission Tool</div>
          </div>
        </div>
        {NAV.map((n) => (
          <a key={n.href} href={n.href} className={`nav-link ${pathname === n.href ? 'active' : ''}`}>
            <span className="nav-icon">{n.icon}</span>
            {n.label}
          </a>
        ))}
        <div className="sidebar-footer">
          <div className="user-email">{email}</div>
          <button className="btn btn-sm" style={{ marginLeft: 10 }} onClick={logout}>Sign out</button>
        </div>
      </aside>
      <main className="main">{children}</main>
    </div>
  );
}
