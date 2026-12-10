import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CalendarClock,
  ShieldAlert,
  RefreshCw,
  X,
  MessageSquare,
  CheckCircle2,
} from 'lucide-react';
import { supabase } from '../../../infrastructure/supabase/supabase';
import {
  fetchLessonsAndBypassData,
  formatCurrency,
  formatDateTime,
  recordAuditAction,
} from '../../../infrastructure/services/adminQueries';

const STATUS_FILTERS = [
  'ALL',
  'InProgress',
  'Scheduled',
  'Paid',
  'Pending',
  'AwaitingPayment',
  'Completed',
  'Cancelled',
  'NoShow',
];

export default function LessonsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const activeTab = searchParams.get('tab') || 'tower';
  const initialQ = searchParams.get('q') || '';

  const [data, setData] = useState({
    lessons: [],
    bypassAndQualityRows: [],
    platformMedianRetention: 50,
  });
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchText, setSearchText] = useState(initialQ);
  const [selectedLesson, setSelectedLesson] = useState(null);
  const [adminReason, setAdminReason] = useState('');

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await fetchLessonsAndBypassData();
      setData(res);
    } catch (err) {
      console.error('Erro ao carregar Aulas & Bypass:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    const qParam = searchParams.get('q');
    if (qParam !== null) setSearchText(qParam);
  }, [searchParams]);

  const setTab = (tab) => {
    setSearchParams({ tab });
  };

  const handleForceCancelLesson = async (lesson) => {
    const reason =
      adminReason.trim() ||
      window.prompt(`Motivo obrigatório para cancelar administrativamente a Aula #${lesson.id}:`);
    if (!reason) return;

    const { error } = await supabase
      .from('lesson')
      .update({
        status: 'Cancelled',
        cancelled_by: 'System',
        cancelled_reason: `[ADMIN] ${reason}`,
        updated_at: new Date().toISOString(),
      })
      .eq('id', lesson.id);

    if (error) {
      alert('Erro ao cancelar aula: ' + error.message);
      return;
    }

    recordAuditAction({
      action: 'LESSON_ADMIN_CANCEL',
      entity: 'lesson',
      entityId: lesson.id,
      reason,
      before: { status: lesson.status },
      after: { status: 'Cancelled', cancelled_by: 'System' },
    });

    setAdminReason('');
    setSelectedLesson(null);
    loadData();
  };

  const handleForceCompleteLesson = async (lesson) => {
    const reason =
      adminReason.trim() ||
      window.prompt(`Motivo obrigatório para concluir manualmente a Aula #${lesson.id}:`);
    if (!reason) return;

    const nowIso = new Date().toISOString();
    const { error } = await supabase
      .from('lesson')
      .update({
        status: 'Completed',
        finished_at: nowIso,
        updated_at: nowIso,
      })
      .eq('id', lesson.id);

    if (error) {
      alert('Erro ao concluir aula: ' + error.message);
      return;
    }

    recordAuditAction({
      action: 'LESSON_ADMIN_COMPLETE',
      entity: 'lesson',
      entityId: lesson.id,
      reason,
      before: { status: lesson.status },
      after: { status: 'Completed', finished_at: nowIso },
    });

    setAdminReason('');
    setSelectedLesson(null);
    loadData();
  };

  const q = searchText.trim().toLowerCase();
  const filteredLessons = data.lessons.filter((l) => {
    if (statusFilter !== 'ALL' && l.statusNormalized !== statusFilter) return false;
    if (!q) return true;
    return (
      String(l.id).includes(q) ||
      (l.instructorName || '').toLowerCase().includes(q) ||
      (l.studentName || '').toLowerCase().includes(q) ||
      (l.focus_topic || '').toLowerCase().includes(q)
    );
  });

  const highRiskCount = data.bypassAndQualityRows.filter(
    (r) => r.bypassStatus === 'HIGH_RISK' || r.bypassStatus === 'WATCH'
  ).length;

  return (
    <div className="op-page">
      <div className="op-page-header">
        <div>
          <h1 className="op-page-title">Torre de Controle de Aulas & Detecção de Bypass</h1>
          <p className="op-page-subtitle">
            Acompanhamento de check-in/out (<code className="mono">lesson_session</code>), atrasos, cancelamentos 90d e coorte de retenção por par aluno-instrutor.
          </p>
        </div>
        <div className="op-header-actions">
          <button type="button" className="btn btn-secondary" onClick={loadData}>
            <RefreshCw size={13} />
            <span>Atualizar</span>
          </button>
        </div>
      </div>

      {/* Abas */}
      <div className="module-tabs">
        <button
          type="button"
          className={`module-tab ${activeTab === 'tower' ? 'active' : ''}`}
          onClick={() => setTab('tower')}
        >
          <CalendarClock size={14} />
          <span>Torre de Aulas (Linha do Tempo & Sessões)</span>
          <span className="badge badge-neutral tabular-nums">{data.lessons.length}</span>
        </button>

        <button
          type="button"
          className={`module-tab ${activeTab === 'bypass' ? 'active' : ''}`}
          onClick={() => setTab('bypass')}
        >
          <ShieldAlert size={14} />
          <span>Risco de Bypass & Qualidade (90 dias)</span>
          <span className={`badge ${highRiskCount > 0 ? 'badge-warn' : 'badge-ok'} tabular-nums`}>
            {highRiskCount} sob observação
          </span>
        </button>
      </div>

      <div className="surface-card">
        {loading ? (
          <div className="state-box">
            <span className="state-box-title">Processando sessões de aula e coortes de retenção...</span>
          </div>
        ) : activeTab === 'tower' ? (
          /* ABA 1: TORRE DE CONTROLE DE AULAS */
          <>
            <div className="filter-bar">
              <div className="filter-chips">
                {STATUS_FILTERS.map((st) => {
                  const count =
                    st === 'ALL'
                      ? data.lessons.length
                      : data.lessons.filter((l) => l.statusNormalized === st).length;
                  return (
                    <button
                      key={st}
                      type="button"
                      className={`chip ${statusFilter === st ? 'active' : ''}`}
                      onClick={() => setStatusFilter(st)}
                    >
                      <span>{st === 'ALL' ? 'Todas' : st}</span>
                      <span className="chip-count">({count})</span>
                    </button>
                  );
                })}
              </div>

              <input
                type="text"
                className="filter-input"
                placeholder="Buscar #ID, instrutor, aluno ou foco..."
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
              />
            </div>

            {filteredLessons.length === 0 ? (
              <div className="state-box">
                <span className="state-box-title">Nenhuma aula para os filtros selecionados</span>
              </div>
            ) : (
              <div className="op-table-wrap">
                <table className="op-table">
                  <thead>
                    <tr>
                      <th>Aula</th>
                      <th>Agendada Para</th>
                      <th>Instrutor</th>
                      <th>Aluno (Objetivo)</th>
                      <th>Status Aula</th>
                      <th>Pagamento</th>
                      <th>Sessão (Start / End)</th>
                      <th>Pontualidade / Alertas</th>
                      <th className="text-right">Valor / Taxa</th>
                      <th className="text-right">Ação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredLessons.map((l) => (
                      <tr
                        key={l.id}
                        className="clickable-row"
                        onClick={() => setSelectedLesson(l)}
                      >
                        <td className="mono" style={{ fontWeight: 600 }}>
                          #{l.id}
                        </td>
                        <td className="tabular-nums">{formatDateTime(l.scheduled_date)}</td>
                        <td style={{ fontWeight: 600 }}>{l.instructorName}</td>
                        <td>
                          {l.studentName}{' '}
                          <span className="mono text-muted" style={{ fontSize: 11 }}>
                            ({l.studentObjective})
                          </span>
                        </td>
                        <td>
                          <span
                            className={`badge ${
                              l.statusNormalized === 'Completed'
                                ? 'badge-ok'
                                : ['Cancelled', 'NoShow'].includes(l.statusNormalized)
                                ? 'badge-crit'
                                : l.statusNormalized === 'InProgress'
                                ? 'badge-primary'
                                : 'badge-warn'
                            }`}
                          >
                            {l.statusNormalized}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`badge ${
                              l.paymentStatusNormalized === 'Paid'
                                ? 'badge-ok'
                                : l.paymentStatusNormalized === 'Refunded'
                                ? 'badge-neutral'
                                : 'badge-warn'
                            }`}
                          >
                            {l.paymentStatusNormalized}
                          </span>
                        </td>
                        <td className="mono">
                          {l.session ? (
                            <span>
                              In: {l.session.start_code || '—'} | Fim: {l.session.end_code || '—'}
                            </span>
                          ) : (
                            <span className="text-muted">Sem sessão</span>
                          )}
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                            {l.isOverdueInProgress && (
                              <span className="badge badge-crit">Estourada sem end_code</span>
                            )}
                            {l.lateMinutes !== null && l.lateMinutes > 10 && (
                              <span className="badge badge-warn">Atraso +{l.lateMinutes}m</span>
                            )}
                            {l.lateMinutes !== null && l.lateMinutes <= 10 && (
                              <span className="badge badge-ok">Pontual</span>
                            )}
                            {l.hasRatingDivergence && (
                              <span
                                className="badge badge-warn"
                                title="lesson.instructor_stars diverge de review.rating"
                              >
                                Nota divergente
                              </span>
                            )}
                            {l.statusNormalized === 'Cancelled' && (
                              <span className="badge badge-neutral">
                                Por: {l.cancelledByNormalized}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="text-right tabular-nums">
                          <div>{formatCurrency(l.total_price)}</div>
                          <div className="text-muted" style={{ fontSize: 11 }}>
                            Fee: {formatCurrency(l.platform_fee_amount)}
                          </div>
                        </td>
                        <td className="text-right" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-xs"
                            onClick={() => setSelectedLesson(l)}
                          >
                            Linha do tempo
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        ) : (
          /* ABA 2: DETECÇÃO DE BYPASS & QUALIDADE 90 DIAS */
          <>
            <div className="filter-bar">
              <div className="surface-subtitle">
                Coorte maturada (1ª aula concluída há &gt;14 dias).{' '}
                <strong>Mediana da plataforma: {data.platformMedianRetention}%</strong>. Regra da
                skill: risco só é sinalizado quando <code className="mono">n &ge; 5</code> alunos
                maturados.
              </div>
            </div>

            {data.bypassAndQualityRows.length === 0 ? (
              <div className="state-box">
                <span className="state-box-title">Sem histórico suficiente para cálculo de retenção</span>
              </div>
            ) : (
              <div className="op-table-wrap">
                <table className="op-table">
                  <thead>
                    <tr>
                      <th>Instrutor</th>
                      <th className="text-right">Amostra Maturada (n)</th>
                      <th className="text-right">1ª Aula e Sumiu</th>
                      <th className="text-right">Retornaram (2+ aulas)</th>
                      <th className="text-right">Taxa Retenção</th>
                      <th>Sinal de Bypass</th>
                      <th className="text-right">Aulas 90d</th>
                      <th className="text-right">% Cancel. Inst.</th>
                      <th className="text-right">% No-Show</th>
                      <th className="text-right">Pacotes Ativos</th>
                      <th className="text-right">Ação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.bypassAndQualityRows.map((row) => (
                      <tr key={row.instructor_id}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{row.instructorName}</div>
                          <div className="text-muted mono" style={{ fontSize: 11 }}>
                            #{row.instructor_id} · {row.phone}
                          </div>
                        </td>
                        <td className="text-right tabular-nums">
                          <span className="mono">n={row.studentsMatured}</span>
                        </td>
                        <td className="text-right tabular-nums">{row.singleLessonOnly}</td>
                        <td className="text-right tabular-nums">{row.returned}</td>
                        <td className="text-right tabular-nums" style={{ fontWeight: 600 }}>
                          {row.retentionPct !== null ? (
                            `${row.retentionPct}% (med. ${data.platformMedianRetention}%)`
                          ) : (
                            '—'
                          )}
                        </td>
                        <td>
                          {row.bypassStatus === 'HIGH_RISK' ? (
                            <span className="badge badge-crit">
                              Alto Risco Bypass (n={row.studentsMatured})
                            </span>
                          ) : row.bypassStatus === 'WATCH' ? (
                            <span className="badge badge-warn">
                              Abaixo da Mediana (n={row.studentsMatured})
                            </span>
                          ) : row.bypassStatus === 'OK' ? (
                            <span className="badge badge-ok">
                              Retenção Saudável (n={row.studentsMatured})
                            </span>
                          ) : (
                            <span className="badge badge-neutral">
                              Amostra pequena (n={row.studentsMatured} &lt; 5)
                            </span>
                          )}
                        </td>
                        <td className="text-right tabular-nums">{row.total90d}</td>
                        <td className="text-right tabular-nums">
                          <span className={row.instCancelPct > 15 ? 'badge badge-crit' : ''}>
                            {row.instCancelPct}%
                          </span>
                        </td>
                        <td className="text-right tabular-nums">
                          <span className={row.noShowPct > 10 ? 'badge badge-warn' : ''}>
                            {row.noShowPct}%
                          </span>
                        </td>
                        <td className="text-right tabular-nums">
                          {row.activePackagesCount > 0 ? (
                            <span className="badge badge-primary">
                              {row.activePackagesCount} pacote(s)
                            </span>
                          ) : (
                            <span className="badge badge-warn">Sem pacote</span>
                          )}
                        </td>
                        <td className="text-right">
                          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                            {row.phone && row.phone !== '—' && (
                              <a
                                href={`https://wa.me/55${String(row.phone).replace(/\D/g, '')}`}
                                target="_blank"
                                rel="noreferrer"
                                className="btn btn-secondary btn-xs"
                                title="Contatar instrutor via WhatsApp"
                              >
                                <MessageSquare size={12} /> WhatsApp
                              </a>
                            )}
                            <button
                              type="button"
                              className="btn btn-ghost btn-xs"
                              onClick={() => {
                                setSearchText(row.instructorName);
                                setTab('tower');
                              }}
                            >
                              Ver aulas
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>

      {/* DRAWER: LINHA DO TEMPO E SESSÃO DA AULA */}
      {selectedLesson && (
        <div className="drawer-backdrop" onClick={() => setSelectedLesson(null)}>
          <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-header">
              <div>
                <div className="surface-title">
                  Linha do Tempo — Aula <span className="mono">#{selectedLesson.id}</span>
                </div>
                <div className="surface-subtitle">
                  {selectedLesson.instructorName} → {selectedLesson.studentName}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-xs"
                onClick={() => setSelectedLesson(null)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="drawer-body">
              <div className="kv-grid">
                <span className="kv-label">Status da Aula:</span>
                <span className="kv-val">
                  <span className="badge badge-primary">{selectedLesson.statusNormalized}</span>
                </span>

                <span className="kv-label">Status Pagamento:</span>
                <span className="kv-val">
                  <span className="badge badge-neutral">
                    {selectedLesson.paymentStatusNormalized}
                  </span>
                </span>

                <span className="kv-label">Agendada para:</span>
                <span className="kv-val tabular-nums">
                  {formatDateTime(selectedLesson.scheduled_date)} ({selectedLesson.duration || 50}{' '}
                  min)
                </span>

                <span className="kv-label">Foco / Endereço:</span>
                <span className="kv-val">
                  {selectedLesson.focus_topic || 'Geral'} ·{' '}
                  {selectedLesson.lesson_address || 'Local padrão'}
                </span>

                <span className="kv-label">Snapshot Financeiro:</span>
                <span className="kv-val tabular-nums">
                  Total: {formatCurrency(selectedLesson.total_price)} | Taxa (
                  {selectedLesson.snapshot_fee_percent ?? 15}%):{' '}
                  {formatCurrency(selectedLesson.platform_fee_amount)} | Líquido Inst.:{' '}
                  {formatCurrency(selectedLesson.net_amount)}
                </span>

                <span className="kv-label">Chat Externo ID:</span>
                <span className="kv-val mono">
                  {selectedLesson.external_chat_session_id || '—'}
                </span>
              </div>

              {/* Sessão Check-in / Check-out */}
              <div className="surface-card" style={{ padding: 12 }}>
                <div className="surface-title" style={{ marginBottom: 8 }}>
                  Sessão de Validação (lesson_session)
                </div>
                {!selectedLesson.session ? (
                  <div className="text-muted">
                    Nenhum registro em lesson_session para esta aula ainda.
                  </div>
                ) : (
                  <div className="kv-grid">
                    <span className="kv-label">Código de Início:</span>
                    <span className="kv-val mono">{selectedLesson.session.start_code || '—'}</span>
                    <span className="kv-label">Iniciada em:</span>
                    <span className="kv-val tabular-nums">
                      {formatDateTime(selectedLesson.session.started_at)}
                    </span>
                    <span className="kv-label">Código de Fim:</span>
                    <span className="kv-val mono">{selectedLesson.session.end_code || '—'}</span>
                    <span className="kv-label">Finalizada em:</span>
                    <span className="kv-val tabular-nums">
                      {formatDateTime(selectedLesson.session.ended_at)}
                    </span>
                  </div>
                )}
              </div>

              {/* Avaliações e Estrelas (Comparando lesson.*_stars vs review.rating) */}
              <div className="surface-card" style={{ padding: 12 }}>
                <div className="surface-title" style={{ marginBottom: 8 }}>
                  Avaliação Pós-Aula (Fonte Dupla: lesson × review)
                </div>
                <div className="kv-grid">
                  <span className="kv-label">Nota em lesson:</span>
                  <span className="kv-val mono">
                    Instrutor: {selectedLesson.instructor_stars ?? '—'}★ | Aluno:{' '}
                    {selectedLesson.student_stars ?? '—'}★
                  </span>
                  <span className="kv-label">Nota em review:</span>
                  <span className="kv-val mono">
                    {selectedLesson.review ? `${selectedLesson.review.rating}★` : 'Sem review'}
                  </span>
                  <span className="kv-label">Comentário aluno:</span>
                  <span className="kv-val">
                    {selectedLesson.review?.comment || selectedLesson.student_feedback || '—'}
                  </span>
                  <span className="kv-label">Feedback instrutor:</span>
                  <span className="kv-val">{selectedLesson.instructor_feedback || '—'}</span>
                </div>
              </div>

              {/* Intervenção Administrativa com Auditoria */}
              {!['Completed', 'Cancelled'].includes(selectedLesson.statusNormalized) && (
                <div>
                  <label className="kv-label" style={{ display: 'block', marginBottom: 4 }}>
                    Motivo de intervenção administrativa (obrigatório p/ auditoria):
                  </label>
                  <input
                    type="text"
                    className="filter-input"
                    style={{ width: '100%' }}
                    placeholder="Ex: Emergência mecânica / Instrutor esqueceu código de fim..."
                    value={adminReason}
                    onChange={(e) => setAdminReason(e.target.value)}
                  />
                </div>
              )}
            </div>

            <div className="drawer-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setSelectedLesson(null)}
              >
                Fechar
              </button>
              {!['Completed', 'Cancelled'].includes(selectedLesson.statusNormalized) && (
                <>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => handleForceCancelLesson(selectedLesson)}
                  >
                    Cancelar Aula
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => handleForceCompleteLesson(selectedLesson)}
                  >
                    <CheckCircle2 size={13} /> Forçar Conclusão
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
