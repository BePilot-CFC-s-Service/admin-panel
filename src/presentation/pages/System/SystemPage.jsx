import React, { useState } from 'react';
import { ShieldAlert, FileCheck2, RefreshCw } from 'lucide-react';
import { getAuditLogs, formatDateTime } from '../../../infrastructure/services/adminQueries';

export default function SystemPage() {
  const [auditLogs, setAuditLogs] = useState(() => getAuditLogs());
  const [activeTab, setActiveTab] = useState('audit');

  const refreshLogs = () => {
    setAuditLogs(getAuditLogs());
  };

  return (
    <div className="op-page">
      <div className="op-page-header">
        <div>
          <h1 className="op-page-title">Sistema — Trilha de Auditoria, Segurança e Diagnóstico do Schema</h1>
          <p className="op-page-subtitle">
            Registro imutável de ações operacionais, conformidade LGPD e mapeamento das lacunas de banco documentadas na skill.
          </p>
        </div>
        <div className="op-header-actions">
          <button type="button" className="btn btn-secondary" onClick={refreshLogs}>
            <RefreshCw size={13} />
            <span>Atualizar logs</span>
          </button>
        </div>
      </div>

      <div className="module-tabs">
        <button
          type="button"
          className={`module-tab ${activeTab === 'audit' ? 'active' : ''}`}
          onClick={() => setActiveTab('audit')}
        >
          <FileCheck2 size={14} />
          <span>Log de Auditoria de Ações (admin_audit_log)</span>
          <span className="badge badge-primary tabular-nums">{auditLogs.length}</span>
        </button>

        <button
          type="button"
          className={`module-tab ${activeTab === 'security' ? 'active' : ''}`}
          onClick={() => setActiveTab('security')}
        >
          <ShieldAlert size={14} />
          <span>Checklist de Segurança e Lacunas do Banco (schema.md)</span>
        </button>
      </div>

      <div className="surface-card">
        {activeTab === 'audit' ? (
          auditLogs.length === 0 ? (
            <div className="state-box">
              <span className="state-box-title">Nenhuma mutação registrada nesta sessão ainda</span>
              <span className="state-box-desc">
                Toda aprovação de instrutor, revelação de CPF, estorno ou bloqueio gera automaticamente uma entrada auditável aqui.
              </span>
            </div>
          ) : (
            <div className="op-table-wrap">
              <table className="op-table">
                <thead>
                  <tr>
                    <th>Data / Hora</th>
                    <th>Operador</th>
                    <th>Ação</th>
                    <th>Entidade</th>
                    <th>Motivo Declarado</th>
                    <th>Antes → Depois</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="tabular-nums">{formatDateTime(log.at)}</td>
                      <td className="mono">{log.actor}</td>
                      <td>
                        <span className="badge badge-primary mono">{log.action}</span>
                      </td>
                      <td className="mono">
                        {log.entity} #{log.entity_id}
                      </td>
                      <td style={{ fontWeight: 500 }}>{log.reason}</td>
                      <td className="mono" style={{ fontSize: 11, maxWidth: 340 }}>
                        {JSON.stringify(log.after)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : (
          <div className="op-table-wrap">
            <table className="op-table">
              <thead>
                <tr>
                  <th>Controle / Requisito (Skill bepilot-painel-admin)</th>
                  <th>Camada</th>
                  <th>Status Atual</th>
                  <th>Observação Técnica</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style={{ fontWeight: 600 }}>
                    Omissão estrita de password_hash, asaas_api_key e refresh_token.token
                  </td>
                  <td className="mono">Front / Queries</td>
                  <td>
                    <span className="badge badge-ok">Ativo no Painel</span>
                  </td>
                  <td>
                    Queries usam INSTRUCTOR_SAFE_COLS e STUDENT_SAFE_COLS; nunca usam select(&apos;*&apos;) em tabelas de identidade.
                  </td>
                </tr>
                <tr>
                  <td style={{ fontWeight: 600 }}>Mascaramento padrão de CPF (***.456.789-**)</td>
                  <td className="mono">Front / LGPD</td>
                  <td>
                    <span className="badge badge-ok">Ativo c/ Log</span>
                  </td>
                  <td>Revelar o CPF exige clique explícito do operador e grava evento em auditoria.</td>
                </tr>
                <tr>
                  <td style={{ fontWeight: 600 }}>
                    Anonimização k-anonymity (n &ge; 3) no Mapa de Calor
                  </td>
                  <td className="mono">Mercado / LGPD</td>
                  <td>
                    <span className="badge badge-ok">Ativo no Painel</span>
                  </td>
                  <td>Células com menos de 3 registros são suprimidas (hachuradas) automaticamente.</td>
                </tr>
                <tr>
                  <td style={{ fontWeight: 600 }}>
                    Amostra mínima (n &ge; 5) para sinalização de Risco de Bypass
                  </td>
                  <td className="mono">Estatística</td>
                  <td>
                    <span className="badge badge-ok">Ativo no Painel</span>
                  </td>
                  <td>Instrutores com &lt;5 alunos maturados recebem selo &ldquo;Amostra pequena&rdquo;.</td>
                </tr>
                <tr>
                  <td style={{ fontWeight: 600 }}>
                    Remoção da policy select_all_for_anon USING (true) no Supabase
                  </td>
                  <td className="mono">Banco (RLS)</td>
                  <td>
                    <span className="badge badge-warn">Pendente Migração DB</span>
                  </td>
                  <td>Bloqueio de produção: fechar RLS antes de abrir o Alpha com usuários reais.</td>
                </tr>
                <tr>
                  <td style={{ fontWeight: 600 }}>
                    Tabelas search_log, verification_review, support_ticket e instructor_subscription
                  </td>
                  <td className="mono">Banco (DDL)</td>
                  <td>
                    <span className="badge badge-neutral">Próxima Fase DB</span>
                  </td>
                  <td>Mapeadas e com estados vazios honestos já preparados nas respectivas telas.</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
