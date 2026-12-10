import React, { useEffect, useState } from 'react';
import { MapPin, RefreshCw, Info, X } from 'lucide-react';
import {
  fetchMarketHeatmapData,
  formatCurrency,
} from '../../../infrastructure/services/adminQueries';

export default function MarketPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [layer, setLayer] = useState('ratio'); // 'demand' | 'supply' | 'ratio'
  const [selectedCell, setSelectedCell] = useState(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await fetchMarketHeatmapData();
      setData(res);
    } catch (err) {
      console.error('Erro ao carregar Mapa Oferta x Demanda:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Escala sequencial azul BePilot (Demanda ou Oferta) e divergente (Razão Demanda/Oferta)
  const getCellColor = (cell) => {
    if (!cell.meetsAnonymity) {
      return {
        bg: 'repeating-linear-gradient(45deg, #F1F5F9, #F1F5F9 6px, #E2E8F0 6px, #E2E8F0 12px)',
        text: '#64748B',
        border: '#CBD5E1',
      };
    }

    if (layer === 'demand') {
      const v = cell.students;
      if (v === 0) return { bg: '#F8FAFC', text: '#64748B', border: '#E2E8F0' };
      if (v <= 2) return { bg: '#E0E7FF', text: '#1E293B', border: '#BAC4F2' };
      if (v <= 5) return { bg: '#BAC4F2', text: '#1E293B', border: '#8B95E1' };
      if (v <= 10) return { bg: '#505FA6', text: '#FFFFFF', border: '#324488' };
      return { bg: '#324488', text: '#FFFFFF', border: '#172042' };
    }

    if (layer === 'supply') {
      const v = cell.instructors;
      if (v === 0) return { bg: '#F8FAFC', text: '#64748B', border: '#E2E8F0' };
      if (v === 1) return { bg: '#E0E7FF', text: '#1E293B', border: '#BAC4F2' };
      if (v <= 3) return { bg: '#8B95E1', text: '#FFFFFF', border: '#505FA6' };
      return { bg: '#324488', text: '#FFFFFF', border: '#172042' };
    }

    // layer === 'ratio' (Escala divergente: falta instrutor vs equilibrado vs sobra instrutor)
    if (cell.instructors === 0 && cell.students > 0) {
      return { bg: '#FEF2F2', text: '#991B1B', border: '#FECACA' }; // Falta crítica de oferta
    }
    if (cell.ratio > 3.0) {
      return { bg: '#FFFBEB', text: '#92400E', border: '#FDE68A' }; // Demanda > 3x oferta
    }
    if (cell.ratio >= 0.8 && cell.ratio <= 3.0) {
      return { bg: '#EEF2FF', text: '#324488', border: '#BAC4F2' }; // Zona equilibrada
    }
    return { bg: '#ECFDF5', text: '#065F46', border: '#A7F3D0' }; // Sobra de instrutores
  };

  if (loading || !data) {
    return (
      <div className="op-page">
        <div className="op-page-header">
          <div>
            <h1 className="op-page-title">Mercado — Mapa de Calor Oferta × Demanda Estática</h1>
            <p className="op-page-subtitle">Agregando coordenadas em grade de 1,1 km...</p>
          </div>
        </div>
        <div className="surface-card">
          <div className="state-box">
            <span className="state-box-title">Calculando células geográficas (LGPD k-anonymity &ge; 3)...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="op-page">
      <div className="op-page-header">
        <div>
          <h1 className="op-page-title">Mercado — Liquidez Hiperlocal e Golden Zones (RJ)</h1>
          <p className="op-page-subtitle">
            Cruzamento espacial de <code className="mono">student (is_active)</code> ×{' '}
            <code className="mono">instructor_ad (is_active)</code> em grade de ~1,1 km (2 casas decimais).
          </p>
        </div>
        <div className="op-header-actions">
          <button type="button" className="btn btn-secondary" onClick={loadData}>
            <RefreshCw size={13} />
            <span>Atualizar malha</span>
          </button>
        </div>
      </div>

      {/* Gatilhos de Expansão do Go-To-Market + Estado Honesto de search_log */}
      <div className="metric-strip">
        <div className="metric-cell">
          <span className="metric-label">
            <span>Alunos Ativos Geolocalizados</span>
            <span className="badge badge-primary">Demanda</span>
          </span>
          <span className="metric-value">{data.totals.activeStudentsWithGeo}</span>
          <span className="metric-context">Com latitude/longitude válidas em student</span>
        </div>

        <div className="metric-cell">
          <span className="metric-label">
            <span>Anúncios Ativos Geolocalizados</span>
            <span className="badge badge-primary">Oferta</span>
          </span>
          <span className="metric-value">{data.totals.activeAdsWithGeo}</span>
          <span className="metric-context">Com latitude/longitude válidas em instructor_ad</span>
        </div>

        <div className="metric-cell">
          <span className="metric-label">
            <span>Células Visíveis vs Suprimidas</span>
            <span className="badge badge-neutral">LGPD n &ge; 3</span>
          </span>
          <span className="metric-value">
            {data.visibleCells.length} vis. / {data.suppressedCellsCount} supr.
          </span>
          <span className="metric-context">
            Células com &lt;3 pessoas ocultadas por privacidade
          </span>
        </div>

        <div className="metric-cell">
          <span className="metric-label">
            <span>Taxa de Match &le; 24h (Meta &ge; 80%)</span>
            <span className="badge badge-warn">Pendente DB</span>
          </span>
          <span className="metric-value">Sem dados</span>
          <span className="metric-context">
            Requer tabela <code className="mono">search_log</code> (buscas sem horário)
          </span>
        </div>
      </div>

      {/* Controles de Camada e Legenda */}
      <div className="surface-card">
        <div className="filter-bar">
          <div className="filter-chips">
            <span style={{ fontWeight: 600, marginRight: 6 }}>Camada da Malha:</span>
            <button
              type="button"
              className={`chip ${layer === 'ratio' ? 'active' : ''}`}
              onClick={() => setLayer('ratio')}
            >
              Razão Demanda / Oferta (Divergente)
            </button>
            <button
              type="button"
              className={`chip ${layer === 'demand' ? 'active' : ''}`}
              onClick={() => setLayer('demand')}
            >
              Demanda — Alunos (Sequencial Azul)
            </button>
            <button
              type="button"
              className={`chip ${layer === 'supply' ? 'active' : ''}`}
              onClick={() => setLayer('supply')}
            >
              Oferta — Instrutores (Sequencial Azul)
            </button>
          </div>

          {/* Legenda Explícita com Faixas Reais */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 11.5 }}>
            {layer === 'ratio' ? (
              <>
                <span className="badge badge-crit">Sem instrutor (0 oferta)</span>
                <span className="badge badge-warn">&gt;3 alunos / instrutor (Falta oferta)</span>
                <span className="badge badge-primary">0,8 a 3,0 al./inst. (Equilibrado)</span>
                <span className="badge badge-ok">&lt;0,8 al./inst. (Sobra instrutor)</span>
              </>
            ) : (
              <>
                <span className="badge" style={{ background: '#E0E7FF', color: '#1E293B' }}>
                  1–2 pessoas
                </span>
                <span className="badge" style={{ background: '#8B95E1', color: '#FFF' }}>
                  3–5 pessoas
                </span>
                <span className="badge" style={{ background: '#324488', color: '#FFF' }}>
                  6+ pessoas
                </span>
              </>
            )}
            <span className="badge badge-neutral">Hachurado: &lt;3 pessoas (LGPD)</span>
          </div>
        </div>

        {/* Grade Visual + Tabela Equivalente de Zonas Lado a Lado */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 0 }}>
          {/* Visualização de Células Geográficas */}
          <div style={{ padding: 16, borderRight: '1px solid #E2E8F0' }}>
            <div className="surface-title" style={{ marginBottom: 10 }}>
              <MapPin size={14} color="#324488" />
              <span>Malha de Células Ativas (~1,1 km × 1,1 km)</span>
            </div>

            {data.allCells.length === 0 ? (
              <div className="state-box">
                <span className="state-box-title">Sem coordenadas ativas no banco</span>
                <span className="state-box-desc">
                  Nenhum registro de <code className="mono">student</code> ou{' '}
                  <code className="mono">instructor_ad</code> possui latitude/longitude preenchidas com{' '}
                  <code className="mono">is_active = true</code>.
                </span>
              </div>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(155px, 1fr))',
                  gap: 10,
                }}
              >
                {data.allCells.map((cell) => {
                  const styleSpec = getCellColor(cell);
                  return (
                    <button
                      key={cell.key}
                      type="button"
                      disabled={!cell.meetsAnonymity}
                      onClick={() => cell.meetsAnonymity && setSelectedCell(cell)}
                      style={{
                        background: styleSpec.bg,
                        color: styleSpec.text,
                        border: `1px solid ${styleSpec.border}`,
                        borderRadius: 6,
                        padding: '10px 12px',
                        textAlign: 'left',
                        cursor: cell.meetsAnonymity ? 'pointer' : 'not-allowed',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 4,
                      }}
                    >
                      <div
                        className="mono"
                        style={{
                          fontSize: 11,
                          opacity: 0.85,
                          display: 'flex',
                          justifyContent: 'space-between',
                        }}
                      >
                        <span>({cell.key})</span>
                        <span>n={cell.totalEntities}</span>
                      </div>

                      {cell.meetsAnonymity ? (
                        <>
                          <div style={{ fontWeight: 700, fontSize: 13 }}>
                            {cell.labelHint}
                          </div>
                          <div className="tabular-nums" style={{ fontSize: 12 }}>
                            <strong>{cell.students}</strong> al. × <strong>{cell.instructors}</strong>{' '}
                            inst.
                          </div>
                          <div className="mono" style={{ fontSize: 11 }}>
                            Razão: {cell.instructors === 0 ? 'Sem oferta' : `${cell.ratio} al/inst`}
                          </div>
                        </>
                      ) : (
                        <>
                          <div style={{ fontWeight: 600, fontSize: 12 }}>Célula Suprimida</div>
                          <div style={{ fontSize: 11 }}>
                            Amostra &lt; 3 pessoas (Proteção LGPD)
                          </div>
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Tabela Equivalente do Mapa (Acessibilidade e Decisão Rápida) */}
          <div>
            <div className="surface-header">
              <span className="surface-title">Ranking de Células (Apenas n &ge; 3)</span>
              <span className="surface-subtitle">Clique na linha para abrir detalhes da zona</span>
            </div>

            {data.visibleCells.length === 0 ? (
              <div className="state-box">
                <Info size={18} color="#64748B" />
                <span className="state-box-title">
                  Nenhuma célula atingiu o mínimo de anonimato (n &ge; 3)
                </span>
                <span className="state-box-desc">
                  Existem {data.suppressedCellsCount} célula(s) com 1 ou 2 cadastros que foram ocultadas para impedir isolamento individual (LGPD).
                </span>
              </div>
            ) : (
              <div className="op-table-wrap">
                <table className="op-table">
                  <thead>
                    <tr>
                      <th>Zona / Coordenada</th>
                      <th className="text-right">Alunos</th>
                      <th className="text-right">Instrutores</th>
                      <th className="text-right">Razão D/O</th>
                      <th className="text-right">Preço Médio</th>
                      <th>Diagnóstico</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.visibleCells.map((cell) => (
                      <tr
                        key={cell.key}
                        className="clickable-row"
                        onClick={() => setSelectedCell(cell)}
                      >
                        <td>
                          <div style={{ fontWeight: 600 }}>{cell.labelHint}</div>
                          <div className="mono text-muted" style={{ fontSize: 11 }}>
                            lat/lng: {cell.key}
                          </div>
                        </td>
                        <td className="text-right tabular-nums" style={{ fontWeight: 600 }}>
                          {cell.students}
                        </td>
                        <td className="text-right tabular-nums" style={{ fontWeight: 600 }}>
                          {cell.instructors}
                        </td>
                        <td className="text-right tabular-nums">
                          {cell.instructors === 0 ? '∞' : `${cell.ratio}x`}
                        </td>
                        <td className="text-right tabular-nums">
                          {cell.avgPrice ? formatCurrency(cell.avgPrice) : '—'}
                        </td>
                        <td>
                          {cell.instructors === 0 ? (
                            <span className="badge badge-crit">Recrutar instrutor</span>
                          ) : cell.ratio > 3 ? (
                            <span className="badge badge-warn">Alta demanda</span>
                          ) : (
                            <span className="badge badge-ok">Cobertura ativa</span>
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
      </div>

      {/* DRAWER LATERAL DE DETALHES DA ZONA */}
      {selectedCell && (
        <div className="drawer-backdrop" onClick={() => setSelectedCell(null)}>
          <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-header">
              <div>
                <div className="surface-title">Zona Geográfica — {selectedCell.labelHint}</div>
                <div className="surface-subtitle mono">
                  Célula ({selectedCell.key}) · Amostra agregada n={selectedCell.totalEntities}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-xs"
                onClick={() => setSelectedCell(null)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="drawer-body">
              <div className="kv-grid">
                <span className="kv-label">Alunos ativos na célula:</span>
                <span className="kv-val tabular-nums" style={{ fontWeight: 600 }}>
                  {selectedCell.students}
                </span>

                <span className="kv-label">Instrutores ativos:</span>
                <span className="kv-val tabular-nums" style={{ fontWeight: 600 }}>
                  {selectedCell.instructors}
                </span>

                <span className="kv-label">Objetivo dos alunos:</span>
                <span className="kv-val tabular-nums">
                  1ª Habilitação (LADV): {selectedCell.firstLicenseCount} | Perder Medo:{' '}
                  {selectedCell.overcomeFearCount}
                </span>

                <span className="kv-label">Câmbio da oferta local:</span>
                <span className="kv-val tabular-nums">
                  Automático: {selectedCell.automaticCount} | Manual: {selectedCell.manualCount}
                </span>

                <span className="kv-label">Ticket médio na célula:</span>
                <span className="kv-val tabular-nums">
                  {selectedCell.avgPrice ? formatCurrency(selectedCell.avgPrice) : 'Sem anúncios'}
                </span>
              </div>

              <div className="surface-card" style={{ padding: 12 }}>
                <div className="surface-title" style={{ marginBottom: 4 }}>
                  Demanda Reprimida (Buscas sem Horário)
                </div>
                <div className="text-muted" style={{ fontSize: 12 }}>
                  Sem dados de busca em tempo real para esta célula: a tabela{' '}
                  <code className="mono">search_log</code> ainda não foi criada no banco.
                </div>
              </div>
            </div>

            <div className="drawer-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setSelectedCell(null)}
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

