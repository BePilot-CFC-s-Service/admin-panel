import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Clock,
  CheckCircle2,
  ArrowRight,
  RefreshCw,
  ShieldAlert,
  Wallet,
  CalendarClock,
  ScanFace,
} from 'lucide-react';
import {
  fetchTodayOverview,
  formatCurrency,
  formatAge,
  formatDateTime,
  maskCpf,
  getInitials,
} from '../../../infrastructure/services/adminQueries';

export default function TodayPage() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetchTodayOverview();
      setData(res);
    } catch (err) {
      setError(err.message || 'Falha ao carregar fila operacional de hoje.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  if (loading) {
    return (
      <div className="op-page">
        <div className="op-page-header">
          <div>
            <h1 className="op-page-title">Hoje — Fila de Ação Imediata</h1>
            <p className="op-page-subtitle">Sincronizando filas operacionais e alertas em tempo real...</p>
          </div>
        </div>
        <div className="op-grid-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="surface-card">
              <div className="surface-header">
                <div className="skeleton-bar" style={{ width: '48%' }} />
                <div className="skeleton-bar" style={{ width: '16%' }} />
              </div>
              <div className="skeleton-stack">
                <div className="skeleton-bar" style={{ width: '92%' }} />
                <div className="skeleton-bar" style={{ width: '78%' }} />
                <div className="skeleton-bar" style={{ width: '85%' }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="op-page">
        <div className="surface-card">
          <div className="state-box">
            <AlertTriangle size={20} color="var(--danger)" />
            <span className="state-box-title">Erro ao carregar visão Hoje</span>
            <span className="state-box-desc">{error}</span>
            <button type="button" className="btn btn-primary" onClick={loadData}>
              Tentar novamente
            </button>
          </div>
        </div>
      </div>
    );
  }

  const {
    pendingInstructors,
    pendingStudents,
    studentDocAlerts,
    overdueLessons,
    startingSoonLessons,
    unrefundedDivergences,
    failedPayouts,
    contextMetrics,
  } = data;

  const totalActionItems =
    pendingInstructors.length +
    pendingStudents.length +
    studentDocAlerts.length +
    overdueLessons.length +
    unrefundedDivergences.length +
    failedPayouts.length;

  const diffLessons = contextMetrics.completedCurrCount - contextMetrics.completedPrevCount;
  const diffRev = contextMetrics.realizedRevCurr - contextMetrics.realizedRevPrev;

  return (
    <div className="op-page">
      <div className="op-page-header">
        <div>
          <h1 className="op-page-title">
            Hoje —{' '}
            {totalActionItems === 0
              ? 'Operação sob controle'
              : `${totalActionItems} ${totalActionItems === 1 ? 'item exige' : 'itens exigem'} decisão`}
          </h1>
          <p className="op-page-subtitle">
            Priorização direta: aprovações de instrutores e alunos, aulas sem encerramento, estornos retidos e repasses com falha.
          </p>
        </div>
        <div className="op-header-actions">
          <button type="button" className="btn btn-secondary" onClick={loadData}>
            <RefreshCw size={13} />
            <span>Atualizar agora</span>
          </button>
        </div>
      </div>

      {/* FAIXA DE NÚMEROS DE CONTEXTO (Tremor / Midday style) */}
      <div className="metric-strip">
        <div className="metric-cell">
          <span className="metric-label">
            <span>Aulas Concluídas (7d)</span>
            <span className={`badge ${diffLessons >= 0 ? 'badge-ok' : 'badge-warn'} mono`}>
              {diffLessons >= 0 ? `↗ +${diffLessons}` : `↘ ${diffLessons}`}
            </span>
          </span>
          <span className="metric-value">{contextMetrics.completedCurrCount}</span>
          <span className="metric-context">
            Semana anterior: {contextMetrics.completedPrevCount} aulas concluídas
          </span>
        </div>

        <div className="metric-cell">
          <span className="metric-label">
            <span>Receita Realizada (7d)</span>
            <span className="badge badge-ok">Comissão</span>
          </span>
          <span className="metric-value">{formatCurrency(contextMetrics.realizedRevCurr)}</span>
          <span className="metric-context">
            Delta vs 7d ant.: {diffRev >= 0 ? '+' : ''}
            {formatCurrency(diffRev)}
          </span>
        </div>

        <div className="metric-cell">
          <span className="metric-label">
            <span>Em Custódia Ativa</span>
            <span className="badge badge-warn">Passivo</span>
          </span>
          <span className="metric-value">{formatCurrency(contextMetrics.custodyAmount)}</span>
          <span className="metric-context">Aulas pagas aguardando check-out</span>
        </div>

        <div className="metric-cell">
          <span className="metric-label">
            <span>Cancelamento + No-Show</span>
            <span className="mono">n={contextMetrics.totalLessonsSample}</span>
          </span>
          <span className="metric-value">{contextMetrics.cancelRateCurr}%</span>
          <span className="metric-context">
            {contextMetrics.totalLessonsSample < 5
              ? 'Amostra pequena (< 5 aulas em 7d)'
              : `Sobre ${contextMetrics.totalLessonsSample} aulas na janela`}
          </span>
        </div>

        <div className="metric-cell">
          <span className="metric-label">
            <span>Base Ativa (Oferta × Demanda)</span>
          </span>
          <span className="metric-value">
            {contextMetrics.activeInstructorsCount} / {contextMetrics.totalStudentsCount}
          </span>
          <span className="metric-context">
            {pendingInstructors.length} inst. e {pendingStudents.length} al. na fila
          </span>
        </div>
      </div>

      {/* FILA PRIORIZADA DE AÇÃO IMEDIATA */}
      <div className="op-grid-2">
        {/* Bloco 1: Instrutores Aguardando Aprovação */}
        <div className="surface-card">
          <div className="surface-header">
            <div className="surface-title">
              <Clock size={14} color="var(--primary)" />
              <span>Instrutores aguardando aprovação</span>
            </div>
            <span
              className={`badge ${
                pendingInstructors.length > 0 ? 'badge-warn' : 'badge-ok'
              } tabular-nums`}
            >
              <span className="status-dot" />
              {pendingInstructors.length} na fila
            </span>
          </div>
          {pendingInstructors.length === 0 ? (
            <div className="state-box" style={{ padding: '22px' }}>
              <CheckCircle2 size={16} color="var(--success)" />
              <span className="state-box-desc">Nenhum instrutor bloqueado aguardando revisão.</span>
            </div>
          ) : (
            <div className="op-table-wrap">
              <table className="op-table">
                <thead>
                  <tr>
                    <th>Instrutor</th>
                    <th>CPF</th>
                    <th>Espera</th>
                    <th className="text-right">Ação</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingInstructors.slice(0, 6).map((inst) => (
                    <tr key={inst.id}>
                      <td>
                        <div className="person-cell">
                          <span className="avatar-chip">{getInitials(inst.name, inst.last_name)}</span>
                          <span style={{ fontWeight: 600 }}>
                            {inst.name} {inst.last_name}
                          </span>
                        </div>
                      </td>
                      <td className="mono">{maskCpf(inst.cpf)}</td>
                      <td className="tabular-nums" title={formatDateTime(inst.created_at)}>
                        <span className="badge badge-warn">{formatAge(inst.created_at)}</span>
                      </td>
                      <td className="text-right">
                        <button
                          type="button"
                          className="btn btn-primary btn-xs"
                          onClick={() => navigate(`/people/instructor/${inst.id}`)}
                        >
                          <span>Analisar</span>
                          <ArrowRight size={12} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Bloco 2: Alunos Pendentes (student_pendent com Biometria Facial) */}
        <div className="surface-card">
          <div className="surface-header">
            <div className="surface-title">
              <ScanFace size={14} color="var(--primary)" />
              <span>Alunos pendentes de validação (student_pendent)</span>
            </div>
            <span
              className={`badge ${
                pendingStudents.length > 0 ? 'badge-warn' : 'badge-ok'
              } tabular-nums`}
            >
              <span className="status-dot" />
              {pendingStudents.length} na fila
            </span>
          </div>
          {pendingStudents.length === 0 ? (
            <div className="state-box" style={{ padding: '22px' }}>
              <CheckCircle2 size={16} color="var(--success)" />
              <span className="state-box-desc">
                Nenhum aluno aguardando validação biométrica/documental em <code className="mono">student_pendent</code>.
              </span>
            </div>
          ) : (
            <div className="op-table-wrap">
              <table className="op-table">
                <thead>
                  <tr>
                    <th>Aluno</th>
                    <th>Tipo / Cat</th>
                    <th>Biometria</th>
                    <th>Espera</th>
                    <th className="text-right">Ação</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingStudents.slice(0, 6).map((sp) => {
                    const score = sp.face_match_score != null ? Number(sp.face_match_score) : null;
                    return (
                      <tr key={sp.id}>
                        <td>
                          <div className="person-cell">
                            <span className="avatar-chip">{getInitials(sp.name, sp.last_name)}</span>
                            <span style={{ fontWeight: 600 }}>
                              {sp.name} {sp.last_name}
                            </span>
                          </div>
                        </td>
                        <td className="mono">
                          {sp.student_type} · {sp.license_category}
                        </td>
                        <td className="tabular-nums">
                          {score === null ? (
                            <span className="badge badge-neutral">Sem score</span>
                          ) : (
                            <span
                              className={`badge ${
                                score >= 85 ? 'badge-ok' : score >= 70 ? 'badge-warn' : 'badge-crit'
                              }`}
                            >
                              {score.toFixed(0)}% match
                            </span>
                          )}
                        </td>
                        <td className="tabular-nums" title={formatDateTime(sp.created_at)}>
                          {formatAge(sp.created_at)}
                        </td>
                        <td className="text-right">
                          <button
                            type="button"
                            className="btn btn-primary btn-xs"
                            onClick={() =>
                              navigate(`/people?tab=pending_students&q=${encodeURIComponent(sp.name || '')}`)
                            }
                          >
                            <span>Validar</span>
                            <ArrowRight size={12} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Bloco 3: Divergências Financeiras & Repasses Falhos */}
        <div className="surface-card">
          <div className="surface-header">
            <div className="surface-title">
              <Wallet size={14} color="var(--danger)" />
              <span>Pagamentos em risco e repasses falhos</span>
            </div>
            <span
              className={`badge ${
                unrefundedDivergences.length + failedPayouts.length > 0 ? 'badge-crit' : 'badge-ok'
              } tabular-nums`}
            >
              <span className="status-dot" />
              {unrefundedDivergences.length + failedPayouts.length} alertas
            </span>
          </div>

          {unrefundedDivergences.length === 0 && failedPayouts.length === 0 ? (
            <div className="state-box" style={{ padding: '22px' }}>
              <CheckCircle2 size={16} color="var(--success)" />
              <span className="state-box-desc">
                Zero aulas canceladas com pagamento retido sem estorno e zero repasses falhos.
              </span>
            </div>
          ) : (
            <div className="op-table-wrap">
              <table className="op-table">
                <thead>
                  <tr>
                    <th>Tipo / Ref</th>
                    <th>Envolvidos</th>
                    <th className="text-right">Valor</th>
                    <th className="text-right">Ação</th>
                  </tr>
                </thead>
                <tbody>
                  {unrefundedDivergences.slice(0, 4).map((div) => (
                    <tr key={`div-${div.lesson.id}`}>
                      <td>
                        <span className="badge badge-crit">Sem estorno ({div.lesson.status})</span>{' '}
                        <span className="mono">#{div.lesson.id}</span>
                      </td>
                      <td>{div.studentName}</td>
                      <td className="text-right tabular-nums" style={{ fontWeight: 600 }}>
                        {formatCurrency(div.amount)}
                      </td>
                      <td className="text-right">
                        <button
                          type="button"
                          className="btn btn-danger btn-xs"
                          onClick={() => navigate('/finance?tab=divergences')}
                        >
                          Estornar
                        </button>
                      </td>
                    </tr>
                  ))}
                  {failedPayouts.slice(0, 4).map((fp) => (
                    <tr key={`fp-${fp.id}`}>
                      <td>
                        <span className="badge badge-crit">Repasse Failed</span>{' '}
                        <span className="mono">#{fp.id}</span>
                      </td>
                      <td>{fp.instructorName}</td>
                      <td className="text-right tabular-nums" style={{ fontWeight: 600 }}>
                        {formatCurrency(fp.amount)}
                      </td>
                      <td className="text-right">
                        <button
                          type="button"
                          className="btn btn-secondary btn-xs"
                          onClick={() => navigate('/finance?tab=payouts')}
                        >
                          Ver fila
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Bloco 4: Aulas Estouradas, Próximas e Alertas de driver_document */}
        <div className="surface-card">
          <div className="surface-header">
            <div className="surface-title">
              <CalendarClock size={14} color="var(--warning)" />
              <span>Aulas em risco &amp; CNHs vencidas</span>
            </div>
            <span
              className={`badge ${
                overdueLessons.length > 0
                  ? 'badge-crit'
                  : startingSoonLessons.length + studentDocAlerts.length > 0
                  ? 'badge-warn'
                  : 'badge-ok'
              } tabular-nums`}
            >
              <span className="status-dot" />
              {overdueLessons.length} estouradas · {startingSoonLessons.length} em &lt;2h ·{' '}
              {studentDocAlerts.length} docs
            </span>
          </div>

          {overdueLessons.length === 0 &&
          startingSoonLessons.length === 0 &&
          studentDocAlerts.length === 0 ? (
            <div className="state-box" style={{ padding: '22px' }}>
              <CheckCircle2 size={16} color="var(--success)" />
              <span className="state-box-desc">
                Nenhuma aula sem encerramento e nenhum alerta documental em alunos ativos.
              </span>
            </div>
          ) : (
            <div className="op-table-wrap">
              <table className="op-table">
                <thead>
                  <tr>
                    <th>Ref</th>
                    <th>Envolvidos</th>
                    <th>Diagnóstico</th>
                    <th className="text-right">Ação</th>
                  </tr>
                </thead>
                <tbody>
                  {overdueLessons.slice(0, 3).map((l) => (
                    <tr key={`over-${l.id}`}>
                      <td className="mono">#{l.id}</td>
                      <td>
                        <strong>{l.instructorName}</strong> → {l.studentName}
                      </td>
                      <td>
                        <span className="badge badge-crit">+{l.overMinutes}m sem end_code</span>
                      </td>
                      <td className="text-right">
                        <button
                          type="button"
                          className="btn btn-secondary btn-xs"
                          onClick={() => navigate(`/lessons?q=${l.id}`)}
                        >
                          Ver aula
                        </button>
                      </td>
                    </tr>
                  ))}
                  {startingSoonLessons.slice(0, 2).map((l) => (
                    <tr key={`soon-${l.id}`}>
                      <td className="mono">#{l.id}</td>
                      <td>
                        <strong>{l.instructorName}</strong> → {l.studentName}
                      </td>
                      <td>
                        <span className="badge badge-warn">Inicia em {l.diffMins} min</span>
                      </td>
                      <td className="text-right">
                        <button
                          type="button"
                          className="btn btn-ghost btn-xs"
                          onClick={() => navigate(`/lessons?q=${l.id}`)}
                        >
                          Acompanhar
                        </button>
                      </td>
                    </tr>
                  ))}
                  {studentDocAlerts.slice(0, 3).map((doc) => (
                    <tr key={`doc-${doc.id}`}>
                      <td className="mono">
                        <ShieldAlert size={12} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                        Doc
                      </td>
                      <td style={{ fontWeight: 600 }}>{doc.studentName}</td>
                      <td>
                        {doc.isExpired && (
                          <span className="badge badge-crit" style={{ marginRight: 4 }}>
                            Vencida ({doc.validity})
                          </span>
                        )}
                        {doc.missingImages && <span className="badge badge-warn">Sem foto/selfie</span>}
                      </td>
                      <td className="text-right">
                        <button
                          type="button"
                          className="btn btn-secondary btn-xs"
                          onClick={() => navigate('/people?tab=students')}
                        >
                          Revisar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
