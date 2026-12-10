import { supabase } from '../supabase/supabase';

// Colunas seguras (NUNCA seleciona password_hash, asaas_api_key, incomeValue ou refresh_token)
export const INSTRUCTOR_SAFE_COLS = [
  'id',
  'bepayhub_customer_id',
  'name',
  'last_name',
  'cpf',
  'birth_date',
  'gender',
  'email',
  'phone',
  'driver_license',
  'license_category',
  'hire_date',
  'instructor_registration_number',
  'referral_code',
  'total_referrals',
  'is_blocked',
  'block_reason',
  'profile_image_url',
  'created_at',
  'updated_at',
  'cnpj',
  'asaas_wallet_id',
  'rg',
  'doc_cnh_url',
  'doc_certificate_url',
  'doc_criminal_tj_url',
  'doc_criminal_fed_url',
  'doc_cnpj_url',
  'street',
  'number',
  'complement',
  'city',
  'state',
  'zip_code',
  'address_latitude',
  'address_longitude',
].join(', ');

export const STUDENT_SAFE_COLS = [
  'id',
  'bepayhub_customer_id',
  'name',
  'last_name',
  'cpf',
  'birth_date',
  'gender',
  'email',
  'phone',
  'objective',
  'is_active',
  'profile_image_url',
  'created_at',
  'updated_at',
  'latitude',
  'longitude',
  'radius_km',
  'auth_user_id',
  'street',
  'number',
  'complement',
  'city',
  'state',
  'zip_code',
  'cnh_number',
  'ladv_number',
  'renach_number',
].join(', ');

export const STUDENT_PENDENT_COLS = [
  'id',
  'student_type',
  'name',
  'last_name',
  'cpf',
  'birth_date',
  'gender',
  'email',
  'cnh_number',
  'renach_number',
  'ladv_number',
  'license_category',
  'zip_code',
  'street',
  'number',
  'city',
  'state',
  'latitude',
  'longitude',
  'front_image_url',
  'back_image_url',
  'selfie_image_url',
  'face_match_score',
  'face_validated_at',
  'terms_accepted_at',
  'terms_version',
  'created_at',
  'updated_at',
].join(', ');

// ==========================================
// UTILITÁRIOS DE FORMATAÇÃO, MASCARAMENTO E REGRAS
// ==========================================

export function getInitials(name, lastName) {
  const first = (name || '').trim().charAt(0);
  const second = (lastName || '').trim().charAt(0) || (name || '').trim().charAt(1);
  return `${first}${second}`.toUpperCase() || 'BP';
}

export function maskCpf(cpf, reveal = false) {
  if (!cpf) return '—';
  const digits = String(cpf).replace(/\D/g, '');
  if (reveal) {
    if (digits.length === 11) {
      return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9, 11)}`;
    }
    return String(cpf);
  }
  if (digits.length === 11) {
    return `***.${digits.slice(3, 6)}.${digits.slice(6, 9)}-**`;
  }
  return '***.***.***-**';
}

export function formatCurrency(value) {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return 'R$ 0,00';
  return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function formatDateTime(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('pt-BR');
}

export function formatAge(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '—';
  const diffMs = Date.now() - d.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'agora';
  if (mins < 60) return `há ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `há ${hours} h`;
  const days = Math.floor(hours / 24);
  return `há ${days} d`;
}

export function normalizeCancelledBy(raw) {
  if (!raw) return '—';
  const s = String(raw).trim().toLowerCase();
  if (s === 'instructor') return 'Instrutor';
  if (s === 'student') return 'Aluno';
  if (s === 'system') return 'Sistema';
  return 'Desconhecido';
}

/**
 * Mapeia vehicle_category_enum (Car | Motorcycle | Truck) contra
 * categorias brasileiras de CNH (A, B, AB, C, D, E, AC, AD, AE).
 */
export function isLicenseCompatibleWithVehicle(licenseCategory, vehicleCategory) {
  if (!licenseCategory || !vehicleCategory) return true;
  const lic = String(licenseCategory).toUpperCase().replace(/[^A-E]/g, '');
  const vCat = String(vehicleCategory).trim();
  if (!lic) return true;

  if (vCat === 'Motorcycle') return lic.includes('A');
  if (vCat === 'Car') return /[BCDE]/.test(lic);
  if (vCat === 'Truck') return /[CDE]/.test(lic);
  return true;
}

export function formatVehicleCategory(cat) {
  if (cat === 'Car') return 'Carro (B)';
  if (cat === 'Motorcycle') return 'Moto (A)';
  if (cat === 'Truck') return 'Caminhão (C/D/E)';
  return cat || '—';
}

/**
 * Resolve URLs no formato HTTP(S) direto ou no formato storage://bucket/path
 * (usado pelas policies atuais de driver_document e student_pendent).
 */
export async function resolveDocumentUrl(rawUrl) {
  if (!rawUrl) return null;
  const str = String(rawUrl).trim();
  if (!str) return null;
  if (str.startsWith('http://') || str.startsWith('https://')) {
    return str;
  }
  if (str.startsWith('storage://')) {
    const withoutScheme = str.slice('storage://'.length);
    const slashIdx = withoutScheme.indexOf('/');
    if (slashIdx <= 0) return null;
    const bucket = withoutScheme.slice(0, slashIdx);
    const path = withoutScheme.slice(slashIdx + 1);
    const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 300);
    if (error || !data?.signedUrl) {
      const { data: pub } = supabase.storage.from(bucket).getPublicUrl(path);
      return pub?.publicUrl || null;
    }
    return data.signedUrl;
  }
  return str;
}

// ==========================================
// TRILHA DE AUDITORIA (LOCAL + PREPARADA P/ DB)
// ==========================================

const AUDIT_STORAGE_KEY = 'bepilot_admin_audit_log_v1';

