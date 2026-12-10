import React, { useEffect, useState, useCallback } from 'react';
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  Activity,
  Users,
  CalendarClock,
  Wallet,
  MapPin,
  LifeBuoy,
  TrendingUp,
  ShieldAlert,
  Search,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  Moon,
  ChevronRight,
  ArrowRight,
  RotateCcw,
} from 'lucide-react';
import { supabase, isDemoMode, resetDemoDb } from '../../infrastructure/supabase/supabase';
import {
  INSTRUCTOR_SAFE_COLS,
  STUDENT_SAFE_COLS,
  STUDENT_PENDENT_COLS,
  maskCpf,
} from '../../infrastructure/services/adminQueries';
import './AdminLayout.css';

const ROUTE_META = [
  { path: '/today', label: 'Hoje', section: 'Operação' },
  { path: '/people', label: 'Pessoas & Validações', section: 'Operação' },
  { path: '/lessons', label: 'Aulas & Bypass', section: 'Operação' },
  { path: '/finance', label: 'Dinheiro & Split', section: 'Operação' },
  { path: '/market', label: 'Mercado & Zonas', section: 'Expansão' },
  { path: '/support', label: 'Suporte', section: 'Expansão' },
  { path: '/growth', label: 'Crescimento', section: 'Expansão' },
  { path: '/system', label: 'Sistema & Auditoria', section: 'Governança' },
];

