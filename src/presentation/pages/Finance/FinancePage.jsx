import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Scale,
  AlertTriangle,
  ArrowUpRight,
  Ticket,
  RefreshCw,
  CheckCircle2,
} from 'lucide-react';
import { supabase } from '../../../infrastructure/supabase/supabase';
import {
  fetchFinanceData,
  formatCurrency,
  formatDate,
  formatDateTime,
  recordAuditAction,
} from '../../../infrastructure/services/adminQueries';

export default function FinancePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'reconciliation';

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [onlyDivergent, setOnlyDivergent] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetchFinanceData();
      setData(res);
    } catch (err) {
      setError(err.message || 'Erro ao carregar dados financeiros.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const setTab = (tab) => {
    setSearchParams({ tab });
  };

  const handleMarkRefunded = async (item) => {
    const reason = window.prompt(
      `Motivo obrigatório para estornar ${formatCurrency(item.amount)} da Aula #${item.lesson_id} (${item.studentName}):`
    );
    if (!reason) return;

    try {
      if (item.payment_id) {
        const { error: payErr } = await supabase
          .from('payment')
          .update({ status: 'Refunded', updated_at: new Date().toISOString() })
          .eq('id', item.payment_id);
        if (payErr) throw payErr;
      }

      const { error: lesErr } = await supabase
        .from('lesson')
        .update({ payment_status: 'Refunded', updated_at: new Date().toISOString() })
        .eq('id', item.lesson_id);
      if (lesErr) throw lesErr;

      recordAuditAction({
        action: 'PAYMENT_REFUND',
        entity: 'lesson',
        entityId: item.lesson_id,
        reason,
        before: { payment_status: item.payment_status, amount: item.amount },
        after: { payment_status: 'Refunded' },
      });

      loadData();
    } catch (err) {
      alert('Falha ao registrar estorno: ' + err.message);
    }
  };

  const handleToggleCoupon = async (coupon) => {
    const nextActive = !Boolean(coupon.is_active);
    const reason = window.prompt(
      `Informe o motivo para ${nextActive ? 'ATIVAR' : 'PAUSAR'} o cupom ${coupon.code}:`
    );
    if (!reason) return;

    const { error: cupErr } = await supabase
      .from('coupon')
      .update({ is_active: nextActive, updated_at: new Date().toISOString() })
      .eq('id', coupon.id);

    if (cupErr) {
      alert('Erro ao atualizar cupom: ' + cupErr.message);
      return;
    }

    recordAuditAction({
      action: nextActive ? 'COUPON_ACTIVATE' : 'COUPON_DEACTIVATE',
      entity: 'coupon',
      entityId: coupon.id,
      reason,
      before: { is_active: coupon.is_active },
      after: { is_active: nextActive },
    });

    loadData();
  };

  if (loading) {
    return (
      <div className="op-page">
        <div className="op-page-header">
          <div>
            <h1 className="op-page-title">Dinheiro — Custódia, Receita Realizada e Reconciliação</h1>
            <p className="op-page-subtitle">Calculando saldos segregados e ledger de transações...</p>
          </div>
        </div>
        <div className="surface-card">
          <div className="state-box">
            <span className="state-box-title">Processando conciliação financeira...</span>
          </div>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="op-page">
        <div className="surface-card">
          <div className="state-box">
            <AlertTriangle size={20} color="#EF4444" />
            <span className="state-box-title">Erro financeiro</span>
            <span className="state-box-desc">{error}</span>
          </div>
        </div>
      </div>
    );
  }

  const { summary, unrefundedList, reconciliationRows, payouts, coupons } = data;
  const displayedReconciliation = onlyDivergent
    ? reconciliationRows.filter((r) => r.hasDivergence)
    : reconciliationRows;

  return (
    <div className="op-page">
      <div className="op-page-header">
        <div>
          <h1 className="op-page-title">Dinheiro — Split, Custódia e Blindagem Fiscal</h1>
          <p className="op-page-subtitle">
            Segregação contábil estrita: dinheiro de terceiros em custódia nunca se mistura com a receita realizada da BePilot.
          </p>
        </div>
        <div className="op-header-actions">
          <button type="button" className="btn btn-secondary" onClick={loadData}>
            <RefreshCw size={13} />
            <span>Reconciliar agora</span>
          </button>
        </div>
      </div>

      {/* OS 3 SALDOS SEMPRE SEPARADOS (Midday / Tremor minimalista compatível com tema claro/escuro) */}
      <div className="op-grid-3">
        {/* 1. EM CUSTÓDIA */}
        <div
          className="surface-card"
          style={{ borderTop: '3px solid var(--warning)', padding: '16px 18px' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--warning-text)', letterSpacing: '0.03em' }}>
              1. SALDO EM CUSTÓDIA (ESCROW)
            </span>
            <span className="badge badge-warn">Passivo</span>
          </div>
          <div
            className="tabular-nums"
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 25,
              fontWeight: 700,
              color: 'var(--text-primary)',
              margin: '10px 0 4px',
            }}
          >
            {formatCurrency(summary.custodyTotal)}
          </div>
          <div className="text-muted" style={{ fontSize: 12 }}>
            {summary.custodyCount} aula(s) paga(s) em <code className="mono">Paid/Scheduled/InProgress</code> aguardando check-out.
          </div>
        </div>

        {/* 2. RECEITA REALIZADA BEPILOT */}
        <div
          className="surface-card"
          style={{ borderTop: '3px solid var(--success)', padding: '16px 18px' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--success-text)', letterSpacing: '0.03em' }}>
              2. RECEITA REALIZADA BEPILOT
            </span>
            <span className="badge badge-ok">Base NF-e</span>
          </div>
          <div
            className="tabular-nums"
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 25,
              fontWeight: 700,
              color: 'var(--success-text)',
              margin: '10px 0 4px',
            }}
          >
            {formatCurrency(summary.realizedRevenue)}
          </div>
          <div className="text-muted" style={{ fontSize: 12 }}>
            Comissão líquida sobre {summary.completedPaidCount} aulas concluídas (GMV Bruto:{' '}
            <strong className="tabular-nums">{formatCurrency(summary.gmvCompleted)}</strong>).
          </div>
        </div>

        {/* 3. PASSIVO COM INSTRUTORES (A REPASSAR / PENDENTE) */}
        <div
          className="surface-card"
          style={{ borderTop: '3px solid var(--primary)', padding: '16px 18px' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--primary)', letterSpacing: '0.03em' }}>
              3. SALDO DOS INSTRUTORES
            </span>
            <span className="badge badge-primary">BePayHub / Asaas</span>
          </div>
          <div
            className="tabular-nums"
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 25,
              fontWeight: 700,
              color: 'var(--text-primary)',
              margin: '10px 0 4px',
            }}
          >
            {formatCurrency(summary.availablePassivo)}{' '}
            <span style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--text-secondary)' }}>
              disp. (+ {formatCurrency(summary.pendingPassivo)} pend.)
            </span>
          </div>
          <div className="text-muted" style={{ fontSize: 12 }}>
            Histórico acumulado ganho pelos instrutores:{' '}
            <strong className="tabular-nums">{formatCurrency(summary.totalEarnedBalance)}</strong>
          </div>
        </div>
      </div>

      {/* ABAS DO MÓDULO FINANCEIRO */}
      <div className="module-tabs">
        <button
          type="button"
          className={`module-tab ${activeTab === 'reconciliation' ? 'active' : ''}`}
          onClick={() => setTab('reconciliation')}
        >
          <Scale size={14} />
          <span>Reconciliação (Aulas × Ledger)</span>
          <span
            className={`badge ${
              summary.divergenceInstructorsCount > 0 ? 'badge-crit' : 'badge-ok'
            } tabular-nums`}
          >
            {summary.divergenceInstructorsCount} divergências
          </span>
        </button>

        <button
          type="button"
          className={`module-tab ${activeTab === 'divergences' ? 'active' : ''}`}
          onClick={() => setTab('divergences')}
        >
          <AlertTriangle size={14} />
          <span>Pagamentos sem Estorno (Cancelled/NoShow)</span>
          <span
            className={`badge ${summary.unrefundedCount > 0 ? 'badge-crit' : 'badge-ok'} tabular-nums`}
          >
            {summary.unrefundedCount}
          </span>
        </button>

        <button
          type="button"
          className={`module-tab ${activeTab === 'payouts' ? 'active' : ''}`}
          onClick={() => setTab('payouts')}
        >
          <ArrowUpRight size={14} />
          <span>Fila de Repasses (instructor_payout)</span>
          <span className="badge badge-neutral tabular-nums">{payouts.length}</span>
        </button>

        <button
          type="button"
          className={`module-tab ${activeTab === 'coupons' ? 'active' : ''}`}
          onClick={() => setTab('coupons')}
        >
          <Ticket size={14} />
          <span>Gestão de Cupons</span>
          <span className="badge badge-neutral tabular-nums">{coupons.length}</span>
        </button>
      </div>

      {/* CONTEÚDO DA ABA SELECIONADA */}
      <div className="surface-card">
        {activeTab === 'reconciliation' && (
          <>
            <div className="filter-bar">
              <div className="filter-chips">
                <span className="surface-subtitle">
                  Compara <code className="mono">SUM(lesson.net_amount)</code> de aulas concluídas com{' '}
                  <code className="mono">SUM(instructor_balance_transaction.amount)</code> tipo{' '}
                  <code className="mono">LessonEarned</code>.
                </span>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={onlyDivergent}
                  onChange={(e) => setOnlyDivergent(e.target.checked)}
                />
                <span>Apenas com divergência (&ne; R$ 0,00)</span>
              </label>
            </div>

            {displayedReconciliation.length === 0 ? (
              <div className="state-box">
                <CheckCircle2 size={20} color="#10B981" />
                <span className="state-box-title">Nenhuma divergência contábil encontrada</span>
                <span className="state-box-desc">
                  Todos os valores líquidos de aulas concluídas batem exatamente com as transações lançadas no extrato.
                </span>
              </div>
            ) : (
              <div className="op-table-wrap">
                <table className="op-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Instrutor</th>
                      <th>Subconta Asaas</th>
                      <th className="text-right">Aulas Concluídas</th>
                      <th className="text-right">Líquido Aulas (net_amount)</th>
                      <th className="text-right">Lançado Extrato (LessonEarned)</th>
                      <th className="text-right">Diferença</th>
                      <th className="text-right">Saldo Disponível</th>
                    </tr>
                  </thead>
                  <tbody>
                    {displayedReconciliation.map((r) => (
                      <tr key={r.instructor_id}>
                        <td className="mono">#{r.instructor_id}</td>
                        <td style={{ fontWeight: 600 }}>{r.instructorName}</td>
                        <td className="mono">
                          {r.asaas_wallet_id ? (
                            <span className="badge badge-neutral">
                              {String(r.asaas_wallet_id).slice(0, 10)}...
                            </span>
                          ) : (
                            <span className="badge badge-warn">Sem carteira</span>
                          )}
                        </td>
                        <td className="text-right tabular-nums">{r.completedLessons}</td>
                        <td className="text-right tabular-nums">
                          {formatCurrency(r.netCompleted)}
                        </td>
                        <td className="text-right tabular-nums">
                          {formatCurrency(r.ledgerEarned)}
                        </td>
                        <td className="text-right tabular-nums">
                          <span className={`badge ${r.hasDivergence ? 'badge-crit' : 'badge-ok'}`}>
                            {r.diff > 0 ? `+${formatCurrency(r.diff)}` : formatCurrency(r.diff)}
                          </span>
                        </td>
                        <td className="text-right tabular-nums" style={{ fontWeight: 600 }}>
                          {formatCurrency(r.availableAmount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {activeTab === 'divergences' && (
          <>
            <div className="filter-bar">
              <span className="surface-subtitle">
                Aulas com status <code className="mono">Cancelled</code> ou{' '}
                <code className="mono">NoShow</code> onde o pagamento continua marcado como{' '}
                <code className="mono">Paid</code>.
              </span>
            </div>
            {unrefundedList.length === 0 ? (
              <div className="state-box">
                <CheckCircle2 size={20} color="#10B981" />
                <span className="state-box-title">Zero pagamentos retidos indevidamente</span>
                <span className="state-box-desc">
                  Nenhuma aula cancelada ou com no-show está pendente de estorno.
                </span>
              </div>
            ) : (
              <div className="op-table-wrap">
                <table className="op-table">
                  <thead>
                    <tr>
                      <th>Aula</th>
                      <th>Data Agendada</th>
                      <th>Aluno</th>
                      <th>Instrutor</th>
                      <th>Status Aula</th>
                      <th>Cancelado Por</th>
                      <th className="text-right">Valor Retido</th>
                      <th className="text-right">Ação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {unrefundedList.map((item) => (
                      <tr key={item.lesson_id}>
                        <td className="mono">#{item.lesson_id}</td>
                        <td className="tabular-nums">{formatDateTime(item.scheduled_date)}</td>
                        <td style={{ fontWeight: 600 }}>{item.studentName}</td>
                        <td>{item.instructorName}</td>
                        <td>
                          <span className="badge badge-crit">{item.lesson_status}</span>
                        </td>
                        <td>{item.cancelled_by}</td>
                        <td className="text-right tabular-nums" style={{ fontWeight: 600 }}>
                          {formatCurrency(item.amount)}
                        </td>
                        <td className="text-right">
                          <button
                            type="button"
                            className="btn btn-danger btn-xs"
                            onClick={() => handleMarkRefunded(item)}
                          >
                            Estornar pagamento
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {activeTab === 'payouts' && (
          <>
            <div className="filter-bar">
              <span className="surface-subtitle">
                Histórico e fila de liquidação para instrutores via BePayHub / Asaas.
              </span>
            </div>
            {payouts.length === 0 ? (
              <div className="state-box">
                <span className="state-box-title">Nenhum repasse registrado em instructor_payout</span>
                <span className="state-box-desc">
                  Os repasses solicitados ou processados pelo BePayHub aparecerão aqui.
                </span>
              </div>
            ) : (
              <div className="op-table-wrap">
                <table className="op-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Instrutor</th>
                      <th>Status</th>
                      <th>Previsão Depósito</th>
                      <th>Depositado em</th>
                      <th>BePayHub Transfer ID</th>
                      <th className="text-right">Valor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payouts.map((p) => (
                      <tr key={p.id}>
                        <td className="mono">#{p.id}</td>
                        <td style={{ fontWeight: 600 }}>{p.instructorName}</td>
                        <td>
                          <span
                            className={`badge ${
                              p.status === 'Deposited'
                                ? 'badge-ok'
                                : p.status === 'Failed'
                                ? 'badge-crit'
                                : 'badge-warn'
                            }`}
                          >
                            {p.status}
                          </span>
                        </td>
                        <td className="tabular-nums">{formatDate(p.expected_deposit_date)}</td>
                        <td className="tabular-nums">{formatDateTime(p.deposited_at)}</td>
                        <td className="mono">{p.bepayhub_transfer_id || '—'}</td>
                        <td className="text-right tabular-nums" style={{ fontWeight: 600 }}>
                          {formatCurrency(p.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {activeTab === 'coupons' && (
          <>
            <div className="filter-bar">
              <span className="surface-subtitle">
                Monitoramento de cupons promocionais, custo subsidiado e uso repetido por aluno.
              </span>
            </div>
            {coupons.length === 0 ? (
              <div className="state-box">
                <span className="state-box-title">Nenhum cupom cadastrado na tabela coupon</span>
              </div>
            ) : (
              <div className="op-table-wrap">
                <table className="op-table">
                  <thead>
                    <tr>
                      <th>Código</th>
                      <th>Tipo / Valor</th>
                      <th>Validade</th>
                      <th className="text-right">Usos / Máx</th>
                      <th className="text-right">Subsídio Total</th>
                      <th>Reuso por Aluno</th>
                      <th>Status</th>
                      <th className="text-right">Ação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {coupons.map((c) => (
                      <tr key={c.id}>
                        <td className="mono" style={{ fontWeight: 700, color: '#324488' }}>
                          {c.code}
                        </td>
                        <td className="tabular-nums">
                          {c.discount_type === 'Percentage'
                            ? `${c.value}%`
                            : formatCurrency(c.value)}
                        </td>
                        <td className="tabular-nums">{formatDate(c.expires_at)}</td>
                        <td className="text-right tabular-nums">
                          {c.usagesCount} / {c.max_uses ?? '∞'}
                        </td>
                        <td className="text-right tabular-nums" style={{ fontWeight: 600 }}>
                          {formatCurrency(c.totalDiscountGiven)}
                        </td>
                        <td>
                          {c.repeatUsers > 0 ? (
                            <span className="badge badge-warn">{c.repeatUsers} reuso(s)</span>
                          ) : (
                            <span className="badge badge-ok">Normal</span>
                          )}
                        </td>
                        <td>
                          <span className={`badge ${c.is_active ? 'badge-ok' : 'badge-neutral'}`}>
                            {c.is_active ? 'Ativo' : 'Pausado'}
                          </span>
                        </td>
                        <td className="text-right">
                          <button
                            type="button"
                            className="btn btn-secondary btn-xs"
                            onClick={() => handleToggleCoupon(c)}
                          >
                            {c.is_active ? 'Pausar' : 'Ativar'}
                          </button>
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
    </div>
  );
}
