import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams, useOutletContext } from 'react-router-dom';
import {
  Eye,
  EyeOff,
  CheckCircle2,
  Car,
  UserCheck,
  Clock,
  RefreshCw,
  X,
  ExternalLink,
  Ban,
  Search,
  ScanFace,
  Trash2,
} from 'lucide-react';
import { supabase } from '../../../infrastructure/supabase/supabase';
import {
  fetchValidationAndPeopleData,
  maskCpf,
  formatDateTime,
  formatDate,
  formatAge,
  formatCurrency,
  formatVehicleCategory,
  getInitials,
  resolveDocumentUrl,
  recordAuditAction,
} from '../../../infrastructure/services/adminQueries';

export default function PeoplePage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const outletCtx = useOutletContext() || {};
  const activeTab = searchParams.get('tab') || 'pending';
  const initialQuery = searchParams.get('q') || '';

  const [data, setData] = useState({
    instructors: [],
    pendingStudents: [],
    students: [],
    vehicles: [],
  });
  const [loading, setLoading] = useState(true);
  const [filterText, setFilterText] = useState(initialQuery);
  const [revealedCpfs, setRevealedCpfs] = useState({});

  const [selectedStudent, setSelectedStudent] = useState(null);
  const [selectedPendingStudent, setSelectedPendingStudent] = useState(null);
  const [selectedVehicle, setSelectedVehicle] = useState(null);
  const [resolvedDocLinks, setResolvedDocLinks] = useState({});
  const [actionReason, setActionReason] = useState('');

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await fetchValidationAndPeopleData();
      setData(res);
      if (outletCtx.refreshSidebarCounts) outletCtx.refreshSidebarCounts();
    } catch (err) {
      console.error('Erro ao carregar Pessoas:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    const qParam = searchParams.get('q');
    if (qParam !== null) setFilterText(qParam);
  }, [searchParams]);

  // Resolve URLs storage:// -> signed URL sempre que abre um drawer de aluno ou aluno pendente
  useEffect(() => {
    let cancelled = false;
    const resolveFor = async (urls) => {
      const entries = await Promise.all(
        Object.entries(urls).map(async ([k, v]) => [k, await resolveDocumentUrl(v)])
      );
      if (!cancelled) {
        setResolvedDocLinks(Object.fromEntries(entries));
      }
    };

    if (selectedPendingStudent) {
      resolveFor({
        front: selectedPendingStudent.front_image_url,
        back: selectedPendingStudent.back_image_url,
        selfie: selectedPendingStudent.selfie_image_url,
      });
    } else if (selectedStudent?.driverDocument) {
      resolveFor({
        front: selectedStudent.driverDocument.front_image_url,
        back: selectedStudent.driverDocument.back_image_url,
        selfie: selectedStudent.driverDocument.selfie_image_url,
      });
    } else {
      setResolvedDocLinks({});
    }

    return () => {
      cancelled = true;
    };
  }, [selectedPendingStudent, selectedStudent]);

  const setTab = (tab) => {
    setSearchParams({ tab });
  };

  const toggleRevealCpf = (entityType, id, cpf) => {
    const key = `${entityType}:${id}`;
    const willReveal = !revealedCpfs[key];
    setRevealedCpfs((prev) => ({ ...prev, [key]: willReveal }));
    if (willReveal) {
      recordAuditAction({
        action: 'REVEAL_CPF',
        entity: entityType,
        entityId: id,
        reason: 'Conferência documental pelo operador',
        before: maskCpf(cpf, false),
        after: 'CPF visualizado em tela',
      });
    }
  };

  const handleDiscardPendingStudent = async (ps) => {
    const reason =
      actionReason.trim() ||
      window.prompt(`Informe o motivo obrigatório para rejeitar/remover ${ps.name} de student_pendent:`);
    if (!reason) return;

    const { error } = await supabase.from('student_pendent').delete().eq('id', ps.id);
    if (error) {
      alert('Erro ao remover aluno pendente: ' + error.message);
      return;
    }

    recordAuditAction({
      action: 'STUDENT_PENDENT_REJECT',
      entity: 'student_pendent',
      entityId: ps.id,
      reason,
      before: { email: ps.email, student_type: ps.student_type, face_match_score: ps.face_match_score },
      after: { deleted: true },
    });

    setActionReason('');
    setSelectedPendingStudent(null);
    loadData();
  };

  const handleToggleStudentActive = async (student) => {
    const nextState = !student.is_active;
    const reason =
      actionReason.trim() ||
      window.prompt(
        `Informe o motivo para ${nextState ? 'ATIVAR' : 'DESATIVAR'} o aluno ${student.name}:`
      );
    if (!reason) return;

    const { error } = await supabase
      .from('student')
      .update({ is_active: nextState, updated_at: new Date().toISOString() })
      .eq('id', student.id);

    if (error) {
      alert('Erro ao atualizar aluno: ' + error.message);
      return;
    }

    recordAuditAction({
      action: nextState ? 'STUDENT_ACTIVATE' : 'STUDENT_DEACTIVATE',
      entity: 'student',
      entityId: student.id,
      reason,
      before: { is_active: student.is_active },
      after: { is_active: nextState },
    });

    setActionReason('');
    setSelectedStudent(null);
    loadData();
  };

  const handleToggleVehicleActive = async (vehicle) => {
    const nextState = !vehicle.is_active;
    const reason =
      actionReason.trim() ||
      window.prompt(
        `Motivo para ${nextState ? 'APROVAR/ATIVAR' : 'DESATIVAR'} o veículo placa ${vehicle.plate}:`
      );
    if (!reason) return;

    const { error } = await supabase
      .from('vehicle')
      .update({ is_active: nextState, updated_at: new Date().toISOString() })
      .eq('id', vehicle.id);

    if (error) {
      alert('Erro ao atualizar veículo: ' + error.message);
      return;
    }

    recordAuditAction({
      action: nextState ? 'VEHICLE_ACTIVATE' : 'VEHICLE_DEACTIVATE',
      entity: 'vehicle',
      entityId: vehicle.id,
      reason,
      before: { is_active: vehicle.is_active },
      after: { is_active: nextState },
    });

    setActionReason('');
    setSelectedVehicle(null);
    loadData();
  };

  const pendingInstructors = data.instructors.filter((i) => i.is_blocked === true);
  const activeInstructors = data.instructors.filter((i) => !i.is_blocked);

  const q = filterText.trim().toLowerCase();

  const filterInst = (list) =>
    list.filter((i) => {
      if (!q) return true;
      return (
        `${i.name || ''} ${i.last_name || ''}`.toLowerCase().includes(q) ||
        (i.email || '').toLowerCase().includes(q) ||
        (i.phone || '').toLowerCase().includes(q) ||
        (i.cpf || '').includes(q) ||
        String(i.id) === q
      );
    });

  const filteredPending = filterInst(pendingInstructors);
  const filteredActive = filterInst(activeInstructors);

  const filteredPendingStudents = data.pendingStudents.filter((ps) => {
    if (!q) return true;
    return (
      `${ps.name || ''} ${ps.last_name || ''}`.toLowerCase().includes(q) ||
      (ps.email || '').toLowerCase().includes(q) ||
      (ps.cpf || '').includes(q) ||
      (ps.city || '').toLowerCase().includes(q) ||
      String(ps.id) === q
    );
  });

  const filteredStudents = data.students.filter((s) => {
    if (!q) return true;
    return (
      `${s.name || ''} ${s.last_name || ''}`.toLowerCase().includes(q) ||
      (s.email || '').toLowerCase().includes(q) ||
      (s.phone || '').toLowerCase().includes(q) ||
      (s.cpf || '').includes(q) ||
      (s.cnh_number || '').includes(q) ||
      (s.ladv_number || '').includes(q) ||
      String(s.id) === q
    );
  });

  const filteredVehicles = data.vehicles.filter((v) => {
    if (!q) return true;
    return (
      (v.plate || '').toLowerCase().includes(q) ||
      (v.brand || '').toLowerCase().includes(q) ||
      (v.model || '').toLowerCase().includes(q) ||
      (v.instructorName || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="op-page">
      <div className="op-page-header">
        <div>
          <h1 className="op-page-title">Pessoas, Validações e Frota</h1>
          <p className="op-page-subtitle">
            Onboarding documental de instrutores, validação biométrica de alunos (<code className="mono">student_pendent</code>), CNH/LADV e veículos.
          </p>
        </div>
        <div className="op-header-actions">
          <button type="button" className="btn btn-secondary" onClick={loadData}>
            <RefreshCw size={13} />
            <span>Recarregar</span>
          </button>
        </div>
      </div>

      {/* Abas do Módulo */}
      <div className="module-tabs">
        <button
          type="button"
          className={`module-tab ${activeTab === 'pending' ? 'active' : ''}`}
          onClick={() => setTab('pending')}
        >
          <Clock size={14} />
          <span>Validação Instrutores</span>
          <span
            className={`badge ${
              pendingInstructors.length > 0 ? 'badge-warn' : 'badge-ok'
            } tabular-nums`}
          >
            {pendingInstructors.length}
          </span>
        </button>

        <button
          type="button"
          className={`module-tab ${activeTab === 'pending_students' ? 'active' : ''}`}
          onClick={() => setTab('pending_students')}
        >
          <ScanFace size={14} />
          <span>Validação Alunos (Pendentes)</span>
          <span
            className={`badge ${
              data.pendingStudents.length > 0 ? 'badge-warn' : 'badge-ok'
            } tabular-nums`}
          >
            {data.pendingStudents.length}
          </span>
        </button>

        <button
          type="button"
          className={`module-tab ${activeTab === 'instructors' ? 'active' : ''}`}
          onClick={() => setTab('instructors')}
        >
          <UserCheck size={14} />
          <span>Instrutores Ativos</span>
          <span className="badge badge-neutral tabular-nums">{activeInstructors.length}</span>
        </button>

        <button
          type="button"
          className={`module-tab ${activeTab === 'students' ? 'active' : ''}`}
          onClick={() => setTab('students')}
        >
          <span>Alunos Ativos</span>
          <span className="badge badge-neutral tabular-nums">{data.students.length}</span>
        </button>

        <button
          type="button"
          className={`module-tab ${activeTab === 'vehicles' ? 'active' : ''}`}
          onClick={() => setTab('vehicles')}
        >
          <Car size={14} />
          <span>Veículos</span>
          <span className="badge badge-neutral tabular-nums">{data.vehicles.length}</span>
        </button>
      </div>

      <div className="surface-card">
        <div className="filter-bar">
          <div className="filter-chips">
            <span className="badge badge-neutral mono">LGPD · CPF mascarado</span>
            <span className="surface-subtitle">
              {activeTab === 'pending' && `${filteredPending.length} instrutor(es) na fila`}
              {activeTab === 'pending_students' &&
                `${filteredPendingStudents.length} aluno(s) aguardando revisão biométrica`}
              {activeTab === 'instructors' && `${filteredActive.length} instrutor(es) ativo(s)`}
              {activeTab === 'students' && `${filteredStudents.length} aluno(s) registrado(s)`}
              {activeTab === 'vehicles' && `${filteredVehicles.length} veículo(s) cadastrado(s)`}
            </span>
          </div>
          <div className="search-input-wrap">
            <Search size={14} />
            <input
              type="text"
              className="filter-input"
              placeholder="Filtrar por nome, e-mail, placa, CNH ou CPF..."
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
            />
          </div>
        </div>

        {loading ? (
          <div className="skeleton-stack">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="skeleton-bar" style={{ width: `${96 - i * 4}%`, height: 22 }} />
            ))}
          </div>
        ) : activeTab === 'pending' ? (
          /* ABA 1: FILA DE VALIDAÇÃO DE INSTRUTORES */
          filteredPending.length === 0 ? (
            <div className="state-box">
              <CheckCircle2 size={20} color="var(--success)" />
              <span className="state-box-title">Fila de validação de instrutores zerada</span>
              <span className="state-box-desc">
                Nenhum instrutor pendente de aprovação documental no momento.
              </span>
            </div>
          ) : (
            <div className="op-table-wrap">
              <table className="op-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Instrutor</th>
                    <th>CPF</th>
                    <th>Cat. CNH</th>
                    <th>Docs</th>
                    <th>Avisos Automáticos</th>
                    <th>Espera</th>
                    <th className="text-right">Ação</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPending.map((inst) => {
                    const isRevealed = Boolean(revealedCpfs[`instructor:${inst.id}`]);
                    return (
                      <tr key={inst.id}>
                        <td className="mono">#{inst.id}</td>
                        <td>
                          <div className="person-cell">
                            <span className="avatar-chip">{getInitials(inst.name, inst.last_name)}</span>
                            <div>
                              <div style={{ fontWeight: 600 }}>
                                {inst.name} {inst.last_name}
                              </div>
                              <div className="text-muted" style={{ fontSize: 11.5 }}>
                                {inst.email} · {inst.phone}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="mono">
                          <span>{maskCpf(inst.cpf, isRevealed)}</span>
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs"
                            style={{ marginLeft: 4 }}
                            onClick={() => toggleRevealCpf('instructor', inst.id, inst.cpf)}
                            title={isRevealed ? 'Ocultar CPF' : 'Revelar CPF (grava auditoria)'}
                          >
                            {isRevealed ? <EyeOff size={12} /> : <Eye size={12} />}
                          </button>
                        </td>
                        <td className="mono">{inst.license_category || '—'}</td>
                        <td className="tabular-nums">
                          <span className={`badge ${inst.docsUploaded === 5 ? 'badge-ok' : 'badge-warn'}`}>
                            {inst.docsUploaded}/5
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                            {inst.warnings.length === 0 ? (
                              <span className="badge badge-ok">Sem alertas</span>
                            ) : (
                              inst.warnings.map((w, idx) => (
                                <span
                                  key={idx}
                                  className={`badge ${
                                    w.severity === 'crit' ? 'badge-crit' : 'badge-warn'
                                  }`}
                                >
                                  {w.label}
                                </span>
                              ))
                            )}
                          </div>
                        </td>
                        <td className="tabular-nums" title={formatDateTime(inst.created_at)}>
                          {formatAge(inst.created_at)}
                        </td>
                        <td className="text-right">
                          <button
                            type="button"
                            className="btn btn-primary btn-xs"
                            onClick={() => navigate(`/people/instructor/${inst.id}`)}
                          >
                            Revisar lado a lado
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : activeTab === 'pending_students' ? (
          /* ABA 2: FILA REAL DE ALUNOS PENDENTES (student_pendent) */
          filteredPendingStudents.length === 0 ? (
            <div className="state-box">
              <CheckCircle2 size={20} color="var(--success)" />
              <span className="state-box-title">Nenhum aluno na fila student_pendent</span>
              <span className="state-box-desc">
                Novos cadastros de alunos enviados pelo app com validação facial aparecerão aqui.
              </span>
            </div>
          ) : (
            <div className="op-table-wrap">
              <table className="op-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Aluno Pendente</th>
                    <th>CPF</th>
                    <th>Tipo / Documento</th>
                    <th>Biometria (Face Match)</th>
                    <th>Cidade / UF</th>
                    <th>Avisos</th>
                    <th>Espera</th>
                    <th className="text-right">Ação</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPendingStudents.map((ps) => {
                    const isRevealed = Boolean(revealedCpfs[`student_pendent:${ps.id}`]);
                    const score = ps.faceMatchScoreNum;
                    return (
                      <tr
                        key={ps.id}
                        className="clickable-row"
                        onClick={() => setSelectedPendingStudent(ps)}
                      >
                        <td className="mono">#{ps.id}</td>
                        <td>
                          <div className="person-cell">
                            <span className="avatar-chip">{getInitials(ps.name, ps.last_name)}</span>
                            <div>
                              <div style={{ fontWeight: 600 }}>
                                {ps.name} {ps.last_name}
                              </div>
                              <div className="text-muted" style={{ fontSize: 11.5 }}>
                                {ps.email}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="mono" onClick={(e) => e.stopPropagation()}>
                          <span>{maskCpf(ps.cpf, isRevealed)}</span>
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs"
                            onClick={() => toggleRevealCpf('student_pendent', ps.id, ps.cpf)}
                          >
                            {isRevealed ? <EyeOff size={12} /> : <Eye size={12} />}
                          </button>
                        </td>
                        <td className="mono">
                          <div>
                            <span className="badge badge-primary">{ps.student_type}</span>{' '}
                            Cat. {ps.license_category}
                          </div>
                          <div className="text-muted" style={{ fontSize: 11, marginTop: 2 }}>
                            {ps.cnh_number
                              ? `CNH ${ps.cnh_number}`
                              : ps.ladv_number
                              ? `LADV ${ps.ladv_number}`
                              : ps.renach_number
                              ? `RENACH ${ps.renach_number}`
                              : '—'}
                          </div>
                        </td>
                        <td style={{ minWidth: 130 }}>
                          {score === null ? (
                            <span className="badge badge-neutral">Sem score</span>
                          ) : (
                            <div>
                              <span
                                className={`badge ${
                                  score >= 85 ? 'badge-ok' : score >= 70 ? 'badge-warn' : 'badge-crit'
                                } tabular-nums`}
                              >
                                {score.toFixed(1)}% match
                              </span>
                              <div className="bp-progress">
                                <div
                                  className="bp-progress-fill"
                                  style={{
                                    width: `${Math.min(100, Math.max(0, score))}%`,
                                    background:
                                      score >= 85
                                        ? 'var(--success)'
                                        : score >= 70
                                        ? 'var(--warning)'
                                        : 'var(--danger)',
                                  }}
                                />
                              </div>
                            </div>
                          )}
                        </td>
                        <td>
                          {ps.city || '—'}/{ps.state || '—'}
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                            {ps.warnings.length === 0 ? (
                              <span className="badge badge-ok">Conferido</span>
                            ) : (
                              ps.warnings.map((w, idx) => (
                                <span
                                  key={idx}
                                  className={`badge ${
                                    w.severity === 'crit' ? 'badge-crit' : 'badge-warn'
                                  }`}
                                >
                                  {w.label}
                                </span>
                              ))
                            )}
                          </div>
                        </td>
                        <td className="tabular-nums" title={formatDateTime(ps.created_at)}>
                          {formatAge(ps.created_at)}
                        </td>
                        <td className="text-right" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            className="btn btn-primary btn-xs"
                            onClick={() => setSelectedPendingStudent(ps)}
                          >
                            Inspecionar
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : activeTab === 'instructors' ? (
          /* ABA 3: INSTRUTORES ATIVOS */
          filteredActive.length === 0 ? (
            <div className="state-box">
              <span className="state-box-title">Nenhum instrutor ativo encontrado</span>
            </div>
          ) : (
            <div className="op-table-wrap">
              <table className="op-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Instrutor</th>
                    <th>CPF</th>
                    <th>Cidade / UF</th>
                    <th>Subconta Asaas</th>
                    <th>Anúncio / Preço</th>
                    <th>Veículos</th>
                    <th>Avisos</th>
                    <th className="text-right">Ação</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredActive.map((inst) => {
                    const isRevealed = Boolean(revealedCpfs[`instructor:${inst.id}`]);
                    return (
                      <tr key={inst.id}>
                        <td className="mono">#{inst.id}</td>
                        <td>
                          <div className="person-cell">
                            <span className="avatar-chip">{getInitials(inst.name, inst.last_name)}</span>
                            <div>
                              <div style={{ fontWeight: 600 }}>
                                {inst.name} {inst.last_name}
                              </div>
                              <div className="text-muted" style={{ fontSize: 11.5 }}>
                                {inst.email} · {inst.phone}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="mono">
                          <span>{maskCpf(inst.cpf, isRevealed)}</span>
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs"
                            onClick={() => toggleRevealCpf('instructor', inst.id, inst.cpf)}
                          >
                            {isRevealed ? <EyeOff size={12} /> : <Eye size={12} />}
                          </button>
                        </td>
                        <td>
                          {inst.city ? `${inst.city}/${inst.state || ''}` : '—'}
                        </td>
                        <td className="mono">
                          {inst.asaas_wallet_id ? (
                            <span className="badge badge-ok">
                              {String(inst.asaas_wallet_id).slice(0, 10)}...
                            </span>
                          ) : (
                            <span className="badge badge-warn">Ausente</span>
                          )}
                        </td>
                        <td className="tabular-nums">
                          {inst.ad ? (
                            <span>
                              <span
                                className={`badge ${inst.ad.is_active ? 'badge-ok' : 'badge-neutral'}`}
                              >
                                {inst.ad.is_active ? 'Ativo' : 'Pausado'}
                              </span>{' '}
                              {formatCurrency(inst.ad.class_price)} ({inst.ad.radius_km || 0} km)
                            </span>
                          ) : (
                            <span className="text-muted">Sem anúncio</span>
                          )}
                        </td>
                        <td className="tabular-nums">{inst.vehicles.length}</td>
                        <td>
                          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                            {inst.warnings.map((w, idx) => (
                              <span
                                key={idx}
                                className={`badge ${
                                  w.severity === 'crit' ? 'badge-crit' : 'badge-warn'
                                }`}
                              >
                                {w.label}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="text-right">
                          <button
                            type="button"
                            className="btn btn-secondary btn-xs"
                            onClick={() => navigate(`/people/instructor/${inst.id}`)}
                          >
                            Ficha / Bloquear
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : activeTab === 'students' ? (
          /* ABA 4: ALUNOS ATIVOS & DRIVER_DOCUMENT */
          filteredStudents.length === 0 ? (
            <div className="state-box">
              <span className="state-box-title">Nenhum aluno encontrado</span>
            </div>
          ) : (
            <div className="op-table-wrap">
              <table className="op-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Aluno</th>
                    <th>CPF</th>
                    <th>Objetivo</th>
                    <th>CNH / LADV / RENACH</th>
                    <th>Validade Doc</th>
                    <th>Status</th>
                    <th>Avisos</th>
                    <th className="text-right">Ação</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.map((stu) => {
                    const isRevealed = Boolean(revealedCpfs[`student:${stu.id}`]);
                    const doc = stu.driverDocument;
                    const docNumberLabel = stu.cnh_number
                      ? `CNH ${stu.cnh_number}`
                      : stu.ladv_number
                      ? `LADV ${stu.ladv_number}`
                      : stu.renach_number
                      ? `RENACH ${stu.renach_number}`
                      : null;

                    return (
                      <tr key={stu.id}>
                        <td className="mono">#{stu.id}</td>
                        <td>
                          <div className="person-cell">
                            <span className="avatar-chip">{getInitials(stu.name, stu.last_name)}</span>
                            <div>
                              <div style={{ fontWeight: 600 }}>
                                {stu.name} {stu.last_name}
                              </div>
                              <div className="text-muted" style={{ fontSize: 11.5 }}>
                                {stu.email} {stu.phone ? `· ${stu.phone}` : ''}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="mono">
                          <span>{maskCpf(stu.cpf, isRevealed)}</span>
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs"
                            onClick={() => toggleRevealCpf('student', stu.id, stu.cpf)}
                          >
                            {isRevealed ? <EyeOff size={12} /> : <Eye size={12} />}
                          </button>
                        </td>
                        <td>
                          <span className="badge badge-primary mono">
                            {stu.objective === 'FIRST_LICENSE'
                              ? '1ª Habilitação'
                              : stu.objective === 'OVERCOME_FEAR'
                              ? 'Habilitado'
                              : stu.objective || '—'}
                          </span>
                        </td>
                        <td className="mono">
                          {docNumberLabel ? (
                            <span>
                              {docNumberLabel}
                              {doc?.category ? ` (${doc.category})` : ''}
                            </span>
                          ) : doc ? (
                            <span>{doc.has_cnh ? `CNH (${doc.category || '—'})` : 'LADV enviada'}</span>
                          ) : (
                            <span className="text-muted">Não informado</span>
                          )}
                        </td>
                        <td className="tabular-nums">
                          {doc?.validity ? formatDate(doc.validity) : '—'}
                        </td>
                        <td>
                          <span className={`badge ${stu.is_active ? 'badge-ok' : 'badge-crit'}`}>
                            <span className="status-dot" />
                            {stu.is_active ? 'Ativo' : 'Inativo'}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                            {stu.warnings.map((w, idx) => (
                              <span
                                key={idx}
                                className={`badge ${
                                  w.severity === 'crit'
                                    ? 'badge-crit'
                                    : w.severity === 'warn'
                                    ? 'badge-warn'
                                    : 'badge-neutral'
                                }`}
                              >
                                {w.label}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="text-right">
                          <button
                            type="button"
                            className="btn btn-secondary btn-xs"
                            onClick={() => setSelectedStudent(stu)}
                          >
                            Inspecionar
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : (
          /* ABA 5: VEÍCULOS */
          filteredVehicles.length === 0 ? (
            <div className="state-box">
              <span className="state-box-title">Nenhum veículo cadastrado</span>
            </div>
          ) : (
            <div className="op-table-wrap">
              <table className="op-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Placa</th>
                    <th>Marca / Modelo / Ano</th>
                    <th>Instrutor</th>
                    <th>Categoria × CNH</th>
                    <th>Câmbio / Pedais</th>
                    <th>Status</th>
                    <th>Avisos</th>
                    <th className="text-right">Ação</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredVehicles.map((v) => (
                    <tr key={v.id}>
                      <td className="mono">#{v.id}</td>
                      <td>
                        <span className="badge badge-neutral mono">{v.plate || '—'}</span>
                      </td>
                      <td style={{ fontWeight: 600 }}>
                        {v.brand} {v.model} ({v.year || '—'}) · {v.color || ''}
                      </td>
                      <td>{v.instructorName}</td>
                      <td className="mono">
                        {formatVehicleCategory(v.category)} / CNH {v.instructorLicenseCat}
                      </td>
                      <td>
                        <span className="badge badge-primary">
                          {v.transmission === 'Automatic'
                            ? 'Automático'
                            : v.transmission === 'SemiAutomatic'
                            ? 'Semi-Auto'
                            : 'Manual'}
                        </span>{' '}
                        <span className={`badge ${v.is_dual_controls ? 'badge-ok' : 'badge-warn'}`}>
                          {v.is_dual_controls ? 'Duplo Comando' : 'Sem Duplo'}
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${v.is_active ? 'badge-ok' : 'badge-crit'}`}>
                          <span className="status-dot" />
                          {v.is_active ? 'Liberado' : 'Bloqueado'}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                          {v.warnings.map((w, idx) => (
                            <span
                              key={idx}
                              className={`badge ${
                                w.severity === 'crit' ? 'badge-crit' : 'badge-warn'
                              }`}
                            >
                              {w.label}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="text-right">
                        <button
                          type="button"
                          className="btn btn-secondary btn-xs"
                          onClick={() => setSelectedVehicle(v)}
                        >
                          Ver fotos
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}
      </div>

      {/* DRAWER: ALUNO PENDENTE (student_pendent) */}
      {selectedPendingStudent && (
        <div className="drawer-backdrop" onClick={() => setSelectedPendingStudent(null)}>
          <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-header">
              <div>
                <div className="surface-title">
                  Aluno Pendente #{selectedPendingStudent.id} — {selectedPendingStudent.name}{' '}
                  {selectedPendingStudent.last_name}
                </div>
                <div className="surface-subtitle">
                  Validação biométrica e documental (tabela <code className="mono">student_pendent</code>)
                </div>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                onClick={() => setSelectedPendingStudent(null)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="drawer-body">
              <div className="kv-grid">
                <span className="kv-label">Tipo / Categoria:</span>
                <span className="kv-val mono">
                  {selectedPendingStudent.student_type} · Cat. {selectedPendingStudent.license_category}
                </span>
                <span className="kv-label">CPF (Mascarado):</span>
                <span className="kv-val mono">{maskCpf(selectedPendingStudent.cpf)}</span>
                <span className="kv-label">E-mail:</span>
                <span className="kv-val">{selectedPendingStudent.email}</span>
                <span className="kv-label">Nascimento:</span>
                <span className="kv-val tabular-nums">{formatDate(selectedPendingStudent.birth_date)}</span>
                <span className="kv-label">CNH / LADV / RENACH:</span>
                <span className="kv-val mono">
                  {selectedPendingStudent.cnh_number || '—'} /{' '}
                  {selectedPendingStudent.ladv_number || '—'} /{' '}
                  {selectedPendingStudent.renach_number || '—'}
                </span>
                <span className="kv-label">Endereço:</span>
                <span className="kv-val">
                  {selectedPendingStudent.street}, {selectedPendingStudent.number} —{' '}
                  {selectedPendingStudent.city}/{selectedPendingStudent.state} (CEP{' '}
                  {selectedPendingStudent.zip_code})
                </span>
                <span className="kv-label">Face Match Score:</span>
                <span className="kv-val tabular-nums" style={{ fontWeight: 700 }}>
                  {selectedPendingStudent.faceMatchScoreNum != null
                    ? `${selectedPendingStudent.faceMatchScoreNum.toFixed(1)}% (validado em ${formatDateTime(
                        selectedPendingStudent.face_validated_at
                      )})`
                    : 'Não calculado'}
                </span>
                <span className="kv-label">Termos aceitos:</span>
                <span className="kv-val mono">
                  v{selectedPendingStudent.terms_version} em{' '}
                  {formatDateTime(selectedPendingStudent.terms_accepted_at)}
                </span>
              </div>

              <div className="surface-card" style={{ padding: 12 }}>
                <div className="surface-title" style={{ marginBottom: 10 }}>
                  Documentos &amp; Selfie (Frente, Verso, Prova de Vida)
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {resolvedDocLinks.front && (
                    <a
                      href={resolvedDocLinks.front}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-secondary btn-xs"
                    >
                      <ExternalLink size={12} /> Frente do Documento
                    </a>
                  )}
                  {resolvedDocLinks.back && (
                    <a
                      href={resolvedDocLinks.back}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-secondary btn-xs"
                    >
                      <ExternalLink size={12} /> Verso do Documento
                    </a>
                  )}
                  {resolvedDocLinks.selfie && (
                    <a
                      href={resolvedDocLinks.selfie}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-secondary btn-xs"
                    >
                      <ExternalLink size={12} /> Selfie Biométrica
                    </a>
                  )}
                </div>
              </div>

              <div>
                <label className="kv-label" style={{ display: 'block', marginBottom: 4 }}>
                  Motivo de recusa/descarte (obrigatório p/ auditoria):
                </label>
                <input
                  type="text"
                  className="filter-input"
                  style={{ width: '100%' }}
                  placeholder="Ex: Score facial abaixo do corte / Documento ilegível..."
                  value={actionReason}
                  onChange={(e) => setActionReason(e.target.value)}
                />
              </div>
            </div>

            <div className="drawer-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setSelectedPendingStudent(null)}
              >
                Fechar
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => handleDiscardPendingStudent(selectedPendingStudent)}
              >
                <Trash2 size={13} />
                <span>Rejeitar da Fila</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DRAWER: ALUNO ATIVO E DRIVER_DOCUMENT */}
      {selectedStudent && (
        <div className="drawer-backdrop" onClick={() => setSelectedStudent(null)}>
          <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-header">
              <div>
                <div className="surface-title">
                  Aluno #{selectedStudent.id} — {selectedStudent.name} {selectedStudent.last_name}
                </div>
                <div className="surface-subtitle">
                  Verificação de CNH / LADV e status da conta
                </div>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                onClick={() => setSelectedStudent(null)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="drawer-body">
              <div className="kv-grid">
                <span className="kv-label">Nome completo:</span>
                <span className="kv-val">
                  {selectedStudent.name} {selectedStudent.last_name}
                </span>
                <span className="kv-label">CPF (Mascarado):</span>
                <span className="kv-val mono">{maskCpf(selectedStudent.cpf)}</span>
                <span className="kv-label">E-mail / Telefone:</span>
                <span className="kv-val">
                  {selectedStudent.email} {selectedStudent.phone ? `· ${selectedStudent.phone}` : ''}
                </span>
                <span className="kv-label">Objetivo declarado:</span>
                <span className="kv-val mono">{selectedStudent.objective || '—'}</span>
                <span className="kv-label">CNH / LADV / RENACH:</span>
                <span className="kv-val mono">
                  {selectedStudent.cnh_number || '—'} / {selectedStudent.ladv_number || '—'} /{' '}
                  {selectedStudent.renach_number || '—'}
                </span>
                <span className="kv-label">Endereço:</span>
                <span className="kv-val">
                  {selectedStudent.street
                    ? `${selectedStudent.street}, ${selectedStudent.number || 's/n'} — ${
                        selectedStudent.city || ''
                      }/${selectedStudent.state || ''}`
                    : 'Não informado'}
                </span>
                <span className="kv-label">Raio de busca:</span>
                <span className="kv-val tabular-nums">{selectedStudent.radius_km ?? '—'} km</span>
              </div>

              <div className="surface-card" style={{ padding: 12 }}>
                <div className="surface-title" style={{ marginBottom: 8 }}>
                  Dados em driver_document
                </div>
                {!selectedStudent.driverDocument ? (
                  <div className="text-muted">
                    Este aluno ainda não enviou registro na tabela driver_document.
                  </div>
                ) : (
                  <>
                    <div className="kv-grid" style={{ marginBottom: 12 }}>
                      <span className="kv-label">Possui CNH:</span>
                      <span className="kv-val">
                        {selectedStudent.driverDocument.has_cnh ? 'Sim (Habilitado)' : 'Não (LADV)'}
                      </span>
                      <span className="kv-label">Categoria / Órgão:</span>
                      <span className="kv-val mono">
                        {selectedStudent.driverDocument.category || '—'} /{' '}
                        {selectedStudent.driverDocument.issuing_authority || '—'}
                      </span>
                      <span className="kv-label">Emissão / Validade:</span>
                      <span className="kv-val tabular-nums">
                        {formatDate(selectedStudent.driverDocument.emission_date)} →{' '}
                        {formatDate(selectedStudent.driverDocument.validity)}
                      </span>
                    </div>

                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {resolvedDocLinks.front && (
                        <a
                          href={resolvedDocLinks.front}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-secondary btn-xs"
                        >
                          <ExternalLink size={12} /> Frente Documento
                        </a>
                      )}
                      {resolvedDocLinks.back && (
                        <a
                          href={resolvedDocLinks.back}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-secondary btn-xs"
                        >
                          <ExternalLink size={12} /> Verso Documento
                        </a>
                      )}
                      {resolvedDocLinks.selfie && (
                        <a
                          href={resolvedDocLinks.selfie}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-secondary btn-xs"
                        >
                          <ExternalLink size={12} /> Selfie com Documento
                        </a>
                      )}
                    </div>
                  </>
                )}
              </div>

              <div>
                <label className="kv-label" style={{ display: 'block', marginBottom: 4 }}>
                  Motivo da alteração de status (obrigatório p/ auditoria):
                </label>
                <input
                  type="text"
                  className="filter-input"
                  style={{ width: '100%' }}
                  placeholder="Ex: CNH validada / LADV ilegível..."
                  value={actionReason}
                  onChange={(e) => setActionReason(e.target.value)}
                />
              </div>
            </div>

            <div className="drawer-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setSelectedStudent(null)}
              >
                Fechar
              </button>
              <button
                type="button"
                className={`btn ${selectedStudent.is_active ? 'btn-danger' : 'btn-success'}`}
                onClick={() => handleToggleStudentActive(selectedStudent)}
              >
                <Ban size={13} />
                <span>{selectedStudent.is_active ? 'Desativar Aluno' : 'Ativar Aluno'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DRAWER: INSPEÇÃO DE VEÍCULO */}
      {selectedVehicle && (
        <div className="drawer-backdrop" onClick={() => setSelectedVehicle(null)}>
          <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-header">
              <div>
                <div className="surface-title">
                  Veículo #{selectedVehicle.id} — Placa {selectedVehicle.plate}
                </div>
                <div className="surface-subtitle">
                  Instrutor responsável: {selectedVehicle.instructorName}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                onClick={() => setSelectedVehicle(null)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="drawer-body">
              <div className="kv-grid">
                <span className="kv-label">Marca / Modelo:</span>
                <span className="kv-val">
                  {selectedVehicle.brand} {selectedVehicle.model}
                </span>
                <span className="kv-label">Ano / Cor:</span>
                <span className="kv-val">
                  {selectedVehicle.year} · {selectedVehicle.color}
                </span>
                <span className="kv-label">Categoria × CNH:</span>
                <span className="kv-val mono">
                  {formatVehicleCategory(selectedVehicle.category)} × CNH{' '}
                  {selectedVehicle.instructorLicenseCat}
                </span>
                <span className="kv-label">Transmissão:</span>
                <span className="kv-val">{selectedVehicle.transmission}</span>
                <span className="kv-label">Duplo Comando:</span>
                <span className="kv-val">
                  {selectedVehicle.is_dual_controls ? 'Sim (Homologado)' : 'Não'}
                </span>
              </div>

              <div className="surface-card" style={{ padding: 12 }}>
                <div className="surface-title" style={{ marginBottom: 6 }}>
                  Imagens do Veículo (vehicle.img_urls)
                </div>
                {!selectedVehicle.img_urls ? (
                  <div className="text-muted">Nenhuma URL de imagem registrada em img_urls.</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {String(selectedVehicle.img_urls)
                      .split(',')
                      .map((u) => u.trim())
                      .filter(Boolean)
                      .map((url, idx) => (
                        <a
                          key={idx}
                          href={url}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-secondary btn-xs"
                        >
                          <ExternalLink size={12} /> Abrir foto #{idx + 1} do veículo
                        </a>
                      ))}
                  </div>
                )}
              </div>

              <div>
                <label className="kv-label" style={{ display: 'block', marginBottom: 4 }}>
                  Motivo da aprovação ou bloqueio do veículo (auditoria):
                </label>
                <input
                  type="text"
                  className="filter-input"
                  style={{ width: '100%' }}
                  placeholder="Ex: CRLV e fotos conferidas / Ano fora do padrão..."
                  value={actionReason}
                  onChange={(e) => setActionReason(e.target.value)}
                />
              </div>
            </div>

            <div className="drawer-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setSelectedVehicle(null)}
              >
                Fechar
              </button>
              <button
                type="button"
                className={`btn ${selectedVehicle.is_active ? 'btn-danger' : 'btn-success'}`}
                onClick={() => handleToggleVehicleActive(selectedVehicle)}
              >
                {selectedVehicle.is_active ? 'Bloquear Veículo' : 'Liberar Veículo'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
