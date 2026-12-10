import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LifeBuoy, Bell, AlertTriangle, MessageSquare, RefreshCw } from 'lucide-react';
import { supabase } from '../../../infrastructure/supabase/supabase';
import {
  INSTRUCTOR_SAFE_COLS,
  STUDENT_SAFE_COLS,
  formatDateTime,
  normalizeCancelledBy,
} from '../../../infrastructure/services/adminQueries';

export default function SupportPage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('occurrences');
  const [occurrences, setOccurrences] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadSupportData = async () => {
    try {
      setLoading(true);
      const [lesRes, revRes, notifRes, instRes, stuRes] = await Promise.all([
        supabase.from('lesson').select('*').order('scheduled_date', { ascending: false }).limit(100),
        supabase.from('review').select('*'),
        supabase.from('notification').select('*').order('created_at', { ascending: false }).limit(80),
        supabase.from('instructor').select(INSTRUCTOR_SAFE_COLS),
        supabase.from('student').select(STUDENT_SAFE_COLS),
      ]);

      const instMap = new Map((instRes.data || []).map((i) => [i.id, i]));
      const stuMap = new Map((stuRes.data || []).map((s) => [s.id, s]));
      const revByLesson = new Map((revRes.data || []).map((r) => [r.lesson_id, r]));

      const occ = (lesRes.data || [])
        .filter((l) => {
          const rev = revByLesson.get(l.id);
          const lowStar =
            (rev && rev.rating <= 3) ||
            (l.instructor_stars !== null && l.instructor_stars <= 3) ||
            (l.student_stars !== null && l.student_stars <= 3);
          return ['Cancelled', 'NoShow'].includes(l.status) || lowStar;
        })
        .map((l) => {
          const inst = instMap.get(l.instructor_id);
          const stu = stuMap.get(l.student_id);
          const rev = revByLesson.get(l.id);
          return {
            ...l,
            instructorName: inst ? `${inst.name} ${inst.last_name || ''}`.trim() : `#${l.instructor_id}`,
            instructorPhone: inst?.phone || null,
            studentName: stu ? `${stu.name} ${stu.last_name || ''}`.trim() : `#${l.student_id}`,
            studentPhone: stu?.phone || null,
            cancelledByLabel: normalizeCancelledBy(l.cancelled_by),
            rating: rev?.rating ?? l.instructor_stars ?? null,
            comment: rev?.comment || l.student_feedback || l.cancelled_reason || '—',
          };
        });

      setOccurrences(occ);
      setNotifications(notifRes.data || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSupportData();
  }, []);

  return (
    <div className="op-page">
      <div className="op-page-header">
        <div>
          <h1 className="op-page-title">Suporte — Ocorrências de Aula, Disputas e Notificações</h1>
          <p className="op-page-subtitle">
            Atendimento operacional de cancelamentos, no-shows, avaliações baixas (&le;3★) e rastreio de entrega de alertas.
          </p>
        </div>
        <div className="op-header-actions">
          <button type="button" className="btn btn-secondary" onClick={loadSupportData}>
            <RefreshCw size={13} />
            <span>Atualizar</span>
          </button>
        </div>
      </div>

      {/* Estado Honesto para support_ticket */}
      <div
        className="surface-card"
        style={{ padding: '10px 16px', background: 'var(--bg-subtle)', borderLeft: '3px solid var(--primary)' }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 12 }}>
            <strong>Estado do Banco:</strong> A tabela <code className="mono">support_ticket</code>{' '}
            (fila de chamados com SLA e notas internas) ainda não foi criada no Supabase. Abaixo estão
            as ocorrências reais extraídas diretamente de <code className="mono">lesson</code>,{' '}
            <code className="mono">review</code> e <code className="mono">notification</code>.
          </span>
          <span className="badge badge-primary mono">Modo Direto</span>
        </div>
      </div>

      <div className="module-tabs">
        <button
          type="button"
          className={`module-tab ${activeTab === 'occurrences' ? 'active' : ''}`}
          onClick={() => setActiveTab('occurrences')}
        >
          <AlertTriangle size={14} />
          <span>Ocorrências: Cancelamentos, No-Shows e Notas &le; 3★</span>
          <span className="badge badge-warn tabular-nums">{occurrences.length}</span>
        </button>

        <button
          type="button"
          className={`module-tab ${activeTab === 'notifications' ? 'active' : ''}`}
          onClick={() => setActiveTab('notifications')}
        >
          <Bell size={14} />
          <span>Entrega e Leitura de Notificações (notification)</span>
          <span className="badge badge-neutral tabular-nums">{notifications.length}</span>
        </button>
      </div>

      <div className="surface-card">
        {loading ? (
          <div className="state-box">
            <span className="state-box-title">Carregando ocorrências operacionais...</span>
          </div>
        ) : activeTab === 'occurrences' ? (
          occurrences.length === 0 ? (
            <div className="state-box">
              <LifeBuoy size={20} color="#10B981" />
              <span className="state-box-title">Nenhuma ocorrência crítica registrada</span>
            </div>
          ) : (
            <div className="op-table-wrap">
              <table className="op-table">
                <thead>
                  <tr>
                    <th>Aula</th>
                    <th>Data</th>
                    <th>Tipo Ocorrência</th>
                    <th>Aluno</th>
                    <th>Instrutor</th>
                    <th>Motivo / Comentário</th>
                    <th className="text-right">Ações Rápidas</th>
                  </tr>
                </thead>
                <tbody>
                  {occurrences.map((o) => (
                    <tr key={o.id}>
                      <td className="mono">#{o.id}</td>
                      <td className="tabular-nums">{formatDateTime(o.scheduled_date)}</td>
                      <td>
                        <span
                          className={`badge ${
                            o.status === 'NoShow' || o.status === 'Cancelled'
                              ? 'badge-crit'
                              : 'badge-warn'
                          }`}
                        >
                          {o.status === 'Cancelled'
                            ? `Cancelada (${o.cancelledByLabel})`
                            : o.status === 'NoShow'
                            ? 'No-Show'
                            : `Nota Baixa (${o.rating}★)`}
                        </span>
                      </td>
                      <td style={{ fontWeight: 600 }}>{o.studentName}</td>
                      <td>{o.instructorName}</td>
                      <td style={{ maxWidth: 320 }}>{o.comment}</td>
                      <td className="text-right">
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                          {o.studentPhone && (
                            <a
                              href={`https://wa.me/55${String(o.studentPhone).replace(/\D/g, '')}`}
                              target="_blank"
                              rel="noreferrer"
                              className="btn btn-secondary btn-xs"
                            >
                              <MessageSquare size={11} /> Aluno
                            </a>
                          )}
                          {o.instructorPhone && (
                            <a
                              href={`https://wa.me/55${String(o.instructorPhone).replace(/\D/g, '')}`}
                              target="_blank"
                              rel="noreferrer"
                              className="btn btn-secondary btn-xs"
                            >
                              <MessageSquare size={11} /> Inst.
                            </a>
                          )}
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs"
                            onClick={() => navigate(`/lessons?q=${o.id}`)}
                          >
                            Ver aula
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : notifications.length === 0 ? (
          <div className="state-box">
            <span className="state-box-title">Nenhuma notificação registrada na tabela notification</span>
          </div>
        ) : (
          <div className="op-table-wrap">
            <table className="op-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Destinatário</th>
                  <th>Tipo</th>
                  <th>Título / Mensagem</th>
                  <th>Enviada em</th>
                  <th>Status Leitura</th>
                </tr>
              </thead>
              <tbody>
                {notifications.map((n) => (
                  <tr key={n.id}>
                    <td className="mono">#{n.id}</td>
                    <td className="mono">
                      {n.user_type} #{n.user_id}
                    </td>
                    <td>
                      <span className="badge badge-neutral mono">{n.type}</span>
                    </td>
                    <td>
                      <strong>{n.title}</strong> — {n.body}
                    </td>
                    <td className="tabular-nums">{formatDateTime(n.created_at)}</td>
                    <td>
                      {n.read_at ? (
                        <span className="badge badge-ok">Lida ({formatDateTime(n.read_at)})</span>
                      ) : (
                        <span className="badge badge-warn">Não lida</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

