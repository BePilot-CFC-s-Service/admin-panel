import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, useOutletContext } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Eye,
  EyeOff,
  ExternalLink,
  FileText,
  Car,
} from 'lucide-react';
import { supabase } from '../../../infrastructure/supabase/supabase';
import {
  INSTRUCTOR_SAFE_COLS,
  maskCpf,
  formatDate,
  formatDateTime,
  formatCurrency,
  isLicenseCompatibleWithVehicle,
  formatVehicleCategory,
  recordAuditAction,
} from '../../../infrastructure/services/adminQueries';

const DOC_TABS = [
  { key: 'doc_cnh_url', label: '1. CNH' },
  { key: 'doc_certificate_url', label: '2. Credencial Instrutor' },
  { key: 'doc_criminal_tj_url', label: '3. Nada Consta TJ' },
  { key: 'doc_criminal_fed_url', label: '4. Nada Consta Federal' },
  { key: 'doc_cnpj_url', label: '5. Cartão CNPJ / MEI' },
];

export default function ReviewInstructorPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const outletCtx = useOutletContext() || {};

  const [instructor, setInstructor] = useState(null);
  const [vehicles, setVehicles] = useState([]);
  const [ad, setAd] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cpfRevealed, setCpfRevealed] = useState(false);

  const [activeDocTab, setActiveDocTab] = useState('doc_cnh_url');
  const [checklist, setChecklist] = useState({
    doc_cnh_url: false,
    doc_certificate_url: false,
    doc_criminal_tj_url: false,
    doc_criminal_fed_url: false,
    doc_cnpj_url: false,
  });

  const [decisionMode, setDecisionMode] = useState(null); // 'reject' | 'needs_fix' | 'approve'
  const [reasonText, setReasonText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const [instRes, vehRes, adRes] = await Promise.all([
          supabase.from('instructor').select(INSTRUCTOR_SAFE_COLS).eq('id', id).single(),
          supabase.from('vehicle').select('*').eq('instructor_id', id),
          supabase.from('instructor_ad').select('*').eq('instructor_id', id).maybeSingle(),
        ]);

        if (instRes.error) throw instRes.error;
        setInstructor(instRes.data);
        setVehicles(vehRes.data || []);
        setAd(adRes.data || null);
      } catch (err) {
        alert('Erro ao carregar ficha do instrutor: ' + err.message);
        navigate('/people');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id, navigate]);

  const handleRevealCpf = () => {
    const next = !cpfRevealed;
    setCpfRevealed(next);
    if (next && instructor) {
      recordAuditAction({
        action: 'REVEAL_INSTRUCTOR_CPF',
        entity: 'instructor',
        entityId: instructor.id,
        reason: 'Conferência documental lado a lado',
        before: maskCpf(instructor.cpf, false),
        after: 'CPF revelado ao revisor',
      });
    }
  };

  const executeDecision = async (mode) => {
    if (!instructor) return;

    if ((mode === 'reject' || mode === 'needs_fix') && !reasonText.trim()) {
      alert('Informe o motivo obrigatório para registrar na auditoria e orientar o instrutor.');
      return;
    }

    const isApproving = mode === 'approve';
    const nextBlocked = !isApproving;
    const formattedReason = isApproving
      ? null
      : mode === 'needs_fix'
      ? `[CORREÇÃO SOLICITADA] ${reasonText.trim()}`
      : `[REJEITADO/BLOQUEADO] ${reasonText.trim()}`;

    try {
      setSubmitting(true);
      const { error } = await supabase
        .from('instructor')
        .update({
          is_blocked: nextBlocked,
          block_reason: formattedReason,
          updated_at: new Date().toISOString(),
        })
        .eq('id', instructor.id);

      if (error) throw error;

      recordAuditAction({
        action: isApproving
          ? 'INSTRUCTOR_APPROVE'
          : mode === 'needs_fix'
          ? 'INSTRUCTOR_REQUEST_FIX'
          : 'INSTRUCTOR_BLOCK',
        entity: 'instructor',
        entityId: instructor.id,
        reason: reasonText.trim() || 'Checklist documental aprovado integralmente',
        before: {
          is_blocked: instructor.is_blocked,
          block_reason: instructor.block_reason,
        },
        after: {
          is_blocked: nextBlocked,
          block_reason: formattedReason,
          checklist,
        },
      });

      if (outletCtx.refreshSidebarCounts) outletCtx.refreshSidebarCounts();
      navigate('/people?tab=pending');
    } catch (err) {
      alert('Falha ao gravar decisão: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="op-page">
        <div className="surface-card">
          <div className="state-box">
            <span className="state-box-title">Carregando revisão documental lado a lado...</span>
          </div>
        </div>
      </div>
    );
  }

  if (!instructor) return null;

  // Avisos automáticos (Regras da skill)
  const autoChecks = [];
  if (!instructor.asaas_wallet_id) {
    autoChecks.push({
      level: 'warn',
      text: 'asaas_wallet_id ausente: instrutor ainda não possui subconta vinculada para receber repasse.',
    });
  }
  vehicles.forEach((v) => {
    if (!isLicenseCompatibleWithVehicle(instructor.license_category, v.category)) {
      autoChecks.push({
        level: 'crit',
        text: `Incompatibilidade: CNH categoria "${instructor.license_category}" não habilita veículo placa ${v.plate} (${formatVehicleCategory(v.category)}).`,
      });
    }
  });
  if (instructor.is_blocked && ad?.is_active) {
    autoChecks.push({
      level: 'crit',
      text: 'Anúncio está marcado como is_active=true enquanto o instrutor está bloqueado.',
    });
  }

  const currentDocUrl = instructor[activeDocTab];
  const checkedCount = Object.values(checklist).filter(Boolean).length;

  return (
    <div className="op-page">
      {/* Cabeçalho com Decisão em 30s */}
      <div className="op-page-header">
        <div>
          <button
            type="button"
            className="btn btn-ghost btn-xs"
            style={{ marginBottom: 6, paddingLeft: 0 }}
            onClick={() => navigate('/people')}
          >
            <ArrowLeft size={13} />
            <span>Voltar para Pessoas</span>
          </button>
          <h1 className="op-page-title">
            Revisão de Cadastro — {instructor.name} {instructor.last_name}{' '}
            <span className="mono" style={{ color: '#64748B' }}>
              #{instructor.id}
            </span>
          </h1>
          <p className="op-page-subtitle">
            Status atual:{' '}
            <span className={`badge ${instructor.is_blocked ? 'badge-warn' : 'badge-ok'}`}>
              {instructor.is_blocked ? 'Bloqueado / Aguardando Aprovação' : 'Ativo / Aprovado'}
            </span>{' '}
            · Cadastrado em {formatDateTime(instructor.created_at)}
          </p>
        </div>

        <div className="op-header-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setDecisionMode('needs_fix')}
          >
            <AlertTriangle size={14} color="#F59E0B" />
            <span>Pedir correção</span>
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => setDecisionMode('reject')}
          >
            <XCircle size={14} />
            <span>Rejeitar / Bloquear</span>
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setDecisionMode('approve')}
          >
            <CheckCircle2 size={14} />
            <span>Aprovar cadastro ({checkedCount}/5)</span>
          </button>
        </div>
      </div>

      {/* Caixa de Confirmação com Motivo Obrigatório */}
      {decisionMode && (
        <div
          className="surface-card"
          style={{
            padding: 14,
            borderColor:
              decisionMode === 'approve'
                ? '#10B981'
                : decisionMode === 'needs_fix'
                ? '#F59E0B'
                : '#EF4444',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ flex: 1, minWidth: 280 }}>
              <div style={{ fontWeight: 600, marginBottom: 4 }}>
                {decisionMode === 'approve'
                  ? 'Confirmar aprovação documental (libera login no app do instrutor)'
                  : decisionMode === 'needs_fix'
                  ? 'Solicitar correção de documento (mantém is_blocked=true com instrução)'
                  : 'Confirmar rejeição ou bloqueio do instrutor'}
              </div>
              <input
                type="text"
                className="filter-input"
                style={{ width: '100%' }}
                placeholder={
                  decisionMode === 'approve'
                    ? 'Observação de auditoria (opcional, ex: 5 docs conferidos)...'
                    : 'Motivo obrigatório (ex: Foto da CNH cortada / Certidão vencida)...'
                }
                value={reasonText}
                onChange={(e) => setReasonText(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setDecisionMode(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={submitting}
                className={`btn ${
                  decisionMode === 'approve'
                    ? 'btn-primary'
                    : decisionMode === 'needs_fix'
                    ? 'btn-secondary'
                    : 'btn-danger'
                }`}
                onClick={() => executeDecision(decisionMode)}
              >
                {submitting ? 'Gravando...' : 'Confirmar e Gravar Auditoria'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Layout Lado a Lado: Esquerda (Dados + Regras + Checklist) | Direita (Visualizador de Docs) */}
      <div style={{ display: 'grid', gridTemplateColumns: '440px 1fr', gap: 16, alignItems: 'start' }}>
        {/* COLUNA ESQUERDA */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Regras Automáticas */}
          <div className="surface-card">
            <div className="surface-header">
              <span className="surface-title">Verificações Automáticas de Regra</span>
              <span className="badge badge-neutral tabular-nums">{autoChecks.length} avisos</span>
            </div>
            <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
              {autoChecks.length === 0 ? (
                <div style={{ color: '#065F46', fontSize: 12 }}>
                  Nenhuma inconsistência automática detectada entre CNH, veículo e subconta.
                </div>
              ) : (
                autoChecks.map((chk, i) => (
                  <div
                    key={i}
                    className={`badge ${chk.level === 'crit' ? 'badge-crit' : 'badge-warn'}`}
                    style={{ whiteSpace: 'normal', textAlign: 'left', padding: '6px 8px' }}
                  >
                    {chk.text}
                  </div>
                ))
              )}
              {instructor.block_reason && (
                <div
                  className="badge badge-crit"
                  style={{ whiteSpace: 'normal', textAlign: 'left', padding: '6px 8px' }}
                >
                  Motivo de bloqueio anterior: {instructor.block_reason}
                </div>
              )}
            </div>
          </div>

          {/* Checklist por Item Documental */}
          <div className="surface-card">
            <div className="surface-header">
              <span className="surface-title">Checklist Documental (5 itens)</span>
              <span className="mono">{checkedCount}/5 validados</span>
            </div>
            <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
              {DOC_TABS.map((doc) => {
                const hasUrl = Boolean(instructor[doc.key]);
                return (
                  <div
                    key={doc.key}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '6px 8px',
                      borderRadius: 4,
                      background: activeDocTab === doc.key ? '#EEF2FF' : '#F8FAFC',
                      border: '1px solid #E2E8F0',
                    }}
                  >
                    <label
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        cursor: 'pointer',
                        fontWeight: 500,
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={checklist[doc.key]}
                        onChange={(e) =>
                          setChecklist((prev) => ({ ...prev, [doc.key]: e.target.checked }))
                        }
                      />
                      <span>{doc.label}</span>
                    </label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span className={`badge ${hasUrl ? 'badge-ok' : 'badge-crit'}`}>
                        {hasUrl ? 'Enviado' : 'Ausente'}
                      </span>
                      <button
                        type="button"
                        className="btn btn-ghost btn-xs"
                        onClick={() => setActiveDocTab(doc.key)}
                      >
                        Inspecionar
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Dados Cadastrais e Habilitação */}
          <div className="surface-card">
            <div className="surface-header">
              <span className="surface-title">Dados Cadastrais e Credenciais</span>
            </div>
            <div style={{ padding: 14 }} className="kv-grid">
              <span className="kv-label">Nome:</span>
              <span className="kv-val" style={{ fontWeight: 600 }}>
                {instructor.name} {instructor.last_name}
              </span>

              <span className="kv-label">CPF:</span>
              <span className="kv-val mono">
                {maskCpf(instructor.cpf, cpfRevealed)}{' '}
                <button
                  type="button"
                  className="btn btn-ghost btn-xs"
                  onClick={handleRevealCpf}
                >
                  {cpfRevealed ? <EyeOff size={12} /> : <Eye size={12} />}
                </button>
              </span>

              <span className="kv-label">RG / Nascimento:</span>
              <span className="kv-val mono">
                {instructor.rg || '—'} · {formatDate(instructor.birth_date)}
              </span>

              <span className="kv-label">CNPJ:</span>
              <span className="kv-val mono">{instructor.cnpj || '—'}</span>

              <span className="kv-label">E-mail:</span>
              <span className="kv-val">{instructor.email || '—'}</span>

              <span className="kv-label">Telefone:</span>
              <span className="kv-val mono">{instructor.phone || '—'}</span>

              <span className="kv-label">Endereço Base:</span>
              <span className="kv-val">
                {instructor.street
                  ? `${instructor.street}, ${instructor.number || 's/n'} — ${instructor.city || ''}/${
                      instructor.state || ''
                    } (${instructor.zip_code || ''})`
                  : 'Não informado'}
              </span>

              <span className="kv-label">CNH / Categoria:</span>
              <span className="kv-val mono">
                {instructor.driver_license || '—'} (Cat. {instructor.license_category || '—'})
              </span>

              <span className="kv-label">Reg. DETRAN:</span>
              <span className="kv-val mono">
                {instructor.instructor_registration_number || '—'}
              </span>

              <span className="kv-label">Subconta Asaas:</span>
              <span className="kv-val mono">{instructor.asaas_wallet_id || 'Não configurada'}</span>

              <span className="kv-label">BePayHub ID:</span>
              <span className="kv-val mono">{instructor.bepayhub_customer_id || '—'}</span>
            </div>
          </div>

          {/* Veículos e Anúncio Vinculados */}
          <div className="surface-card">
            <div className="surface-header">
              <span className="surface-title">
                <Car size={14} /> Veículos ({vehicles.length}) & Anúncio
              </span>
            </div>
            <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
              {vehicles.length === 0 ? (
                <div className="text-muted">Nenhum veículo cadastrado ainda.</div>
              ) : (
                vehicles.map((v) => (
                  <div
                    key={v.id}
                    style={{
                      padding: 8,
                      border: '1px solid #E2E8F0',
                      borderRadius: 4,
                      background: '#F8FAFC',
                    }}
                  >
                    <div style={{ fontWeight: 600 }}>
                      {v.brand} {v.model} ({v.year}) —{' '}
                      <span className="mono">{v.plate}</span>
                    </div>
                    <div className="text-muted" style={{ fontSize: 11.5 }}>
                      Cat: {v.category} · Câmbio: {v.transmission} · Duplo Comando:{' '}
                      {v.is_dual_controls ? 'Sim' : 'Não'}
                    </div>
                  </div>
                ))
              )}

              {ad && (
                <div
                  style={{
                    padding: 8,
                    border: '1px solid #C7D2FE',
                    borderRadius: 4,
                    background: '#EEF2FF',
                  }}
                >
                  <div style={{ fontWeight: 600, color: '#324488' }}>
                    Anúncio: {formatCurrency(ad.class_price)}/aula · Raio {ad.radius_km || 0} km
                  </div>
                  <div className="text-muted" style={{ fontSize: 11.5 }}>
                    1ª Aula Grátis: {ad.is_first_lesson_free ? 'Sim' : 'Não'} · Status:{' '}
                    {ad.is_active ? 'Ativo' : 'Inativo'}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* COLUNA DIREITA: VISUALIZADOR DE DOCUMENTOS LADO A LADO */}
        <div className="surface-card" style={{ minHeight: 620, display: 'flex', flexDirection: 'column' }}>
          <div className="surface-header">
            <div className="filter-chips">
              {DOC_TABS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  className={`chip ${activeDocTab === t.key ? 'active' : ''}`}
                  onClick={() => setActiveDocTab(t.key)}
                >
                  <FileText size={12} />
                  <span>{t.label}</span>
                </button>
              ))}
            </div>
            {currentDocUrl && (
              <a
                href={currentDocUrl}
                target="_blank"
                rel="noreferrer"
                className="btn btn-secondary btn-xs"
              >
                <ExternalLink size={12} />
                <span>Abrir original</span>
              </a>
            )}
          </div>

          <div
            style={{
              flex: 1,
              background: '#0F172A',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 16,
              minHeight: 540,
            }}
          >
            {!currentDocUrl ? (
              <div className="state-box" style={{ color: '#94A3B8' }}>
                <AlertTriangle size={24} color="#F59E0B" />
                <span className="state-box-title" style={{ color: '#F8FAFC' }}>
                  Documento não enviado pelo instrutor
                </span>
                <span className="state-box-desc" style={{ color: '#94A3B8' }}>
                  O campo <code className="mono">{activeDocTab}</code> está nulo no banco. Use o
                  botão &ldquo;Pedir correção&rdquo; no topo para solicitar o reenvio.
                </span>
              </div>
            ) : currentDocUrl.toLowerCase().endsWith('.pdf') ? (
              <iframe
                src={currentDocUrl}
                title={activeDocTab}
                style={{ width: '100%', height: 540, border: 'none', borderRadius: 4, background: '#FFF' }}
              />
            ) : (
              <img
                src={currentDocUrl}
                alt={activeDocTab}
                style={{
                  maxWidth: '100%',
                  maxHeight: 540,
                  objectFit: 'contain',
                  borderRadius: 4,
                  border: '1px solid #334155',
                }}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