export default function AdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();

  const [pendingTotal, setPendingTotal] = useState(0);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem('bp_admin_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('bp_admin_theme') || 'light';
    } catch {
      return 'light';
    }
  });

  const [cmdkOpen, setCmdkOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('bp_admin_theme', theme);
    } catch {
      // ignora
    }
  }, [theme]);

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('bp_admin_sidebar_collapsed', String(next));
      } catch {
        // ignora
      }
      return next;
    });
  }, []);

  const loadSidebarCounts = useCallback(async () => {
    try {
      const [instRes, stuPendRes] = await Promise.all([
        supabase
          .from('instructor')
          .select('id', { count: 'exact', head: true })
          .eq('is_blocked', true),
        supabase.from('student_pendent').select('id', { count: 'exact', head: true }),
      ]);
      setPendingTotal((instRes.count || 0) + (stuPendRes.count || 0));
    } catch {
      // ignora silenciosamente se falhar
    }
  }, []);

  useEffect(() => {
    loadSidebarCounts();
    const interval = setInterval(loadSidebarCounts, 25000);
    return () => clearInterval(interval);
  }, [loadSidebarCounts]);

  // Atalhos globais: Ctrl/Cmd + K (busca) e Ctrl/Cmd + B (recolher sidebar)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdkOpen((prev) => !prev);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        toggleSidebar();
      } else if (e.key === 'Escape' && cmdkOpen) {
        setCmdkOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cmdkOpen, toggleSidebar]);

  // Busca global ao digitar no Cmd+K
  useEffect(() => {
    if (!cmdkOpen || !searchQuery.trim()) {
      setSearchResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const q = searchQuery.trim().toLowerCase();
        const [instRes, stuPendRes, stuRes, vehRes, lesRes] = await Promise.all([
          supabase.from('instructor').select(INSTRUCTOR_SAFE_COLS).limit(40),
          supabase.from('student_pendent').select(STUDENT_PENDENT_COLS).limit(40),
          supabase.from('student').select(STUDENT_SAFE_COLS).limit(40),
          supabase.from('vehicle').select('*').limit(40),
          supabase.from('lesson').select('id, status, scheduled_date, total_price').limit(40),
        ]);

        const items = [];
        (instRes.data || []).forEach((i) => {
          const full = `${i.name || ''} ${i.last_name || ''} ${i.email || ''} ${i.phone || ''} ${i.cpf || ''}`.toLowerCase();
          if (full.includes(q) || String(i.id) === q) {
            items.push({
              type: 'Instrutor',
              id: i.id,
              title: `${i.name} ${i.last_name || ''}`.trim(),
              sub: `${i.email || '—'} · CPF ${maskCpf(i.cpf)}`,
              badge: i.is_blocked ? 'Pendente' : 'Ativo',
              path: `/people/instructor/${i.id}`,
            });
          }
        });

        (stuPendRes.data || []).forEach((sp) => {
          const full = `${sp.name || ''} ${sp.last_name || ''} ${sp.email || ''} ${sp.cpf || ''}`.toLowerCase();
          if (full.includes(q) || String(sp.id) === q) {
            items.push({
              type: 'Aluno Pendente',
              id: sp.id,
              title: `${sp.name} ${sp.last_name || ''}`.trim(),
              sub: `${sp.email || '—'} · CPF ${maskCpf(sp.cpf)}`,
              badge: sp.face_match_score != null ? `Face ${Number(sp.face_match_score).toFixed(0)}%` : 'Pendente',
              path: `/people?tab=pending_students&q=${encodeURIComponent(sp.name || '')}`,
            });
          }
        });

        (stuRes.data || []).forEach((s) => {
          const full = `${s.name || ''} ${s.last_name || ''} ${s.email || ''} ${s.phone || ''} ${s.cpf || ''}`.toLowerCase();
          if (full.includes(q) || String(s.id) === q) {
            items.push({
              type: 'Aluno',
              id: s.id,
              title: `${s.name} ${s.last_name || ''}`.trim(),
              sub: `${s.email || '—'} · CPF ${maskCpf(s.cpf)}`,
              badge: s.objective || 'Aluno',
              path: `/people?tab=students&q=${encodeURIComponent(s.name || '')}`,
            });
          }
        });

        (vehRes.data || []).forEach((v) => {
          const full = `${v.plate || ''} ${v.brand || ''} ${v.model || ''}`.toLowerCase();
          if (full.includes(q)) {
            items.push({
              type: 'Veículo',
              id: v.id,
              title: `${v.brand || ''} ${v.model || ''} (${v.plate || 'Sem placa'})`,
              sub: `Ano ${v.year || '—'} · Cat ${v.category || '—'}`,
              badge: v.is_active ? 'Ativo' : 'Inativo',
              path: `/people?tab=vehicles&q=${encodeURIComponent(v.plate || '')}`,
            });
          }
        });

        (lesRes.data || []).forEach((l) => {
          if (String(l.id).includes(q)) {
            items.push({
              type: 'Aula',
              id: l.id,
              title: `Aula #${l.id}`,
              sub: `Status: ${l.status || '—'}`,
              badge: l.status || 'Pending',
              path: `/lessons?q=${l.id}`,
            });
          }
        });

        setSearchResults(items.slice(0, 12));
      } finally {
        setSearching(false);
      }
    }, 180);

    return () => clearTimeout(timer);
  }, [searchQuery, cmdkOpen]);

  const currentRoute =
    ROUTE_META.find((r) => location.pathname.startsWith(r.path)) || ROUTE_META[0];
  const isInstructorReview = location.pathname.startsWith('/people/instructor/');

  return (
    <div className="admin-shell">
      <aside className={`admin-sidebar ${sidebarCollapsed ? 'collapsed' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-title">
            <span className="brand-mark">BP</span>
            {!sidebarCollapsed && <span>BePilot Admin</span>}
          </div>
          {!sidebarCollapsed && <span className="brand-env">RJ</span>}
        </div>

        <nav className="sidebar-nav" aria-label="Navegação principal do painel">
          <div className="nav-section">
            <div className="nav-section-label">Operação Diária</div>
            <NavLink
              to="/today"
              title="Hoje — Fila de Ação"
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            >
              <span className="nav-item-left">
                <Activity size={16} />
                {!sidebarCollapsed && <span>Hoje</span>}
              </span>
            </NavLink>

            <NavLink
              to="/people"
              title="Pessoas, Validações e Frota"
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            >
              <span className="nav-item-left">
                <Users size={16} />
                {!sidebarCollapsed && <span>Pessoas</span>}
              </span>
              {pendingTotal > 0 &&
                (sidebarCollapsed ? (
                  <span className="nav-badge-dot" title={`${pendingTotal} validações pendentes`} />
                ) : (
                  <span className="nav-badge warn" title="Instrutores + alunos aguardando validação">
                    {pendingTotal}
                  </span>
                ))}
            </NavLink>

            <NavLink
              to="/lessons"
              title="Torre de Aulas e Bypass"
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            >
              <span className="nav-item-left">
                <CalendarClock size={16} />
                {!sidebarCollapsed && <span>Aulas & Bypass</span>}
              </span>
            </NavLink>

            <NavLink
              to="/finance"
              title="Dinheiro, Custódia e Split"
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            >
              <span className="nav-item-left">
                <Wallet size={16} />
                {!sidebarCollapsed && <span>Dinheiro</span>}
              </span>
            </NavLink>
          </div>

          <div className="nav-section">
            <div className="nav-section-label">Expansão & Suporte</div>
            <NavLink
              to="/market"
              title="Mercado e Golden Zones"
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            >
              <span className="nav-item-left">
                <MapPin size={16} />
                {!sidebarCollapsed && <span>Mercado</span>}
              </span>
            </NavLink>

            <NavLink
              to="/support"
              title="Suporte e Ocorrências"
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            >
              <span className="nav-item-left">
                <LifeBuoy size={16} />
                {!sidebarCollapsed && <span>Suporte</span>}
              </span>
            </NavLink>

            <NavLink
              to="/growth"
              title="Crescimento e Ideias"
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            >
              <span className="nav-item-left">
                <TrendingUp size={16} />
                {!sidebarCollapsed && <span>Crescimento</span>}
              </span>
            </NavLink>
          </div>

          <div className="nav-section">
            <div className="nav-section-label">Governança</div>
            <NavLink
              to="/system"
              title="Sistema e Auditoria"
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            >
              <span className="nav-item-left">
                <ShieldAlert size={16} />
                {!sidebarCollapsed && <span>Sistema</span>}
              </span>
            </NavLink>
          </div>
        </nav>

        <div className="sidebar-footer">
          <div className="operator-pill" title="Operador: Fundador / Ops (role: owner)">
            <div className="operator-avatar">OP</div>
            {!sidebarCollapsed && (
              <div className="operator-meta">
                <span className="operator-name">Fundador / Ops</span>
                <span className="operator-role">role: owner</span>
              </div>
            )}
          </div>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              onClick={toggleSidebar}
              title={sidebarCollapsed ? 'Expandir menu (Ctrl+B)' : 'Recolher menu (Ctrl+B)'}
              aria-label="Alternar barra lateral"
            >
              {sidebarCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
            </button>

            <span className="topbar-divider" />

            <nav className="breadcrumb" aria-label="Localização atual">
              <span>{currentRoute.section}</span>
              <ChevronRight size={13} />
              <span className="breadcrumb-current">
                {isInstructorReview ? 'Revisão Documental' : currentRoute.label}
              </span>
            </nav>
          </div>

          <div className="topbar-right">
            {isDemoMode && (
              <>
                <span
                  className="badge badge-warn mono"
                  title="Ambiente de demonstração com dados fictícios isolados do banco real"
                >
                  <span className="status-dot" />
                  Sandbox Demo
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-xs"
                  onClick={() => {
                    resetDemoDb();
                    window.location.reload();
                  }}
                  title="Restaurar todos os dados fictícios ao estado inicial"
                >
                  <RotateCcw size={12} />
                  <span>Resetar Demo</span>
                </button>
              </>
            )}

            <button
              type="button"
              className="cmdk-trigger"
              onClick={() => setCmdkOpen(true)}
              title="Buscar instrutor, aluno, placa ou ID de aula (Ctrl+K)"
            >
              <span className="cmdk-left">
                <Search size={14} />
                <span>Buscar pessoa, placa ou #aula...</span>
              </span>
              <kbd className="cmdk-kbd">Ctrl K</kbd>
            </button>

            <span className="badge badge-primary mono" title="CPFs mascarados por padrão">
              <span className="status-dot" />
              LGPD Ativo
            </span>

            <button
              type="button"
              className="btn btn-secondary btn-icon"
              onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
              title={theme === 'light' ? 'Ativar modo escuro' : 'Ativar modo claro'}
              aria-label="Alternar tema claro e escuro"
            >
              {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
            </button>
          </div>
        </header>

        <main className="admin-viewport">
          <Outlet context={{ refreshSidebarCounts: loadSidebarCounts }} />
        </main>
      </div>

      {/* Command Palette Global (Cmd/Ctrl + K estilo shadcn-admin) */}
      {cmdkOpen && (
        <div className="cmdk-backdrop" onClick={() => setCmdkOpen(false)}>
          <div className="cmdk-modal" onClick={(e) => e.stopPropagation()}>
            <div className="cmdk-input-row">
              <Search size={16} color="var(--text-muted)" />
              <input
                type="text"
                autoFocus
                placeholder="Buscar instrutor, aluno pendente, placa, #aula ou ir para módulo..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-ghost btn-xs"
                onClick={() => setCmdkOpen(false)}
              >
                <X size={14} />
              </button>
            </div>

            <div className="cmdk-results">
              {!searchQuery.trim() ? (
                <div>
                  <div className="cmdk-group-title">Ir rapidamente para módulo</div>
                  {ROUTE_META.map((route) => (
                    <button
                      key={route.path}
                      type="button"
                      className="cmdk-item"
                      onClick={() => {
                        setCmdkOpen(false);
                        navigate(route.path);
                      }}
                    >
                      <div className="cmdk-item-title">
                        <ArrowRight size={13} color="var(--primary)" />
                        <span>{route.label}</span>
                      </div>
                      <span className="badge badge-neutral mono">{route.section}</span>
                    </button>
                  ))}
                </div>
              ) : searching ? (
                <div className="skeleton-stack">
                  <div className="skeleton-bar" style={{ width: '75%' }} />
                  <div className="skeleton-bar" style={{ width: '55%' }} />
                  <div className="skeleton-bar" style={{ width: '65%' }} />
                </div>
              ) : searchResults.length === 0 ? (
                <div className="state-box" style={{ padding: '24px' }}>
                  <span className="state-box-desc">
                    Nenhum registro encontrado para &ldquo;{searchQuery}&rdquo;.
                  </span>
                </div>
              ) : (
                <div>
                  <div className="cmdk-group-title">Resultados no Banco ({searchResults.length})</div>
                  {searchResults.map((item) => (
                    <button
                      key={`${item.type}-${item.id}`}
                      type="button"
                      className="cmdk-item"
                      onClick={() => {
                        setCmdkOpen(false);
                        setSearchQuery('');
                        navigate(item.path);
                      }}
                    >
                      <div>
                        <div className="cmdk-item-title">
                          <span className="badge badge-primary mono">{item.type}</span>
                          <span>{item.title}</span>
                        </div>
                        <div className="cmdk-item-sub">{item.sub}</div>
                      </div>
                      <span className="badge badge-neutral mono">{item.badge}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
