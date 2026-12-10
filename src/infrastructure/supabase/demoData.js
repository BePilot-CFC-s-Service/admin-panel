// Dataset fictício realista (Rio de Janeiro) para Modo Demonstração / Avaliação Acadêmica.
// Nenhum dado real de alunos, instrutores ou transações da BePilot é usado aqui.

function makeSvgDoc(title, subtitle, lines = []) {
  const svgLines = lines
    .map(
      (line, idx) =>
        `<text x="48" y="${155 + idx * 34}" fill="#1E293B" font-family="Inter, Arial, sans-serif" font-size="18" font-weight="500">${line}</text>`
    )
    .join('');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="820" height="460" viewBox="0 0 820 460">
    <rect width="820" height="460" rx="16" fill="#F4F6FF" stroke="#324488" stroke-width="4"/>
    <rect x="0" y="0" width="820" height="78" rx="12" fill="#324488"/>
    <text x="48" y="47" fill="#FFFFFF" font-family="Inter, Arial, sans-serif" font-size="24" font-weight="700">${title}</text>
    <text x="48" y="114" fill="#505FA6" font-family="Inter, Arial, sans-serif" font-size="16" font-weight="600">${subtitle}</text>
    <line x1="48" y1="128" x2="772" y2="128" stroke="#CBD5E1" stroke-width="2"/>
    ${svgLines}
    <rect x="48" y="382" width="724" height="44" rx="8" fill="#EEF2FF" stroke="#8B95E1" stroke-width="1.5"/>
    <text x="68" y="409" fill="#324488" font-family="monospace" font-size="14" font-weight="600">DOCUMENTO FICTÍCIO DE DEMONSTRAÇÃO · BEPILOT ADMIN SANDBOX (LGPD SAFE)</text>
  </svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const now = Date.now();
const hoursAgo = (h) => new Date(now - h * 3600 * 1000).toISOString();
const daysAgo = (d) => new Date(now - d * 86400 * 1000).toISOString();
const minsFromNow = (m) => new Date(now + m * 60 * 1000).toISOString();

export function createInitialDemoDb() {
  const docCnhOk = makeSvgDoc('CNH DIGITAL — MODELO DEMO', 'DETRAN-RJ · Habilitação com EAR', [
    'Categoria: AB  |  Observação: EAR (Exerce Atividade Remunerada)',
    'Registro: 04829103847  |  Validade: 15/08/2029',
    'Status: Documento legível e dentro do prazo de validade',
  ]);
  const docCertOk = makeSvgDoc('CREDENCIAL DE INSTRUTOR AUTÔNOMO', 'DETRAN-RJ · Curso de Formação', [
    'Registro DETRAN: INST-RJ-2026-0842',
    'Habilitado para aulas práticas categoria B (Veículo Duplo Comando)',
    'Certificação homologada e apta para conferência',
  ]);
  const docTjOk = makeSvgDoc('CERTIDÃO DE ANTECEDENTES — TJRJ', 'Tribunal de Justiça do Estado do RJ', [
    'Resultado: NADA CONSTA em processos criminais de 1ª e 2ª instância',
    'Emitida nos últimos 30 dias · Chave de verificação válida',
  ]);
  const docFedOk = makeSvgDoc('CERTIDÃO ANTECEDENTES — POLÍCIA FEDERAL', 'Ministério da Justiça e Segurança Pública', [
    'Resultado: NADA CONSTA nos registros criminais federais',
    'Autenticidade conferida para onboarding de instrutor',
  ]);
  const docCnpjOk = makeSvgDoc('COMPROVANTE DE INSCRIÇÃO — CNPJ / MEI', 'Receita Federal do Brasil', [
    'Situação Cadastral: ATIVA  |  Porte: Microempreendedor Individual',
    'CNAE compatível com instrução de direção e formação de condutores',
  ]);
  const docStudentFront = makeSvgDoc('DOCUMENTO DE IDENTIFICAÇÃO / LADV', 'Frente do Documento (Demo)', [
    'Tipo: LADV / CNH Aluno  |  Categoria: B',
    'Qualidade da captura: Alta nitidez · Sem cortes nas bordas',
  ]);
  const docStudentBack = makeSvgDoc('VERSO DO DOCUMENTO DO ALUNO', 'Verso com QR Code (Demo)', [
    'Código de segurança legível · Órgão Emissor: DETRAN-RJ',
  ]);
  const docSelfie = makeSvgDoc('PROVA DE VIDA — SELFIE BIOMÉTRICA', 'Comparação Facial Automatizada (Demo)', [
    'Iluminação frontal adequada · Rosto totalmente visível',
    'Sem acessórios bloqueando olhos ou contorno facial',
  ]);

  // 1. Instrutores (2 pendentes na fila + 5 ativos)
  const instructor = [
    {
      id: 101,
      bepayhub_customer_id: 'bph_inst_101',
      name: 'Carlos Eduardo',
      last_name: 'Nogueira',
      cpf: '39148291044',
      birth_date: '1984-05-18',
      gender: 'Male',
      email: 'carlos.nogueira@demo.bepilot.app',
      phone: '21998124401',
      driver_license: '04829103847',
      license_category: 'AB',
      hire_date: null,
      instructor_registration_number: 'DETRAN-RJ-88412',
      referral_code: 'CARLOSRJ10',
      total_referrals: 0,
      is_blocked: true,
      block_reason: null,
      profile_image_url: null,
      created_at: hoursAgo(14),
      updated_at: hoursAgo(14),
      cnpj: '48.291.038/0001-72',
      asaas_wallet_id: 'wal_demo_9918273645',
      rg: '21.448.920-3',
      doc_cnh_url: docCnhOk,
      doc_certificate_url: docCertOk,
      doc_criminal_tj_url: docTjOk,
      doc_criminal_fed_url: docFedOk,
      doc_cnpj_url: docCnpjOk,
      street: 'Rua Conde de Bonfim',
      number: '412',
      complement: 'Bloco B',
      city: 'Rio de Janeiro',
      state: 'RJ',
      zip_code: '20520-054',
      address_latitude: -22.9248,
      address_longitude: -43.2321,
    },
    {
      id: 102,
      bepayhub_customer_id: null,
      name: 'Fernanda',
      last_name: 'Lacerda',
      cpf: '51920384712',
      birth_date: '1990-11-04',
      gender: 'Female',
      email: 'fernanda.lacerda@demo.bepilot.app',
      phone: '21997410293',
      driver_license: '05928174635',
      license_category: 'A', // Propositalmente incompatível com carro para demonstrar alerta automático!
      hire_date: null,
      instructor_registration_number: 'DETRAN-RJ-90125',
      referral_code: 'FERNANDARJ',
      total_referrals: 0,
      is_blocked: true,
      block_reason: null,
      profile_image_url: null,
      created_at: hoursAgo(29),
      updated_at: hoursAgo(29),
      cnpj: '51.902.114/0001-19',
      asaas_wallet_id: null, // Alerta automático: sem subconta Asaas
      rg: '24.819.302-1',
      doc_cnh_url: docCnhOk,
      doc_certificate_url: docCertOk,
      doc_criminal_tj_url: docTjOk,
      doc_criminal_fed_url: null, // Alerta automático: 3/5 docs enviados
      doc_cnpj_url: null,
      street: 'Estrada do Galeão',
      number: '1290',
      complement: '',
      city: 'Rio de Janeiro',
      state: 'RJ',
      zip_code: '21931-002',
      address_latitude: -22.8065,
      address_longitude: -43.2096,
    },
    {
      id: 103,
      bepayhub_customer_id: 'bph_inst_103',
      name: 'Marcos Vinícius',
      last_name: 'Almeida',
      cpf: '20491827364',
      birth_date: '1981-02-22',
      gender: 'Male',
      email: 'marcos.almeida@demo.bepilot.app',
      phone: '21996102938',
      driver_license: '03192837465',
      license_category: 'B',
      hire_date: '2026-09-10',
      instructor_registration_number: 'DETRAN-RJ-71209',
      referral_code: 'MARCOSPRO',
      total_referrals: 6,
      is_blocked: false,
      block_reason: null,
      profile_image_url: null,
      created_at: daysAgo(55),
      updated_at: daysAgo(2),
      cnpj: '39.118.293/0001-04',
      asaas_wallet_id: 'wal_demo_3382910482',
      rg: '19.283.746-5',
      doc_cnh_url: docCnhOk,
      doc_certificate_url: docCertOk,
      doc_criminal_tj_url: docTjOk,
      doc_criminal_fed_url: docFedOk,
      doc_cnpj_url: docCnpjOk,
      street: 'Av. das Américas',
      number: '3500',
      complement: '',
      city: 'Rio de Janeiro',
      state: 'RJ',
      zip_code: '22640-102',
      address_latitude: -23.0004,
      address_longitude: -43.3659,
    },
    {
      id: 104,
      bepayhub_customer_id: 'bph_inst_104',
      name: 'Patrícia',
      last_name: 'Menezes',
      cpf: '61827364509',
      birth_date: '1987-08-14',
      gender: 'Female',
      email: 'patricia.menezes@demo.bepilot.app',
      phone: '21998447120',
      driver_license: '06718293045',
      license_category: 'AB',
      hire_date: '2026-09-15',
      instructor_registration_number: 'DETRAN-RJ-74518',
      referral_code: 'PATRICIA15',
      total_referrals: 4,
      is_blocked: false,
      block_reason: null,
      profile_image_url: null,
      created_at: daysAgo(50),
      updated_at: daysAgo(1),
      cnpj: '41.882.710/0001-88',
      asaas_wallet_id: 'wal_demo_7718293041',
      rg: '22.104.889-7',
      doc_cnh_url: docCnhOk,
      doc_certificate_url: docCertOk,
      doc_criminal_tj_url: docTjOk,
      doc_criminal_fed_url: docFedOk,
      doc_cnpj_url: docCnpjOk,
      street: 'Rua Haddock Lobo',
      number: '210',
      complement: '',
      city: 'Rio de Janeiro',
      state: 'RJ',
      zip_code: '20260-132',
      address_latitude: -22.9212,
      address_longitude: -43.2289,
    },
    {
      id: 105,
      bepayhub_customer_id: 'bph_inst_105',
      name: 'Rodrigo',
      last_name: 'Tavares',
      cpf: '72910485620',
      birth_date: '1985-03-30',
      gender: 'Male',
      email: 'rodrigo.tavares@demo.bepilot.app',
      phone: '21995228190',
      driver_license: '07819203411',
      license_category: 'B',
      hire_date: '2026-09-20',
      instructor_registration_number: 'DETRAN-RJ-78214',
      referral_code: 'RODRIGORJ',
      total_referrals: 2,
      is_blocked: false,
      block_reason: null,
      profile_image_url: null,
      created_at: daysAgo(45),
      updated_at: daysAgo(1),
      cnpj: '44.510.229/0001-33',
      asaas_wallet_id: 'wal_demo_5519203847',
      rg: '20.991.823-0',
      doc_cnh_url: docCnhOk,
      doc_certificate_url: docCertOk,
      doc_criminal_tj_url: docTjOk,
      doc_criminal_fed_url: docFedOk,
      doc_cnpj_url: docCnpjOk,
      street: 'Av. Nossa Senhora de Copacabana',
      number: '820',
      complement: '',
      city: 'Rio de Janeiro',
      state: 'RJ',
      zip_code: '22050-001',
      address_latitude: -22.9711,
      address_longitude: -43.1865,
    },
  ];

  // 2. Veículos
  const vehicle = [
    {
      id: 201,
      instructor_id: 101,
      plate: 'RJA4D21',
      brand: 'Hyundai',
      model: 'HB20 Sense',
      year: 2023,
      color: 'White',
      category: 'Car',
      transmission: 'Automatic',
      is_dual_controls: true,
      is_active: true,
      created_at: hoursAgo(14),
      updated_at: hoursAgo(14),
      img_urls: docCnhOk,
    },
    {
      id: 202,
      instructor_id: 102,
      plate: 'RJB9E14',
      brand: 'Chevrolet',
      model: 'Onix LT',
      year: 2022,
      color: 'Silver',
      category: 'Car', // Incompatível com CNH A da Fernanda (102)
      transmission: 'Manual',
      is_dual_controls: false,
      is_active: false,
      created_at: hoursAgo(28),
      updated_at: hoursAgo(28),
      img_urls: null,
    },
    {
      id: 203,
      instructor_id: 103,
      plate: 'RJC2F88',
      brand: 'Volkswagen',
      model: 'Polo Track',
      year: 2024,
      color: 'Gray',
      category: 'Car',
      transmission: 'Manual',
      is_dual_controls: true,
      is_active: true,
      created_at: daysAgo(54),
      updated_at: daysAgo(54),
      img_urls: docCnhOk,
    },
    {
      id: 204,
      instructor_id: 104,
      plate: 'RJD7G50',
      brand: 'Toyota',
      model: 'Yaris XL',
      year: 2024,
      color: 'White',
      category: 'Car',
      transmission: 'Automatic',
      is_dual_controls: true,
      is_active: true,
      created_at: daysAgo(49),
      updated_at: daysAgo(49),
      img_urls: docCnhOk,
    },
    {
      id: 205,
      instructor_id: 105,
      plate: 'RJE1H33',
      brand: 'Fiat',
      model: 'Argo Drive',
      year: 2023,
      color: 'Black',
      category: 'Car',
      transmission: 'Automatic',
      is_dual_controls: true,
      is_active: true,
      created_at: daysAgo(44),
      updated_at: daysAgo(44),
      img_urls: docCnhOk,
    },
  ];

  // 3. Anúncios de Instrutores (Mapa de Calor: Tijuca -22.92,-43.23 | Barra -23.00,-43.37 | Copacabana -22.97,-43.19)
  const instructor_ad = [
    {
      id: 301,
      instructor_id: 103,
      bio: 'Especialista em percurso de prova DETRAN-RJ e direção defensiva.',
      class_price: 110,
      radius_km: 12,
      latitude: -23.0,
      longitude: -43.37,
      is_first_lesson_free: false,
      is_active: true,
      deactivated_reason: null,
      created_at: daysAgo(54),
      updated_at: daysAgo(2),
    },
    {
      id: 302,
      instructor_id: 104,
      bio: 'Aulas calmas para quem tem medo de dirigir e baliza na Tijuca.',
      class_price: 120,
      radius_km: 10,
      latitude: -22.92,
      longitude: -43.23,
      is_first_lesson_free: false,
      is_active: true,
      deactivated_reason: null,
      created_at: daysAgo(49),
      updated_at: daysAgo(1),
    },
    {
      id: 303,
      instructor_id: 105,
      bio: 'Treino em carro automático na Zona Sul e percurso de exame.',
      class_price: 130,
      radius_km: 8,
      latitude: -22.97,
      longitude: -43.19,
      is_first_lesson_free: true,
      is_active: true,
      deactivated_reason: null,
      created_at: daysAgo(44),
      updated_at: daysAgo(1),
    },
  ];

  // 4. Pacotes
  const instructor_package = [
    {
      id: 401,
      instructor_id: 104,
      title: 'Pacote 5 Aulas — Baliza & Percurso',
      description: 'Ideal para véspera de exame prático',
      number_of_lessons: 5,
      discount_percent: 10,
      price: 540,
      is_active: true,
      created_at: daysAgo(40),
      updated_at: daysAgo(40),
    },
    {
      id: 402,
      instructor_id: 104,
      title: 'Pacote 10 Aulas — Superação de Medo',
      description: 'Evolução gradual do bairro até vias expressas',
      number_of_lessons: 10,
      discount_percent: 15,
      price: 1020,
      is_active: true,
      created_at: daysAgo(40),
      updated_at: daysAgo(40),
    },
    {
      id: 403,
      instructor_id: 103,
      title: 'Pacote 5 Aulas — Revisão Exame',
      description: 'Simulado completo',
      number_of_lessons: 5,
      discount_percent: 8,
      price: 506,
      is_active: true,
      created_at: daysAgo(45),
      updated_at: daysAgo(45),
    },
  ];

  // 5. Alunos Pendentes (student_pendent com score biométrico)
  const student_pendent = [
    {
      id: 501,
      student_type: 'FIRST_LICENSE',
      name: 'Lucas',
      last_name: 'Ferreira',
      cpf: '81293048110',
      birth_date: '2003-04-12',
      gender: 'Male',
      email: 'lucas.ferreira@demo.bepilot.app',
      cnh_number: null,
      renach_number: 'RJ882910384',
      ladv_number: 'LADV-2026-9910',
      license_category: 'B',
      zip_code: '20520-054',
      street: 'Rua Uruguai',
      number: '310',
      city: 'Rio de Janeiro',
      state: 'RJ',
      latitude: -22.9231,
      longitude: -43.2355,
      front_image_url: docStudentFront,
      back_image_url: docStudentBack,
      selfie_image_url: docSelfie,
      face_match_score: 94.6,
      face_validated_at: hoursAgo(3),
      terms_accepted_at: hoursAgo(3),
      terms_version: '1.2',
      created_at: hoursAgo(3),
      updated_at: hoursAgo(3),
    },
    {
      id: 502,
      student_type: 'OVERCOME_FEAR',
      name: 'Camila',
      last_name: 'Duarte',
      cpf: '92384710293',
      birth_date: '1995-09-27',
      gender: 'Female',
      email: 'camila.duarte@demo.bepilot.app',
      cnh_number: '06481920384',
      renach_number: null,
      ladv_number: null,
      license_category: 'B',
      zip_code: '21931-002',
      street: 'Rua Cambaúba',
      number: '550',
      city: 'Rio de Janeiro',
      state: 'RJ',
      latitude: -22.8042,
      longitude: -43.2041,
      front_image_url: docStudentFront,
      back_image_url: docStudentBack,
      selfie_image_url: docSelfie,
      face_match_score: 64.2, // Alerta automático: biometria abaixo de 70%
      face_validated_at: hoursAgo(8),
      terms_accepted_at: hoursAgo(8),
      terms_version: '1.2',
      created_at: hoursAgo(8),
      updated_at: hoursAgo(8),
    },
    {
      id: 503,
      student_type: 'FIRST_LICENSE',
      name: 'Thiago',
      last_name: 'Bastos',
      cpf: '41293847561',
      birth_date: '2001-01-19',
      gender: 'Male',
      email: 'thiago.bastos@demo.bepilot.app',
      cnh_number: null,
      renach_number: 'RJ771293840',
      ladv_number: 'LADV-2026-4412',
      license_category: 'B',
      zip_code: '22640-102',
      street: 'Av. Lúcio Costa',
      number: '1900',
      city: 'Rio de Janeiro',
      state: 'RJ',
      latitude: -23.0091,
      longitude: -43.3688,
      front_image_url: docStudentFront,
      back_image_url: docStudentBack,
      selfie_image_url: docSelfie,
      face_match_score: 81.5, // Alerta moderado: 70–84%
      face_validated_at: hoursAgo(19),
      terms_accepted_at: hoursAgo(19),
      terms_version: '1.2',
      created_at: hoursAgo(19),
      updated_at: hoursAgo(19),
    },
  ];

  // 6. Alunos Ativos (12 alunos distribuídos nas Golden Zones RJ: Tijuca, Barra, Ilha/Tubiacanga, Copacabana)
  const student = [
    { id: 601, name: 'Mariana', last_name: 'Costa', cpf: '11122233344', birth_date: '1997-06-10', gender: 'Female', email: 'mariana.costa@demo.bepilot.app', phone: '21991110001', objective: 'OVERCOME_FEAR', is_active: true, created_at: daysAgo(42), updated_at: daysAgo(2), latitude: -22.92, longitude: -43.23, radius_km: 8, street: 'Rua Conde de Bonfim', number: '120', city: 'Rio de Janeiro', state: 'RJ', zip_code: '20520-054', cnh_number: '04918273611', ladv_number: null, renach_number: null },
    { id: 602, name: 'Gabriel', last_name: 'Ribeiro', cpf: '22233344455', birth_date: '2002-08-21', gender: 'Male', email: 'gabriel.ribeiro@demo.bepilot.app', phone: '21991110002', objective: 'FIRST_LICENSE', is_active: true, created_at: daysAgo(39), updated_at: daysAgo(3), latitude: -22.92, longitude: -43.23, radius_km: 10, street: 'Rua Mariz e Barros', number: '440', city: 'Rio de Janeiro', state: 'RJ', zip_code: '20270-001', cnh_number: null, ladv_number: 'LADV-2026-1022', renach_number: 'RJ551290011' },
    { id: 603, name: 'Beatriz', last_name: 'Gomes', cpf: '33344455566', birth_date: '1994-12-03', gender: 'Female', email: 'beatriz.gomes@demo.bepilot.app', phone: '21991110003', objective: 'OVERCOME_FEAR', is_active: true, created_at: daysAgo(35), updated_at: daysAgo(4), latitude: -22.92, longitude: -43.23, radius_km: 6, street: 'Rua Barão de Mesquita', number: '280', city: 'Rio de Janeiro', state: 'RJ', zip_code: '20540-006', cnh_number: '05829103822', ladv_number: null, renach_number: null },
    { id: 604, name: 'Rafael', last_name: 'Machado', cpf: '44455566677', birth_date: '2000-02-15', gender: 'Male', email: 'rafael.machado@demo.bepilot.app', phone: '21991110004', objective: 'FIRST_LICENSE', is_active: true, created_at: daysAgo(33), updated_at: daysAgo(5), latitude: -23.0, longitude: -43.37, radius_km: 12, street: 'Av. Olegário Maciel', number: '210', city: 'Rio de Janeiro', state: 'RJ', zip_code: '22621-200', cnh_number: null, ladv_number: 'LADV-2026-1044', renach_number: 'RJ662190221' },
    { id: 605, name: 'Juliana', last_name: 'Peixoto', cpf: '55566677788', birth_date: '1992-07-08', gender: 'Female', email: 'juliana.peixoto@demo.bepilot.app', phone: '21991110005', objective: 'OVERCOME_FEAR', is_active: true, created_at: daysAgo(31), updated_at: daysAgo(4), latitude: -23.0, longitude: -43.37, radius_km: 10, street: 'Av. das Américas', number: '4200', city: 'Rio de Janeiro', state: 'RJ', zip_code: '22640-102', cnh_number: '03819204711', ladv_number: null, renach_number: null },
    { id: 606, name: 'Pedro', last_name: 'Henrique', cpf: '66677788899', birth_date: '2004-03-29', gender: 'Male', email: 'pedro.henrique@demo.bepilot.app', phone: '21991110006', objective: 'FIRST_LICENSE', is_active: true, created_at: daysAgo(29), updated_at: daysAgo(4), latitude: -23.0, longitude: -43.37, radius_km: 15, street: 'Av. Ayrton Senna', number: '1850', city: 'Rio de Janeiro', state: 'RJ', zip_code: '22775-003', cnh_number: null, ladv_number: 'LADV-2026-1091', renach_number: 'RJ992817263' },
    { id: 607, name: 'Larissa', last_name: 'Teixeira', cpf: '77788899900', birth_date: '1998-10-17', gender: 'Female', email: 'larissa.teixeira@demo.bepilot.app', phone: '21991110007', objective: 'FIRST_LICENSE', is_active: true, created_at: daysAgo(27), updated_at: daysAgo(3), latitude: -22.97, longitude: -43.19, radius_km: 7, street: 'Rua Barata Ribeiro', number: '510', city: 'Rio de Janeiro', state: 'RJ', zip_code: '22040-002', cnh_number: null, ladv_number: 'LADV-2026-2010', renach_number: 'RJ819203948' },
    { id: 608, name: 'Bruno', last_name: 'Sampaio', cpf: '88899900011', birth_date: '1996-05-05', gender: 'Male', email: 'bruno.sampaio@demo.bepilot.app', phone: '21991110008', objective: 'OVERCOME_FEAR', is_active: true, created_at: daysAgo(25), updated_at: daysAgo(2), latitude: -22.97, longitude: -43.19, radius_km: 8, street: 'Rua Aires Saldanha', number: '95', city: 'Rio de Janeiro', state: 'RJ', zip_code: '22060-030', cnh_number: '07719283711', ladv_number: null, renach_number: null },
    { id: 609, name: 'Aline', last_name: 'Moreira', cpf: '99900011122', birth_date: '1993-01-24', gender: 'Female', email: 'aline.moreira@demo.bepilot.app', phone: '21991110009', objective: 'OVERCOME_FEAR', is_active: true, created_at: daysAgo(22), updated_at: daysAgo(2), latitude: -22.81, longitude: -43.21, radius_km: 10, street: 'Estrada do Galeão (Ilha)', number: '840', city: 'Rio de Janeiro', state: 'RJ', zip_code: '21931-002', cnh_number: '04192837411', ladv_number: null, renach_number: null },
    { id: 610, name: 'Felipe', last_name: 'Cavalcante', cpf: '10120230344', birth_date: '2001-11-11', gender: 'Male', email: 'felipe.cavalcante@demo.bepilot.app', phone: '21991110010', objective: 'FIRST_LICENSE', is_active: true, created_at: daysAgo(21), updated_at: daysAgo(1), latitude: -22.81, longitude: -43.21, radius_km: 12, street: 'Rua Paranapuã (Ilha)', number: '615', city: 'Rio de Janeiro', state: 'RJ', zip_code: '21910-001', cnh_number: null, ladv_number: 'LADV-2026-3099', renach_number: 'RJ718293011' },
    { id: 611, name: 'Renata', last_name: 'Vargas', cpf: '20230340455', birth_date: '1991-09-09', gender: 'Female', email: 'renata.vargas@demo.bepilot.app', phone: '21991110011', objective: 'OVERCOME_FEAR', is_active: true, created_at: daysAgo(10), updated_at: daysAgo(1), latitude: -22.81, longitude: -43.21, radius_km: 10, street: 'Praia da Bica (Ilha)', number: '310', city: 'Rio de Janeiro', state: 'RJ', zip_code: '21931-060', cnh_number: '05519283744', ladv_number: null, renach_number: null },
    { id: 612, name: 'Igor', last_name: 'Santana', cpf: '30340450566', birth_date: '1999-04-02', gender: 'Male', email: 'igor.santana@demo.bepilot.app', phone: '21991110012', objective: 'FIRST_LICENSE', is_active: true, created_at: daysAgo(4), updated_at: daysAgo(1), latitude: -22.9, longitude: -43.28, radius_km: 8, street: 'Rua Dias da Cruz (Méier)', number: '450', city: 'Rio de Janeiro', state: 'RJ', zip_code: '20720-010', cnh_number: null, ladv_number: 'LADV-2026-4100', renach_number: 'RJ418293099' },
  ];

  // 7. driver_document (1 CNH vencida para demonstrar alerta no Hoje)
  const driver_document = [
    { id: 701, student_id: 601, has_cnh: true, category: 'B', emission_date: '2021-05-10', validity: '2028-05-10', issuing_authority: 'DETRAN-RJ', front_image_url: docStudentFront, back_image_url: docStudentBack, selfie_image_url: docSelfie, created_at: daysAgo(42), updated_at: daysAgo(42) },
    { id: 702, student_id: 603, has_cnh: true, category: 'B', emission_date: '2016-01-10', validity: '2026-01-10', issuing_authority: 'DETRAN-RJ', front_image_url: docStudentFront, back_image_url: docStudentBack, selfie_image_url: docSelfie, created_at: daysAgo(35), updated_at: daysAgo(35) }, // VENCIDA!
    { id: 703, student_id: 605, has_cnh: true, category: 'B', emission_date: '2022-03-15', validity: '2032-03-15', issuing_authority: 'DETRAN-RJ', front_image_url: docStudentFront, back_image_url: docStudentBack, selfie_image_url: docSelfie, created_at: daysAgo(31), updated_at: daysAgo(31) },
  ];

  // 8. Aulas (Construídas para demonstrar:
  //    - Instrutor 104 Patrícia: alta retenção (5/6 alunos retornaram = 83%) -> OK
  //    - Instrutor 105 Rodrigo: BAIXA retenção (1/6 alunos retornaram = 16.7%, n=6 >= 5) -> ALTO RISCO BYPASS!
  //    - Instrutor 103 Marcos: amostra pequena (3 alunos maturados < 5) -> Amostra pequena
  //    - 1 aula InProgress estourada (+65m sem end_code)
  //    - 1 aula iniciando em 45 min sem check-in
  //    - 1 aula Cancelled com pagamento Paid (divergência de estorno!)
  //    - Aulas agendadas pagas em Custódia (Escrow)
  const makeLesson = (id, stuId, instId, vehId, dateIso, status, payStatus, price, extra = {}) => {
    const fee = Number((price * 0.15).toFixed(2));
    const net = Number((price - fee).toFixed(2));
    return {
      id,
      student_id: stuId,
      instructor_id: instId,
      vehicle_id: vehId,
      scheduled_date: dateIso,
      lesson_date: dateIso,
      duration: 50,
      status,
      payment_status: payStatus,
      cancelled_reason: null,
      snapshot_class_price: price,
      snapshot_fee_percent: 15,
      platform_fee_amount: fee,
      net_amount: net,
      total_price: price,
      external_chat_session_id: `chat_demo_${id}`,
      focus_topic: extra.focus_topic || 'Baliza e percurso urbano',
      instructor_feedback: extra.instructor_feedback || null,
      created_at: dateIso,
      updated_at: dateIso,
      payment_deadline: null,
      cancelled_by: extra.cancelled_by || null,
      finished_at: status === 'Completed' ? dateIso : null,
      lesson_address: extra.lesson_address || 'Ponto de encontro padrão',
      student_feedback: extra.student_feedback || null,
      instructor_stars: extra.instructor_stars ?? (status === 'Completed' ? 5 : null),
      student_stars: status === 'Completed' ? 5 : null,
      ...extra,
    };
  };

  const lesson = [
    // Instrutor 104 (Patrícia — Retenção saudável: 5 de 5 alunos retornaram!)
    makeLesson(801, 601, 104, 204, daysAgo(30), 'Completed', 'Paid', 120, { focus_topic: 'Saída de garagem e embreagem' }),
    makeLesson(802, 601, 104, 204, daysAgo(24), 'Completed', 'Paid', 120, { focus_topic: 'Baliza Tijuca' }),
    makeLesson(803, 602, 104, 204, daysAgo(28), 'Completed', 'Paid', 120),
    makeLesson(804, 602, 104, 204, daysAgo(21), 'Completed', 'Paid', 120),
    makeLesson(805, 603, 104, 204, daysAgo(26), 'Completed', 'Paid', 120),
    makeLesson(806, 603, 104, 204, daysAgo(18), 'Completed', 'Paid', 120),
    makeLesson(807, 604, 104, 204, daysAgo(22), 'Completed', 'Paid', 120),
    makeLesson(808, 604, 104, 204, daysAgo(15), 'Completed', 'Paid', 120),
    makeLesson(809, 605, 104, 204, daysAgo(20), 'Completed', 'Paid', 120),
    makeLesson(810, 605, 104, 204, daysAgo(5), 'Completed', 'Paid', 120, { focus_topic: 'Via expressa Linha Vermelha' }),

    // Instrutor 105 (Rodrigo — ALTO RISCO BYPASS: 6 alunos maturados, apenas 1 voltou -> 16.7%)
    makeLesson(811, 606, 105, 205, daysAgo(29), 'Completed', 'Paid', 130, { focus_topic: 'Diagnóstico inicial' }),
    makeLesson(812, 607, 105, 205, daysAgo(27), 'Completed', 'Paid', 130, { focus_topic: 'Baliza Copacabana' }),
    makeLesson(813, 608, 105, 205, daysAgo(25), 'Completed', 'Paid', 130, { focus_topic: 'Ladeira e trânsito' }),
    makeLesson(814, 609, 105, 205, daysAgo(22), 'Completed', 'Paid', 130, { focus_topic: 'Estacionamento' }),
    makeLesson(815, 610, 105, 205, daysAgo(20), 'Completed', 'Paid', 130, { focus_topic: 'Percurso exame' }),
    makeLesson(816, 601, 105, 205, daysAgo(23), 'Completed', 'Paid', 130),
    makeLesson(817, 601, 105, 205, daysAgo(4), 'Completed', 'Paid', 130),

    // Instrutor 103 (Marcos — Amostra pequena n=3 + 1 aula recente)
    makeLesson(818, 604, 103, 203, daysAgo(25), 'Completed', 'Paid', 110),
    makeLesson(819, 604, 103, 203, daysAgo(6), 'Completed', 'Paid', 110),
    makeLesson(820, 605, 103, 203, daysAgo(20), 'Completed', 'Paid', 110),
    makeLesson(821, 606, 103, 203, daysAgo(19), 'Completed', 'Paid', 110, { instructor_stars: 3, student_feedback: 'Instrutor chegou 15 minutos atrasado.' }),

    // AULA EM ANDAMENTO ESTOURADA (+65m sem end_code) -> Aparece no HOJE!
    makeLesson(822, 611, 103, 203, hoursAgo(2.5), 'InProgress', 'Paid', 110, { focus_topic: 'Simulado Barra da Tijuca' }),

    // AULA INICIANDO EM 45 MIN (sem start_code) -> Aparece no HOJE e em Custódia!
    makeLesson(823, 612, 104, 204, minsFromNow(45), 'Scheduled', 'Paid', 120, { focus_topic: 'Primeira aula prática' }),

    // AULA FUTURA PAGA EM CUSTÓDIA (Escrow)
    makeLesson(824, 602, 104, 204, minsFromNow(260), 'Paid', 'Paid', 120, { focus_topic: 'Baliza avançada' }),

    // DIVERGÊNCIA CRÍTICA: Aula CANCELADA mas pagamento ainda PAID (sem estorno) -> Aparece no HOJE e Financeiro!
    makeLesson(825, 608, 105, 205, daysAgo(2), 'Cancelled', 'Paid', 130, {
      cancelled_by: 'Instructor',
      cancelled_reason: 'Pneu furado a caminho da aula',
    }),
  ];

  // 9. Sessões de aula (start_code / end_code)
  const lesson_session = [
    { id: 901, lesson_id: 810, start_code: '4821', start_code_expires_at: daysAgo(5), started_at: daysAgo(5), end_code: '9912', end_code_expires_at: daysAgo(5), ended_at: daysAgo(5), created_at: daysAgo(5) },
    { id: 902, lesson_id: 821, start_code: '3309', start_code_expires_at: daysAgo(19), started_at: new Date(new Date(daysAgo(19)).getTime() + 18 * 60000).toISOString(), end_code: '7741', end_code_expires_at: daysAgo(19), ended_at: daysAgo(19), created_at: daysAgo(19) },
    { id: 903, lesson_id: 822, start_code: '5510', start_code_expires_at: hoursAgo(2.5), started_at: hoursAgo(2.4), end_code: null, end_code_expires_at: null, ended_at: null, created_at: hoursAgo(2.5) },
  ];

  // 10. Pagamentos
  const payment = lesson.map((l) => ({
    id: 1000 + l.id,
    lesson_id: l.id,
    bepayhub_transaction_id: `tx_pix_${l.id}`,
    amount: l.total_price,
    status: l.payment_status,
    method: 'PIX',
    paid_at: l.payment_status === 'Paid' ? l.created_at : null,
    created_at: l.created_at,
    updated_at: l.updated_at,
  }));

  // 11. Extrato financeiro (Deixando propositalmente 1 divergência de R$ 110,50 no Instrutor 105 para testar Reconciliação!)
  const instructor_balance_transaction = lesson
    .filter((l) => l.status === 'Completed' && l.id !== 817) // 817 omitida para mostrar divergência real na reconciliação!
    .map((l) => ({
      id: 2000 + l.id,
      instructor_id: l.instructor_id,
      lesson_id: l.id,
      type: 'LessonEarned',
      amount: l.net_amount,
      description: `Aula #${l.id} concluída (líquido 85%)`,
      created_at: l.finished_at,
    }));

  // 12. Saldos de instrutores
  const instructor_balance = [
    { id: 1, instructor_id: 103, available_amount: 187.0, pending_amount: 93.5, total_earned: 374.0, updated_at: hoursAgo(2) },
    { id: 2, instructor_id: 104, available_amount: 510.0, pending_amount: 204.0, total_earned: 1020.0, updated_at: hoursAgo(1) },
    { id: 3, instructor_id: 105, available_amount: 331.5, pending_amount: 0, total_earned: 663.0, updated_at: hoursAgo(5) },
  ];

  // 13. Repasses (1 Failed para aparecer no HOJE!)
  const instructor_payout = [
    { id: 301, instructor_id: 104, amount: 510.0, status: 'Deposited', expected_deposit_date: daysAgo(7), deposited_at: daysAgo(7), bepayhub_transfer_id: 'tr_asaas_99210', created_at: daysAgo(8), updated_at: daysAgo(7) },
    { id: 302, instructor_id: 103, amount: 187.0, status: 'Processing', expected_deposit_date: minsFromNow(720), deposited_at: null, bepayhub_transfer_id: 'tr_asaas_99481', created_at: hoursAgo(6), updated_at: hoursAgo(4) },
    { id: 303, instructor_id: 105, amount: 331.5, status: 'Failed', expected_deposit_date: daysAgo(1), deposited_at: null, bepayhub_transfer_id: 'tr_asaas_99390', created_at: daysAgo(2), updated_at: hoursAgo(12) },
  ];

  // 14. Cupons e usos
  const coupon = [
    { id: 1, code: 'BALIZA10', discount_type: 'Percentage', value: 10, max_uses: 50, used_count: 3, expires_at: minsFromNow(60 * 24 * 30), is_active: true, created_at: daysAgo(30), updated_at: daysAgo(1) },
    { id: 2, code: 'TIJUCA20', discount_type: 'FixedAmount', value: 20, max_uses: 25, used_count: 2, expires_at: minsFromNow(60 * 24 * 15), is_active: true, created_at: daysAgo(20), updated_at: daysAgo(1) },
  ];

  const coupon_usage = [
    { id: 1, coupon_id: 1, student_id: 601, lesson_id: 801, used_at: daysAgo(30) },
    { id: 2, coupon_id: 1, student_id: 602, lesson_id: 803, used_at: daysAgo(28) },
    { id: 3, coupon_id: 1, student_id: 601, lesson_id: 802, used_at: daysAgo(24) }, // Reuso detectado!
    { id: 4, coupon_id: 2, student_id: 603, lesson_id: 805, used_at: daysAgo(26) },
    { id: 5, coupon_id: 2, student_id: 604, lesson_id: 807, used_at: daysAgo(22) },
  ];

  // 15. Avaliações (review)
  const review = [
    { id: 1, student_id: 601, instructor_id: 104, lesson_id: 801, rating: 5, comment: 'Didática excelente e muita paciência na saída de garagem.', created_at: daysAgo(30) },
    { id: 2, student_id: 605, instructor_id: 104, lesson_id: 810, rating: 5, comment: 'Perdi o medo da Linha Vermelha, recomendo muito!', created_at: daysAgo(5) },
    { id: 3, student_id: 606, instructor_id: 103, lesson_id: 821, rating: 2, comment: 'Atrasou 18 minutos para começar a aula.', created_at: daysAgo(19) }, // Diverge de lesson.instructor_stars=3!
  ];

  // 16. Notificações
  const notification = [
    { id: 1, user_id: 612, user_type: 'Student', type: 'LessonReminder', title: 'Sua aula começa em 45 min', body: 'Prepare seu código de início para validar com a instrutora Patrícia.', read_at: hoursAgo(0.2), created_at: hoursAgo(0.5) },
    { id: 2, user_id: 105, user_type: 'Instructor', type: 'PayoutProcessed', title: 'Falha no repasse Pix', body: 'Verifique os dados da subconta Asaas para reprocessamento.', read_at: null, created_at: hoursAgo(12) },
  ];

  return {
    instructor,
    vehicle,
    instructor_ad,
    instructor_package,
    student_pendent,
    student,
    driver_document,
    lesson,
    lesson_session,
    payment,
    instructor_balance_transaction,
    instructor_balance,
    instructor_payout,
    coupon,
    coupon_usage,
    review,
    notification,
  };
}
