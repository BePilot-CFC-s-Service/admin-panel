import React, { useEffect, useState } from 'react';
import { TrendingUp, Star, Share2, Lightbulb, Plus, RefreshCw } from 'lucide-react';
import { supabase } from '../../../infrastructure/supabase/supabase';
import {
  INSTRUCTOR_SAFE_COLS,
  STUDENT_SAFE_COLS,
  formatDateTime,
  formatDate,
  recordAuditAction,
} from '../../../infrastructure/services/adminQueries';

const IDEAS_STORAGE_KEY = 'bepilot_admin_idea_inbox_v1';

export default function GrowthPage() {
  const [activeTab, setActiveTab] = useState('funnel');
  const [cohorts, setCohorts] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [referrals, setReferrals] = useState([]);
  const [ideas, setIdeas] = useState(() => {
    try {
      const saved = localStorage.getItem(IDEAS_STORAGE_KEY);
      return saved
        ? JSON.parse(saved)
        : [
            {
              id: 'idea-1',
              source: 'Instagram Stories',
              tag: 'Medo de Baliza',
              text: 'Enquete nos Stories: 68% pediram filtro por carro automático e treino específico no percurso da Ilha/Tijuca.',
              status: 'Planejada',
              created_at: new Date().toISOString(),
            },
          ];
    } catch {
      return [];
    }
  });
  const [newIdeaSource, setNewIdeaSource] = useState('Instagram Stories');
  const [newIdeaTag, setNewIdeaTag] = useState('Demanda Bairro');
  const [newIdeaText, setNewIdeaText] = useState('');
  const [loading, setLoading] = useState(true);

  const loadGrowthData = async () => {
    try {
      setLoading(true);
      const [stuRes, lesRes, revRes, instRes] = await Promise.all([
        supabase.from('student').select(STUDENT_SAFE_COLS).order('created_at', { ascending: false }),
        supabase.from('lesson').select('id, student_id, instructor_id, status, student_feedback, instructor_stars'),
        supabase.from('review').select('*').order('created_at', { ascending: false }),
        supabase.from('instructor').select(INSTRUCTOR_SAFE_COLS),
      ]);

      const students = stuRes.data || [];
      const lessons = lesRes.data || [];
      const rawReviews = revRes.data || [];
      const instructors = instRes.data || [];

      const instMap = new Map(instructors.map((i) => [i.id, i]));
      const stuMap = new Map(students.map((s) => [s.id, s]));

      // 1. Funil de Coorte Semanal (metrics-sql.md: Cadastro -> 1ª Solicitação -> 1ª Aula Concluída)
      const requestedStudents = new Set(lessons.map((l) => l.student_id));
      const completedStudents = new Set(
        lessons.filter((l) => l.status === 'Completed').map((l) => l.student_id)
      );

      const weekBuckets = new Map();
      students.forEach((s) => {
        if (!s.created_at) return;
        const d = new Date(s.created_at);
        const day = d.getDay();
        const diff = d.getDate() - day + (day === 0 ? -6 : 1);
        const monday = new Date(d.setDate(diff));
        const key = monday.toISOString().slice(0, 10);

        const bucket = weekBuckets.get(key) || {
          cohort: key,
          signedUp: 0,
          requested: 0,
          completedFirst: 0,
        };
        bucket.signedUp += 1;
        if (requestedStudents.has(s.id)) bucket.requested += 1;
        if (completedStudents.has(s.id)) bucket.completedFirst += 1;
        weekBuckets.set(key, bucket);
      });

      const cohortList = Array.from(weekBuckets.values()).sort((a, b) =>
        b.cohort.localeCompare(a.cohort)
      );
      setCohorts(cohortList);

      // 2. Avaliações Pós-Aula
      setReviews(
        rawReviews.map((r) => {
          const inst = instMap.get(r.instructor_id);
          const stu = stuMap.get(r.student_id);
          return {
            ...r,
            instructorName: inst ? `${inst.name} ${inst.last_name || ''}`.trim() : `#${r.instructor_id}`,
            studentName: stu ? `${stu.name} ${stu.last_name || ''}`.trim() : `#${r.student_id}`,
          };
        })
      );

      // 3. Programa de Indicações (referral_code / total_referrals)
      const refList = instructors
        .filter((i) => i.referral_code || (i.total_referrals && i.total_referrals > 0))
        .sort((a, b) => (b.total_referrals || 0) - (a.total_referrals || 0));
      setReferrals(refList);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGrowthData();
  }, []);

  const handleAddIdea = (e) => {
    e.preventDefault();
    if (!newIdeaText.trim()) return;
    const item = {
      id: `idea-${Date.now()}`,
      source: newIdeaSource,
      tag: newIdeaTag,
      text: newIdeaText.trim(),
      status: 'Nova',
      created_at: new Date().toISOString(),
    };
    const updated = [item, ...ideas];
    setIdeas(updated);
    localStorage.setItem(IDEAS_STORAGE_KEY, JSON.stringify(updated));
    recordAuditAction({
      action: 'IDEA_INBOX_ADD',
      entity: 'idea_inbox',
      entityId: item.id,
      reason: `Feedback capturado via ${newIdeaSource}`,
      after: item,
    });
    setNewIdeaText('');
  };

  const handleCycleIdeaStatus = (id) => {
    const order = ['Nova', 'Analisando', 'Planejada', 'Feita'];
    const updated = ideas.map((it) => {
      if (it.id !== id) return it;
      const next = order[(order.indexOf(it.status) + 1) % order.length];
      return { ...it, status: next };
    });
    setIdeas(updated);
    localStorage.setItem(IDEAS_STORAGE_KEY, JSON.stringify(updated));
  };

  return (
    <div className="op-page">
      <div className="op-page-header">
        <div>
          <h1 className="op-page-title">Crescimento — Funil, Avaliações, Indicações & Caixa de Ideias</h1>
          <p className="op-page-subtitle">
            Coortes semanais de conversão de alunos, avaliações pós-aula, indicações de instrutores e captura de ideias do Instagram/App.
          </p>
        </div>
        <div className="op-header-actions">
          <button type="button" className="btn btn-secondary" onClick={loadGrowthData}>
            <RefreshCw size={13} />
            <span>Atualizar</span>
          </button>
        </div>
      </div>

      <div className="module-tabs">
        <button
          type="button"
          className={`module-tab ${activeTab === 'funnel' ? 'active' : ''}`}
          onClick={() => setActiveTab('funnel')}
        >
          <TrendingUp size={14} />
          <span>Funil de Aquisição (Coorte Semanal)</span>
        </button>

        <button
          type="button"
          className={`module-tab ${activeTab === 'reviews' ? 'active' : ''}`}
          onClick={() => setActiveTab('reviews')}
        >
          <Star size={14} />
          <span>Avaliações Pós-Aula (review)</span>
          <span className="badge badge-neutral tabular-nums">{reviews.length}</span>
        </button>

        <button
          type="button"
          className={`module-tab ${activeTab === 'referrals' ? 'active' : ''}`}
          onClick={() => setActiveTab('referrals')}
        >
          <Share2 size={14} />
          <span>Indicações de Instrutores</span>
          <span className="badge badge-neutral tabular-nums">{referrals.length}</span>
        </button>

        <button
          type="button"
          className={`module-tab ${activeTab === 'ideas' ? 'active' : ''}`}
          onClick={() => setActiveTab('ideas')}
        >
          <Lightbulb size={14} />
          <span>Caixa de Ideias (Instagram Stories & App)</span>
          <span className="badge badge-primary tabular-nums">{ideas.length}</span>
        </button>
      </div>

      <div className="surface-card">
        {loading ? (
          <div className="state-box">
            <span className="state-box-title">Calculando funil e avaliações...</span>
          </div>
        ) : activeTab === 'funnel' ? (
          cohorts.length === 0 ? (
            <div className="state-box">
              <span className="state-box-title">Sem coortes de alunos ainda</span>
            </div>
          ) : (
            <div className="op-table-wrap">
              <table className="op-table">
                <thead>
                  <tr>
                    <th>Semana da Coorte</th>
                    <th className="text-right">1. Cadastros (signed_up)</th>
                    <th className="text-right">2. Solicitaram Aula (requested)</th>
                    <th className="text-right">% Ativação</th>
                    <th className="text-right">3. Concluíram 1ª Aula (completed_first)</th>
                    <th className="text-right">% Conversão Final</th>
                  </tr>
                </thead>
                <tbody>
                  {cohorts.map((c) => {
                    const reqPct = c.signedUp ? ((c.requested / c.signedUp) * 100).toFixed(1) : '0.0';
                    const compPct = c.signedUp
                      ? ((c.completedFirst / c.signedUp) * 100).toFixed(1)
                      : '0.0';
                    return (
                      <tr key={c.cohort}>
                        <td className="mono" style={{ fontWeight: 600 }}>
                          Semana de {formatDate(c.cohort)}
                        </td>
                        <td className="text-right tabular-nums">{c.signedUp}</td>
                        <td className="text-right tabular-nums">{c.requested}</td>
                        <td className="text-right tabular-nums">
                          <span className="badge badge-primary">{reqPct}%</span>
                        </td>
                        <td className="text-right tabular-nums">{c.completedFirst}</td>
                        <td className="text-right tabular-nums">
                          <span className="badge badge-ok">{compPct}%</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : activeTab === 'reviews' ? (
          reviews.length === 0 ? (
            <div className="state-box">
              <span className="state-box-title">Nenhuma avaliação registrada na tabela review</span>
              <span className="state-box-desc">
                Nota: As tags estruturadas de 2 cliques (Paciência, Didática na Baliza, Pontualidade, Estado do Veículo) exigirão a tabela <code className="mono">review_tag</code> no banco.
              </span>
            </div>
          ) : (
            <div className="op-table-wrap">
              <table className="op-table">
                <thead>
                  <tr>
                    <th>Aula</th>
                    <th>Data</th>
                    <th>Aluno</th>
                    <th>Instrutor</th>
                    <th>Nota</th>
                    <th>Comentário</th>
                  </tr>
                </thead>
                <tbody>
                  {reviews.map((r) => (
                    <tr key={r.id}>
                      <td className="mono">#{r.lesson_id}</td>
                      <td className="tabular-nums">{formatDateTime(r.created_at)}</td>
                      <td>{r.studentName}</td>
                      <td style={{ fontWeight: 600 }}>{r.instructorName}</td>
                      <td>
                        <span className={`badge ${r.rating >= 4 ? 'badge-ok' : 'badge-warn'} mono`}>
                          {r.rating} ★
                        </span>
                      </td>
                      <td>{r.comment || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : activeTab === 'referrals' ? (
          referrals.length === 0 ? (
            <div className="state-box">
              <span className="state-box-title">Nenhum código de indicação ativo</span>
            </div>
          ) : (
            <div className="op-table-wrap">
              <table className="op-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Instrutor</th>
                    <th>Código (referral_code)</th>
                    <th className="text-right">Total Indicações (total_referrals)</th>
                  </tr>
                </thead>
                <tbody>
                  {referrals.map((inst) => (
                    <tr key={inst.id}>
                      <td className="mono">#{inst.id}</td>
                      <td style={{ fontWeight: 600 }}>
                        {inst.name} {inst.last_name}
                      </td>
                      <td className="mono">
                        <span className="badge badge-primary">{inst.referral_code || '—'}</span>
                      </td>
                      <td className="text-right tabular-nums" style={{ fontWeight: 700 }}>
                        {inst.total_referrals || 0}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : (
          /* ABA 4: CAIXA DE IDEIAS (Instagram Stories + Feedbacks) */
          <div>
            <form
              onSubmit={handleAddIdea}
              className="filter-bar"
              style={{ justifyContent: 'flex-start', gap: 8 }}
            >
              <select
                className="filter-input"
                style={{ minWidth: 160 }}
                value={newIdeaSource}
                onChange={(e) => setNewIdeaSource(e.target.value)}
              >
                <option value="Instagram Stories">Instagram Stories (Caixinha)</option>
                <option value="Instagram Direct">Instagram Direct</option>
                <option value="WhatsApp Aluno">WhatsApp Aluno</option>
                <option value="WhatsApp Instrutor">WhatsApp Instrutor</option>
                <option value="App Sugestão">App — Sugerir Melhoria</option>
              </select>

              <input
                type="text"
                className="filter-input"
                style={{ minWidth: 150 }}
                placeholder="Tag (ex: Baliza, Tijuca)"
                value={newIdeaTag}
                onChange={(e) => setNewIdeaTag(e.target.value)}
              />

              <input
                type="text"
                className="filter-input"
                style={{ flex: 1 }}
                placeholder="Descreva a ideia, dor ou resultado de enquete nos Stories..."
                value={newIdeaText}
                onChange={(e) => setNewIdeaText(e.target.value)}
              />

              <button type="submit" className="btn btn-primary">
                <Plus size={14} /> Registrar Ideia
              </button>
            </form>

            <div className="op-table-wrap">
              <table className="op-table">
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Origem</th>
                    <th>Tag</th>
                    <th>Descrição / Feedback</th>
                    <th>Status Produto</th>
                    <th className="text-right">Ação</th>
                  </tr>
                </thead>
                <tbody>
                  {ideas.map((item) => (
                    <tr key={item.id}>
                      <td className="tabular-nums">{formatDate(item.created_at)}</td>
                      <td>
                        <span className="badge badge-primary">{item.source}</span>
                      </td>
                      <td>
                        <span className="badge badge-neutral mono">{item.tag}</span>
                      </td>
                      <td style={{ fontWeight: 500 }}>{item.text}</td>
                      <td>
                        <span
                          className={`badge ${
                            item.status === 'Feita'
                              ? 'badge-ok'
                              : item.status === 'Planejada'
                              ? 'badge-primary'
                              : 'badge-warn'
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td className="text-right">
                        <button
                          type="button"
                          className="btn btn-secondary btn-xs"
                          onClick={() => handleCycleIdeaStatus(item.id)}
                        >
                          Avançar status
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