export function getAuditLogs() {
  try {
    const raw = localStorage.getItem(AUDIT_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function recordAuditAction({ action, entity, entityId, reason, before, after }) {
  const entry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    at: new Date().toISOString(),
    actor: 'owner@bepilot.com.br',
    action,
    entity,
    entity_id: String(entityId),
    reason: reason || 'Ação operacional padrão',
    before: before ?? null,
    after: after ?? null,
  };
  try {
    const existing = getAuditLogs();
    const updated = [entry, ...existing].slice(0, 250);
    localStorage.setItem(AUDIT_STORAGE_KEY, JSON.stringify(updated));
  } catch (err) {
    console.warn('Falha ao gravar auditoria local:', err);
  }
  return entry;
}

// ==========================================
// MÓDULO 0 — HOJE (FILA DE AÇÃO IMEDIATA)
// ==========================================

export async function fetchTodayOverview() {
  const [
    instructorsRes,
    studentsRes,
    pendingStudentsRes,
    driverDocsRes,
    lessonsRes,
    sessionsRes,
    paymentsRes,
    payoutsRes,
  ] = await Promise.all([
    supabase.from('instructor').select(INSTRUCTOR_SAFE_COLS).order('created_at', { ascending: true }),
    supabase.from('student').select(STUDENT_SAFE_COLS).order('created_at', { ascending: false }),
    supabase
      .from('student_pendent')
      .select(STUDENT_PENDENT_COLS)
      .order('created_at', { ascending: true }),
    supabase.from('driver_document').select('*'),
    supabase.from('lesson').select('*').order('scheduled_date', { ascending: false }),
    supabase.from('lesson_session').select('*'),
    supabase.from('payment').select('*'),
    supabase.from('instructor_payout').select('*').order('created_at', { ascending: false }),
  ]);

  const instructors = instructorsRes.data || [];
  const students = studentsRes.data || [];
  const pendingStudents = pendingStudentsRes.data || [];
  const driverDocs = driverDocsRes.data || [];
  const lessons = lessonsRes.data || [];
  const sessions = sessionsRes.data || [];
  const payments = paymentsRes.data || [];
  const payouts = payoutsRes.data || [];

  const instructorMap = new Map(instructors.map((i) => [i.id, i]));
  const studentMap = new Map(students.map((s) => [s.id, s]));
  const sessionByLesson = new Map(sessions.map((s) => [s.lesson_id, s]));
  const paymentByLesson = new Map(payments.map((p) => [p.lesson_id, p]));

  // 1. Cadastros aguardando validação (Instrutores com is_blocked === true)
  const pendingInstructors = instructors.filter((i) => i.is_blocked === true);

  // 2. Documentos de alunos com CNH vencida ou sem verificação
  const now = new Date();
  const studentDocAlerts = driverDocs
    .map((doc) => {
      const student = studentMap.get(doc.student_id);
      const isExpired = doc.validity && new Date(doc.validity) < now;
      const missingImages = !doc.front_image_url || !doc.selfie_image_url;
      if (!isExpired && !missingImages) return null;
      return {
        ...doc,
        studentName: student
          ? `${student.name} ${student.last_name || ''}`.trim()
          : `Aluno #${doc.student_id}`,
        isExpired,
        missingImages,
      };
    })
    .filter(Boolean);

  // 3. Aulas InProgress estouradas (started_at + duration + 30min < now e sem ended_at)
  const overdueLessons = lessons
    .filter((l) => l.status === 'InProgress')
    .map((l) => {
      const sess = sessionByLesson.get(l.id);
      const refStart = sess?.started_at || l.scheduled_date;
      if (!refStart) return null;
      const durationMins = Number(l.duration || 50);
      const limitTime = new Date(new Date(refStart).getTime() + (durationMins + 30) * 60000);
      if (limitTime < now && !sess?.ended_at) {
        const overMinutes = Math.round((now.getTime() - limitTime.getTime()) / 60000);
        const inst = instructorMap.get(l.instructor_id);
        const stu = studentMap.get(l.student_id);
        return {
          ...l,
          session: sess,
          overMinutes,
          instructorName: inst ? `${inst.name} ${inst.last_name || ''}`.trim() : `#${l.instructor_id}`,
          studentName: stu ? `${stu.name} ${stu.last_name || ''}`.trim() : `#${l.student_id}`,
        };
      }
      return null;
    })
    .filter(Boolean);

  // 4. Aulas começando em até 2h sem started_at
  const startingSoonLessons = lessons
    .filter((l) => ['Scheduled', 'Paid'].includes(l.status) && l.scheduled_date)
    .map((l) => {
      const sched = new Date(l.scheduled_date);
      const diffMins = Math.round((sched.getTime() - now.getTime()) / 60000);
      const sess = sessionByLesson.get(l.id);
      if (diffMins >= -30 && diffMins <= 120 && !sess?.started_at) {
        const inst = instructorMap.get(l.instructor_id);
        const stu = studentMap.get(l.student_id);
        return {
          ...l,
          diffMins,
          instructorName: inst ? `${inst.name} ${inst.last_name || ''}`.trim() : `#${l.instructor_id}`,
          studentName: stu ? `${stu.name} ${stu.last_name || ''}`.trim() : `#${l.student_id}`,
        };
      }
      return null;
    })
    .filter(Boolean);

  // 5. Divergências financeiras críticas: payment.status = 'Paid' em aula Cancelled ou NoShow
  const unrefundedDivergences = lessons
    .filter((l) => ['Cancelled', 'NoShow'].includes(l.status))
    .map((l) => {
      const pay = paymentByLesson.get(l.id);
      const isPaid = pay?.status === 'Paid' || l.payment_status === 'Paid';
      if (!isPaid) return null;
      const inst = instructorMap.get(l.instructor_id);
      const stu = studentMap.get(l.student_id);
      return {
        lesson: l,
        payment: pay,
        amount: Number(pay?.amount ?? l.total_price ?? 0),
        instructorName: inst ? `${inst.name} ${inst.last_name || ''}`.trim() : `#${l.instructor_id}`,
        studentName: stu ? `${stu.name} ${stu.last_name || ''}`.trim() : `#${l.student_id}`,
      };
    })
    .filter(Boolean);

  // 6. Repasses Failed
  const failedPayouts = payouts
    .filter((p) => p.status === 'Failed')
    .map((p) => {
      const inst = instructorMap.get(p.instructor_id);
      return {
        ...p,
        instructorName: inst ? `${inst.name} ${inst.last_name || ''}`.trim() : `#${p.instructor_id}`,
      };
    });

  // Números de contexto (Últimos 7 dias vs 7 dias anteriores)
  const sevenDaysAgo = new Date(now.getTime() - 7 * 86400000);
  const fourteenDaysAgo = new Date(now.getTime() - 14 * 86400000);

  const lessonsCurr7 = lessons.filter((l) => {
    const d = new Date(l.finished_at || l.scheduled_date || l.created_at);
    return d >= sevenDaysAgo;
  });
  const lessonsPrev7 = lessons.filter((l) => {
    const d = new Date(l.finished_at || l.scheduled_date || l.created_at);
    return d >= fourteenDaysAgo && d < sevenDaysAgo;
  });

  const completedCurr = lessonsCurr7.filter((l) => l.status === 'Completed');
  const completedPrev = lessonsPrev7.filter((l) => l.status === 'Completed');

  const realizedRevCurr = completedCurr.reduce(
    (acc, l) => acc + Number(l.platform_fee_amount || 0),
    0
  );
  const realizedRevPrev = completedPrev.reduce(
    (acc, l) => acc + Number(l.platform_fee_amount || 0),
    0
  );

  const cancelledCurr = lessonsCurr7.filter((l) => ['Cancelled', 'NoShow'].includes(l.status)).length;
  const cancelRateCurr = lessonsCurr7.length
    ? ((cancelledCurr / lessonsCurr7.length) * 100).toFixed(1)
    : '0.0';

  const custodyAmount = lessons
    .filter((l) => ['Paid', 'Scheduled', 'InProgress'].includes(l.status))
    .reduce((acc, l) => {
      const pay = paymentByLesson.get(l.id);
      if (pay?.status === 'Paid' || l.payment_status === 'Paid') {
        return acc + Number(pay?.amount ?? l.total_price ?? 0);
      }
      return acc;
    }, 0);

  return {
    pendingInstructors,
    pendingStudents,
    studentDocAlerts,
    overdueLessons,
    startingSoonLessons,
    unrefundedDivergences,
    failedPayouts,
    contextMetrics: {
      completedCurrCount: completedCurr.length,
      completedPrevCount: completedPrev.length,
      realizedRevCurr,
      realizedRevPrev,
      custodyAmount,
      cancelRateCurr,
      totalLessonsSample: lessonsCurr7.length,
      activeInstructorsCount: instructors.filter((i) => !i.is_blocked).length,
      totalStudentsCount: students.length,
      pendingStudentsCount: pendingStudents.length,
    },
  };
}

// ==========================================
// MÓDULO 1 — PESSOAS, VALIDAÇÕES E ONBOARDING
// ==========================================

export async function fetchValidationAndPeopleData() {
  const [instructorsRes, vehiclesRes, adsRes, studentsRes, pendingStudentsRes, driverDocsRes] =
    await Promise.all([
      supabase.from('instructor').select(INSTRUCTOR_SAFE_COLS).order('created_at', { ascending: false }),
      supabase.from('vehicle').select('*').order('created_at', { ascending: false }),
      supabase.from('instructor_ad').select('*'),
      supabase.from('student').select(STUDENT_SAFE_COLS).order('created_at', { ascending: false }),
      supabase
        .from('student_pendent')
        .select(STUDENT_PENDENT_COLS)
        .order('created_at', { ascending: true }),
      supabase.from('driver_document').select('*'),
    ]);

  const instructors = instructorsRes.data || [];
  const vehicles = vehiclesRes.data || [];
  const ads = adsRes.data || [];
  const students = studentsRes.data || [];
  const pendingStudentsRaw = pendingStudentsRes.data || [];
  const driverDocs = driverDocsRes.data || [];

  // Mapas para cruzamento e detecção de duplicidades/incompatibilidades
  const cpfCounts = new Map();
  instructors.forEach((i) => {
    if (i.cpf) {
      const clean = String(i.cpf).replace(/\D/g, '');
      cpfCounts.set(clean, (cpfCounts.get(clean) || 0) + 1);
    }
  });

  const plateCounts = new Map();
  vehicles.forEach((v) => {
    if (v.plate) {
      const clean = String(v.plate).trim().toUpperCase();
      plateCounts.set(clean, (plateCounts.get(clean) || 0) + 1);
    }
  });

  const vehiclesByInstructor = new Map();
  vehicles.forEach((v) => {
    const list = vehiclesByInstructor.get(v.instructor_id) || [];
    list.push(v);
    vehiclesByInstructor.set(v.instructor_id, list);
  });

  const adByInstructor = new Map(ads.map((a) => [a.instructor_id, a]));
  const docByStudent = new Map(driverDocs.map((d) => [d.student_id, d]));

  // Enriquecer instrutores com avisos automáticos da skill (modules.md)
  const enrichedInstructors = instructors.map((inst) => {
    const instVehicles = vehiclesByInstructor.get(inst.id) || [];
    const ad = adByInstructor.get(inst.id) || null;
    const warnings = [];

    if (!inst.asaas_wallet_id) {
      warnings.push({ code: 'NO_ASAAS', label: 'Sem subconta Asaas', severity: 'warn' });
    }
    const cleanCpf = inst.cpf ? String(inst.cpf).replace(/\D/g, '') : '';
    if (cleanCpf && (cpfCounts.get(cleanCpf) || 0) > 1) {
      warnings.push({ code: 'DUP_CPF', label: 'CPF duplicado', severity: 'crit' });
    }

    const docsUploaded = [
      inst.doc_cnh_url,
      inst.doc_certificate_url,
      inst.doc_criminal_tj_url,
      inst.doc_criminal_fed_url,
      inst.doc_cnpj_url,
    ].filter(Boolean).length;

    if (docsUploaded < 5) {
      warnings.push({
        code: 'MISSING_DOCS',
        label: `${docsUploaded}/5 docs`,
        severity: docsUploaded === 0 ? 'crit' : 'warn',
      });
    }

    // Validação correta: CNH brasileira (A/B/C/D/E) × vehicle_category_enum (Car/Motorcycle/Truck)
    instVehicles.forEach((v) => {
        if (!isLicenseCompatibleWithVehicle(inst.license_category, v.category)) {
          warnings.push({
            code: 'CAT_MISMATCH',
            label: `CNH ${inst.license_category} ≠ ${formatVehicleCategory(v.category)}`,
            severity: 'crit',
          });
        }
      });

    if (inst.is_blocked && ad?.is_active) {
      warnings.push({
        code: 'ACTIVE_AD_WHILE_BLOCKED',
        label: 'Anúncio ativo bloqueado',
        severity: 'crit',
      });
    }

    return {
      ...inst,
      vehicles: instVehicles,
      ad,
      docsUploaded,
      warnings,
    };
  });

  // Enriquecer alunos pendentes (student_pendent) com análise biométrica e documental
  const existingStudentCpfs = new Set(
    students.map((s) => String(s.cpf || '').replace(/\D/g, '')).filter(Boolean)
  );

  const enrichedPendingStudents = pendingStudentsRaw.map((ps) => {
    const warnings = [];
    const score = ps.face_match_score !== null && ps.face_match_score !== undefined
      ? Number(ps.face_match_score)
      : null;

    if (score === null) {
      warnings.push({ code: 'NO_FACE_SCORE', label: 'Sem score facial', severity: 'warn' });
    } else if (score < 70) {
      warnings.push({
        code: 'LOW_FACE_SCORE',
        label: `Biometria baixa (${score.toFixed(0)}%)`,
        severity: 'crit',
      });
    } else if (score < 85) {
      warnings.push({
        code: 'MED_FACE_SCORE',
        label: `Biometria moderada (${score.toFixed(0)}%)`,
        severity: 'warn',
      });
    }

    const cleanCpf = ps.cpf ? String(ps.cpf).replace(/\D/g, '') : '';
    if (cleanCpf && existingStudentCpfs.has(cleanCpf)) {
      warnings.push({ code: 'ALREADY_STUDENT', label: 'CPF já existe em student', severity: 'crit' });
    }

    if (!ps.front_image_url || !ps.back_image_url || !ps.selfie_image_url) {
      warnings.push({ code: 'MISSING_PHOTOS', label: 'Fotos incompletas', severity: 'warn' });
    }

    return {
      ...ps,
      faceMatchScoreNum: score,
      warnings,
    };
  });

  // Enriquecer alunos ativos com driver_document + colunas cnh_number/ladv_number/renach_number
  const now = new Date();
  const enrichedStudents = students.map((stu) => {
    const doc = docByStudent.get(stu.id) || null;
    const warnings = [];
    if (doc) {
      if (doc.validity && new Date(doc.validity) < now) {
        warnings.push({ code: 'CNH_EXPIRED', label: 'CNH/LADV vencida', severity: 'crit' });
      }
      if (!doc.selfie_image_url) {
        warnings.push({ code: 'NO_SELFIE', label: 'Selfie ausente', severity: 'warn' });
      }
      if (!doc.front_image_url) {
        warnings.push({ code: 'NO_FRONT', label: 'Frente doc ausente', severity: 'warn' });
      }
    } else if (!stu.cnh_number && !stu.ladv_number && !stu.renach_number) {
      warnings.push({ code: 'NO_DOC_RECORD', label: 'Sem documento', severity: 'neutral' });
    }
    return {
      ...stu,
      driverDocument: doc,
      warnings,
    };
  });

  // Enriquecer veículos com instrutor e avisos
  const instructorMap = new Map(instructors.map((i) => [i.id, i]));
  const enrichedVehicles = vehicles.map((v) => {
    const inst = instructorMap.get(v.instructor_id);
    const warnings = [];
    const cleanPlate = v.plate ? String(v.plate).trim().toUpperCase() : '';
    if (cleanPlate && (plateCounts.get(cleanPlate) || 0) > 1) {
      warnings.push({ code: 'DUP_PLATE', label: 'Placa duplicada', severity: 'crit' });
    }
      if (!v.is_dual_controls && v.category === 'Car') {
        warnings.push({ code: 'NO_DUAL_PEDAL', label: 'Sem duplo comando', severity: 'warn' });
      }
        if (inst?.license_category && !isLicenseCompatibleWithVehicle(inst.license_category, v.category)) {
          warnings.push({
            code: 'CAT_MISMATCH',
            label: `CNH ${inst.license_category} ≠ ${formatVehicleCategory(v.category)}`,
            severity: 'crit',
          });
        }
        return {
          ...v,
          instructorName: inst ? `${inst.name} ${inst.last_name || ''}`.trim() : `#${v.instructor_id}`,
          instructorLicenseCat: inst?.license_category || '—',
          warnings,
        };
      });

  return {
    instructors: enrichedInstructors,
    pendingStudents: enrichedPendingStudents,
    students: enrichedStudents,
    vehicles: enrichedVehicles,
  };
}

// ==========================================
// MÓDULO 2 — FINANCEIRO, CUSTÓDIA E RECONCILIAÇÃO
// ==========================================

export async function fetchFinanceData() {
  const [
    lessonsRes,
    paymentsRes,
    balancesRes,
    txsRes,
    payoutsRes,
    couponsRes,
    couponUsageRes,
    instructorsRes,
    studentsRes,
  ] = await Promise.all([
    supabase.from('lesson').select('*').order('scheduled_date', { ascending: false }),
    supabase.from('payment').select('*').order('created_at', { ascending: false }),
    supabase.from('instructor_balance').select('*'),
    supabase.from('instructor_balance_transaction').select('*').order('created_at', { ascending: false }),
    supabase.from('instructor_payout').select('*').order('created_at', { ascending: false }),
    supabase.from('coupon').select('*').order('created_at', { ascending: false }),
    supabase.from('coupon_usage').select('*').order('used_at', { ascending: false }),
    supabase.from('instructor').select(INSTRUCTOR_SAFE_COLS),
    supabase.from('student').select(STUDENT_SAFE_COLS),
  ]);

  const lessons = lessonsRes.data || [];
  const payments = paymentsRes.data || [];
  const balances = balancesRes.data || [];
  const txs = txsRes.data || [];
  const payouts = payoutsRes.data || [];
  const coupons = couponsRes.data || [];
  const couponUsages = couponUsageRes.data || [];
  const instructors = instructorsRes.data || [];
  const students = studentsRes.data || [];

  const instructorMap = new Map(instructors.map((i) => [i.id, i]));
  const studentMap = new Map(students.map((s) => [s.id, s]));
  const lessonMap = new Map(lessons.map((l) => [l.id, l]));
  const paymentByLesson = new Map(payments.map((p) => [p.lesson_id, p]));

  // 1. SALDO EM CUSTÓDIA (payment = 'Paid' E lesson IN ('Paid', 'Scheduled', 'InProgress'))
  const custodyLessons = lessons.filter((l) => {
    const pay = paymentByLesson.get(l.id);
    const isPaid = pay?.status === 'Paid' || l.payment_status === 'Paid';
    return isPaid && ['Paid', 'Scheduled', 'InProgress'].includes(l.status);
  });
  const custodyTotal = custodyLessons.reduce((acc, l) => {
    const pay = paymentByLesson.get(l.id);
    return acc + Number(pay?.amount ?? l.total_price ?? 0);
  }, 0);

  // 2. RECEITA REALIZADA DA PLATAFORMA (lesson = 'Completed' E payment = 'Paid' -> SUM(platform_fee_amount))
  const completedPaidLessons = lessons.filter((l) => {
    const pay = paymentByLesson.get(l.id);
    const isPaid = pay?.status === 'Paid' || l.payment_status === 'Paid';
    return l.status === 'Completed' && isPaid;
  });
  const realizedRevenue = completedPaidLessons.reduce(
    (acc, l) => acc + Number(l.platform_fee_amount || 0),
    0
  );
  const gmvCompleted = completedPaidLessons.reduce(
    (acc, l) => acc + Number(l.total_price || 0),
    0
  );

  // 3. PASSIVO COM INSTRUTORES (available_amount e pending_amount)
  const availablePassivo = balances.reduce((acc, b) => acc + Number(b.available_amount || 0), 0);
  const pendingPassivo = balances.reduce((acc, b) => acc + Number(b.pending_amount || 0), 0);
  const totalEarnedBalance = balances.reduce((acc, b) => acc + Number(b.total_earned || 0), 0);

  // 4. DIVERGÊNCIAS: Pago em aula Cancelada/NoShow sem estorno
  const unrefundedList = lessons
    .filter((l) => ['Cancelled', 'NoShow'].includes(l.status))
    .map((l) => {
      const pay = paymentByLesson.get(l.id);
      const isPaid = pay?.status === 'Paid' || l.payment_status === 'Paid';
      if (!isPaid) return null;
      const inst = instructorMap.get(l.instructor_id);
      const stu = studentMap.get(l.student_id);
      return {
        lesson_id: l.id,
        payment_id: pay?.id || null,
        amount: Number(pay?.amount ?? l.total_price ?? 0),
        lesson_status: l.status,
        payment_status: pay?.status || l.payment_status,
        scheduled_date: l.scheduled_date,
        cancelled_by: normalizeCancelledBy(l.cancelled_by),
        instructorName: inst ? `${inst.name} ${inst.last_name || ''}`.trim() : `#${l.instructor_id}`,
        studentName: stu ? `${stu.name} ${stu.last_name || ''}`.trim() : `#${l.student_id}`,
      };
    })
    .filter(Boolean);

  // 5. RECONCILIAÇÃO POR INSTRUTOR
  const txEarnedByInstructor = new Map();
  txs.forEach((t) => {
    if (t.type === 'LessonEarned') {
      txEarnedByInstructor.set(
        t.instructor_id,
        (txEarnedByInstructor.get(t.instructor_id) || 0) + Number(t.amount || 0)
      );
    }
  });

  const netCompletedByInstructor = new Map();
  const completedCountByInstructor = new Map();
  lessons
    .filter((l) => l.status === 'Completed')
    .forEach((l) => {
      netCompletedByInstructor.set(
        l.instructor_id,
        (netCompletedByInstructor.get(l.instructor_id) || 0) + Number(l.net_amount || 0)
      );
      completedCountByInstructor.set(
        l.instructor_id,
        (completedCountByInstructor.get(l.instructor_id) || 0) + 1
      );
    });

  const balanceByInstructor = new Map(balances.map((b) => [b.instructor_id, b]));

  const allInstructorIds = new Set([
    ...instructors.map((i) => i.id),
    ...netCompletedByInstructor.keys(),
    ...txEarnedByInstructor.keys(),
  ]);

  const reconciliationRows = Array.from(allInstructorIds).map((instId) => {
    const inst = instructorMap.get(instId);
    const bal = balanceByInstructor.get(instId);
    const netCompleted = Number((netCompletedByInstructor.get(instId) || 0).toFixed(2));
    const ledgerEarned = Number((txEarnedByInstructor.get(instId) || 0).toFixed(2));
    const diff = Number((netCompleted - ledgerEarned).toFixed(2));
    return {
      instructor_id: instId,
      instructorName: inst ? `${inst.name} ${inst.last_name || ''}`.trim() : `Instrutor #${instId}`,
      asaas_wallet_id: inst?.asaas_wallet_id || null,
      completedLessons: completedCountByInstructor.get(instId) || 0,
      netCompleted,
      ledgerEarned,
      diff,
      hasDivergence: Math.abs(diff) >= 0.01,
      availableAmount: Number(bal?.available_amount || 0),
      pendingAmount: Number(bal?.pending_amount || 0),
    };
  });

  reconciliationRows.sort((a, b) => {
    if (a.hasDivergence !== b.hasDivergence) return a.hasDivergence ? -1 : 1;
    return b.netCompleted - a.netCompleted;
  });

  // 6. REPASSES (instructor_payout)
  const enrichedPayouts = payouts.map((p) => {
    const inst = instructorMap.get(p.instructor_id);
    return {
      ...p,
      instructorName: inst ? `${inst.name} ${inst.last_name || ''}`.trim() : `#${p.instructor_id}`,
    };
  });

  // 7. CUPONS & USO (coupon + coupon_usage alinhado ao schema atual: expires_at, used_count, lesson_id)
  const usageByCoupon = new Map();
  const studentCouponAbuse = new Map();
  couponUsages.forEach((u) => {
    const list = usageByCoupon.get(u.coupon_id) || [];
    list.push(u);
    usageByCoupon.set(u.coupon_id, list);

    const stuKey = `${u.coupon_id}:${u.student_id}`;
    studentCouponAbuse.set(stuKey, (studentCouponAbuse.get(stuKey) || 0) + 1);
  });

  const enrichedCoupons = coupons.map((c) => {
    const usages = usageByCoupon.get(c.id) || [];
    const val = Number(c.value || 0);
    const estimatedDiscountGiven = usages.reduce((acc, u) => {
      if (c.discount_type === 'FixedAmount') {
        return acc + val;
      }
      const les = lessonMap.get(u.lesson_id);
      const base = Number(les?.snapshot_class_price ?? les?.total_price ?? 0);
      return acc + (base * val) / 100;
    }, 0);

    const repeatUsers = usages.filter(
      (u) => (studentCouponAbuse.get(`${c.id}:${u.student_id}`) || 0) > 1
    ).length;

    return {
      ...c,
      usagesCount: usages.length || Number(c.used_count || 0),
      totalDiscountGiven: estimatedDiscountGiven,
      repeatUsers,
    };
  });

  return {
    summary: {
      custodyTotal,
      custodyCount: custodyLessons.length,
      realizedRevenue,
      gmvCompleted,
      completedPaidCount: completedPaidLessons.length,
      availablePassivo,
      pendingPassivo,
      totalEarnedBalance,
      unrefundedCount: unrefundedList.length,
      divergenceInstructorsCount: reconciliationRows.filter((r) => r.hasDivergence).length,
    },
    unrefundedList,
    reconciliationRows,
    payouts: enrichedPayouts,
    coupons: enrichedCoupons,
    recentTransactions: txs.slice(0, 100).map((t) => {
      const inst = instructorMap.get(t.instructor_id);
      return {
        ...t,
        instructorName: inst ? `${inst.name} ${inst.last_name || ''}`.trim() : `#${t.instructor_id}`,
      };
    }),
  };
}

// ==========================================
// MÓDULO 3 — TORRE DE CONTROLE DE AULAS E DETECÇÃO DE BYPASS
// ==========================================

export async function fetchLessonsAndBypassData() {
  const [lessonsRes, sessionsRes, reviewsRes, instructorsRes, studentsRes, adsRes, packagesRes] =
    await Promise.all([
      supabase.from('lesson').select('*').order('scheduled_date', { ascending: false }),
      supabase.from('lesson_session').select('*'),
      supabase.from('review').select('*'),
      supabase.from('instructor').select(INSTRUCTOR_SAFE_COLS),
      supabase.from('student').select(STUDENT_SAFE_COLS),
      supabase.from('instructor_ad').select('*'),
      supabase.from('instructor_package').select('*'),
    ]);

  const lessons = lessonsRes.data || [];
  const sessions = sessionsRes.data || [];
  const reviews = reviewsRes.data || [];
  const instructors = instructorsRes.data || [];
  const students = studentsRes.data || [];
  const ads = adsRes.data || [];
  const packages = packagesRes.data || [];

  const instructorMap = new Map(instructors.map((i) => [i.id, i]));
  const studentMap = new Map(students.map((s) => [s.id, s]));
  const sessionByLesson = new Map(sessions.map((s) => [s.lesson_id, s]));
  const reviewByLesson = new Map(reviews.map((r) => [r.lesson_id, r]));
  const adByInstructor = new Map(ads.map((a) => [a.instructor_id, a]));
  const packagesByInstructor = new Map();
  packages.forEach((pkg) => {
    const list = packagesByInstructor.get(pkg.instructor_id) || [];
    list.push(pkg);
    packagesByInstructor.set(pkg.instructor_id, list);
  });

  const now = new Date();

  const enrichedLessons = lessons.map((l) => {
    const sess = sessionByLesson.get(l.id) || null;
    const rev = reviewByLesson.get(l.id) || null;
    const inst = instructorMap.get(l.instructor_id);
    const stu = studentMap.get(l.student_id);

    let lateMinutes = null;
    if (sess?.started_at && l.scheduled_date) {
      lateMinutes = Math.round(
        (new Date(sess.started_at).getTime() - new Date(l.scheduled_date).getTime()) / 60000
      );
    }

    let isOverdueInProgress = false;
    if (l.status === 'InProgress') {
      const refStart = sess?.started_at || l.scheduled_date;
      if (refStart && !sess?.ended_at) {
        const limit = new Date(
          new Date(refStart).getTime() + (Number(l.duration || 50) + 30) * 60000
        );
        isOverdueInProgress = limit < now;
      }
    }

    const lessonStars = l.instructor_stars ?? null;
    const reviewRating = rev?.rating ?? null;
    const hasRatingDivergence =
      lessonStars !== null && reviewRating !== null && Number(lessonStars) !== Number(reviewRating);

    return {
      ...l,
      statusNormalized: l.status || 'Pending',
      paymentStatusNormalized: l.payment_status || 'Pending',
      cancelledByNormalized: normalizeCancelledBy(l.cancelled_by),
      session: sess,
      review: rev,
      lateMinutes,
      isOverdueInProgress,
      hasRatingDivergence,
      instructorName: inst ? `${inst.name} ${inst.last_name || ''}`.trim() : `#${l.instructor_id}`,
      studentName: stu ? `${stu.name} ${stu.last_name || ''}`.trim() : `#${l.student_id}`,
      studentObjective: stu?.objective || '—',
    };
  });

  const ninetyDaysAgo = new Date(now.getTime() - 90 * 86400000);
  const opsByInstructor = new Map();

  enrichedLessons.forEach((l) => {
    const sched = l.scheduled_date ? new Date(l.scheduled_date) : null;
    if (!sched || sched < ninetyDaysAgo) return;
    if (!['Completed', 'Cancelled', 'NoShow'].includes(l.status)) return;

    const curr = opsByInstructor.get(l.instructor_id) || {
      total: 0,
      completed: 0,
      instCancel: 0,
      stuCancel: 0,
      noShow: 0,
      lateSum: 0,
      lateCount: 0,
    };

    curr.total += 1;
    if (l.status === 'Completed') curr.completed += 1;
    if (l.status === 'Cancelled') {
      if (String(l.cancelled_by || '').toLowerCase() === 'instructor') {
        curr.instCancel += 1;
      } else if (String(l.cancelled_by || '').toLowerCase() === 'student') {
        curr.stuCancel += 1;
      }
    }
    if (l.status === 'NoShow') curr.noShow += 1;
    if (l.lateMinutes !== null && l.lateMinutes > 0) {
      curr.lateSum += l.lateMinutes;
      curr.lateCount += 1;
    }
    opsByInstructor.set(l.instructor_id, curr);
  });

  const fourteenDaysAgo = new Date(now.getTime() - 14 * 86400000);
  const pairMap = new Map();

  enrichedLessons
    .filter((l) => l.status === 'Completed')
    .forEach((l) => {
      const key = `${l.student_id}:${l.instructor_id}`;
      const doneDate = new Date(l.finished_at || l.lesson_date || l.scheduled_date || l.created_at);
      const existing = pairMap.get(key);
      if (!existing) {
        pairMap.set(key, {
          student_id: l.student_id,
          instructor_id: l.instructor_id,
          first_done: doneDate,
          done: 1,
        });
      } else {
        existing.done += 1;
        if (doneDate < existing.first_done) {
          existing.first_done = doneDate;
        }
      }
    });

  const maturePairsByInstructor = new Map();
  pairMap.forEach((pair) => {
    if (pair.first_done < fourteenDaysAgo) {
      const list = maturePairsByInstructor.get(pair.instructor_id) || [];
      list.push(pair);
      maturePairsByInstructor.set(pair.instructor_id, list);
    }
  });

  const retentionSamples = [];
  maturePairsByInstructor.forEach((pairs) => {
    if (pairs.length >= 1) {
      const returned = pairs.filter((p) => p.done >= 2).length;
      retentionSamples.push((returned / pairs.length) * 100);
    }
  });
  retentionSamples.sort((a, b) => a - b);
  const platformMedianRetention =
    retentionSamples.length > 0
      ? Number(retentionSamples[Math.floor(retentionSamples.length / 2)].toFixed(1))
      : 50.0;

  const instructorIds = new Set([
    ...instructors.map((i) => i.id),
    ...opsByInstructor.keys(),
    ...maturePairsByInstructor.keys(),
  ]);

  const bypassAndQualityRows = Array.from(instructorIds).map((instId) => {
    const inst = instructorMap.get(instId);
    const ops = opsByInstructor.get(instId) || {
      total: 0,
      completed: 0,
      instCancel: 0,
      stuCancel: 0,
      noShow: 0,
      lateSum: 0,
      lateCount: 0,
    };
    const maturePairs = maturePairsByInstructor.get(instId) || [];
    const studentsMatured = maturePairs.length;
    const returned = maturePairs.filter((p) => p.done >= 2).length;
    const singleLessonOnly = studentsMatured - returned;
    const retentionPct =
      studentsMatured > 0 ? Number(((returned / studentsMatured) * 100).toFixed(1)) : null;

    const instCancelPct =
      ops.total > 0 ? Number(((ops.instCancel / ops.total) * 100).toFixed(1)) : 0;
    const stuCancelPct =
      ops.total > 0 ? Number(((ops.stuCancel / ops.total) * 100).toFixed(1)) : 0;
    const noShowPct = ops.total > 0 ? Number(((ops.noShow / ops.total) * 100).toFixed(1)) : 0;
    const avgLateMins = ops.lateCount > 0 ? Math.round(ops.lateSum / ops.lateCount) : 0;

    let bypassStatus = 'SMALL_SAMPLE';
    if (studentsMatured >= 5) {
      if (retentionPct < Math.min(platformMedianRetention, 40)) {
        bypassStatus = 'HIGH_RISK';
      } else if (retentionPct < platformMedianRetention) {
        bypassStatus = 'WATCH';
      } else {
        bypassStatus = 'OK';
      }
    }

    const activePackages = (packagesByInstructor.get(instId) || []).filter((p) => p.is_active);
    const ad = adByInstructor.get(instId);

    return {
      instructor_id: instId,
      instructorName: inst ? `${inst.name} ${inst.last_name || ''}`.trim() : `Instrutor #${instId}`,
      phone: inst?.phone || '—',
      studentsMatured,
      returned,
      singleLessonOnly,
      retentionPct,
      bypassStatus,
      total90d: ops.total,
      completed90d: ops.completed,
      instCancelPct,
      stuCancelPct,
      noShowPct,
      avgLateMins,
      activePackagesCount: activePackages.length,
      isFirstLessonFree: Boolean(ad?.is_first_lesson_free),
    };
  });

  const statusWeight = { HIGH_RISK: 0, WATCH: 1, OK: 2, SMALL_SAMPLE: 3 };
  bypassAndQualityRows.sort((a, b) => {
    if (statusWeight[a.bypassStatus] !== statusWeight[b.bypassStatus]) {
      return statusWeight[a.bypassStatus] - statusWeight[b.bypassStatus];
    }
    return b.studentsMatured - a.studentsMatured;
  });

  return {
    lessons: enrichedLessons,
    bypassAndQualityRows,
    platformMedianRetention,
  };
}

// ==========================================
// MÓDULO 4 (PARCIAL) — MAPA DE CALOR OFERTA × DEMANDA ESTÁTICA
// ==========================================

export async function fetchMarketHeatmapData() {
  const [studentsRes, adsRes, instructorsRes, vehiclesRes] = await Promise.all([
    supabase.from('student').select(STUDENT_SAFE_COLS),
    supabase.from('instructor_ad').select('*'),
    supabase.from('instructor').select(INSTRUCTOR_SAFE_COLS),
    supabase.from('vehicle').select('*'),
  ]);

  const students = studentsRes.data || [];
  const ads = adsRes.data || [];
  const instructors = instructorsRes.data || [];
  const vehicles = vehiclesRes.data || [];

  const instructorMap = new Map(instructors.map((i) => [i.id, i]));
  const vehiclesByInstructor = new Map();
  vehicles.forEach((v) => {
    const list = vehiclesByInstructor.get(v.instructor_id) || [];
    list.push(v);
    vehiclesByInstructor.set(v.instructor_id, list);
  });

  const gridMap = new Map();

  const ensureCell = (lat2, lng2) => {
    const key = `${lat2.toFixed(2)},${lng2.toFixed(2)}`;
    if (!gridMap.has(key)) {
      gridMap.set(key, {
        key,
        lat: lat2,
        lng: lng2,
        students: 0,
        instructors: 0,
        firstLicenseCount: 0,
        overcomeFearCount: 0,
        automaticCount: 0,
        manualCount: 0,
        avgPriceSum: 0,
        avgPriceCount: 0,
        sampleStreets: new Set(),
      });
    }
    return gridMap.get(key);
  };

  // Demanda: student ativo com latitude/longitude (endereço direto em student.street/city)
  students.forEach((s) => {
    if (s.latitude == null || s.longitude == null) return;
    if (!(s.is_active ?? false)) return;
    const lat2 = Math.round(Number(s.latitude) * 100) / 100;
    const lng2 = Math.round(Number(s.longitude) * 100) / 100;
    if (Number.isNaN(lat2) || Number.isNaN(lng2)) return;

    const cell = ensureCell(lat2, lng2);
    cell.students += 1;
    if (s.objective === 'FIRST_LICENSE') cell.firstLicenseCount += 1;
    if (s.objective === 'OVERCOME_FEAR') cell.overcomeFearCount += 1;

    if (s.street) cell.sampleStreets.add(s.street);
    else if (s.city) cell.sampleStreets.add(s.city);
  });

  // Oferta: instructor_ad ativo com latitude/longitude (fallback para address_latitude/longitude do instrutor)
  ads.forEach((ad) => {
    if (!(ad.is_active ?? false)) return;
    const inst = instructorMap.get(ad.instructor_id);
    const rawLat = ad.latitude ?? inst?.address_latitude;
    const rawLng = ad.longitude ?? inst?.address_longitude;
    if (rawLat == null || rawLng == null) return;
    const lat2 = Math.round(Number(rawLat) * 100) / 100;
    const lng2 = Math.round(Number(rawLng) * 100) / 100;
    if (Number.isNaN(lat2) || Number.isNaN(lng2)) return;

    const cell = ensureCell(lat2, lng2);
    cell.instructors += 1;
    if (ad.class_price) {
      cell.avgPriceSum += Number(ad.class_price);
      cell.avgPriceCount += 1;
    }

    const instVehicles = vehiclesByInstructor.get(ad.instructor_id) || [];
    instVehicles.forEach((v) => {
      if (v.transmission === 'Automatic') cell.automaticCount += 1;
      if (v.transmission === 'Manual') cell.manualCount += 1;
    });

    if (inst?.street) cell.sampleStreets.add(inst.street);
    else if (inst?.city) cell.sampleStreets.add(inst.city);
    else if (inst?.name) cell.sampleStreets.add(`Base ${inst.name}`);
  });

  const allCells = Array.from(gridMap.values()).map((c) => {
    const totalEntities = c.students + c.instructors;
    const meetsAnonymity = totalEntities >= 3; // Regra LGPD >= 3 pessoas por célula
    const ratio = c.instructors > 0 ? Number((c.students / c.instructors).toFixed(1)) : c.students;
    const avgPrice = c.avgPriceCount > 0 ? c.avgPriceSum / c.avgPriceCount : null;
    return {
      ...c,
      totalEntities,
      meetsAnonymity,
      ratio,
      avgPrice,
      labelHint: Array.from(c.sampleStreets).slice(0, 2).join(', ') || `Célula (${c.key})`,
    };
  });

  allCells.sort((a, b) => b.totalEntities - a.totalEntities);

  const visibleCells = allCells.filter((c) => c.meetsAnonymity);
  const suppressedCellsCount = allCells.length - visibleCells.length;

  return {
    allCells,
    visibleCells,
    suppressedCellsCount,
    totals: {
      activeStudentsWithGeo: students.filter(
        (s) => s.latitude != null && s.longitude != null && Boolean(s.is_active ?? false)
      ).length,
      activeAdsWithGeo: ads.filter((a) => {
        const inst = instructorMap.get(a.instructor_id);
        const hasGeo = (a.latitude ?? inst?.address_latitude) != null && (a.longitude ?? inst?.address_longitude) != null;
        return hasGeo && Boolean(a.is_active ?? false);
      }).length,
    },
  };
}
