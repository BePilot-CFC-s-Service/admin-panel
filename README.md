# BePilot Admin Panel — Torre de Controle Operacional

Painel administrativo central do ecossistema **BePilot** (marketplace de aulas práticas de direção com instrutores autônomos credenciados no Rio de Janeiro).

O sistema foi desenvolvido com foco em **segurança documental, transparência financeira (custódia/split), conformidade com a LGPD e detecção estatística de desintermediação (bypass)**, usando interface densa de alta legibilidade, sidebar recolhível (`Ctrl+B`), busca global (`Ctrl+K`) e alternância entre tema claro e escuro.

---

## Modo Demonstração Seguro (Sandbox LGPD)

Para permitir avaliação acadêmica e demonstração pública **sem expor nenhum dado real de usuários ou alterar o banco de produção da BePilot**, o painel possui um **Modo Sandbox Interativo (`VITE_DEMO_MODE=true`)**:

- Ativado automaticamente quando `VITE_DEMO_MODE=true` ou quando nenhuma credencial real do Supabase é informada no ambiente.
- Executa **100% das telas, cálculos reais de custódia/reconciliação, coorte de retenção/bypass, mapa de calor LGPD e ações de escrita** sobre um banco de dados fictício realista em memória (`src/infrastructure/supabase/demoClient.js` + `demoData.js`), persistido apenas no `localStorage` do navegador.
- Permite testar livremente aprovações de instrutores, visualização de documentos fictícios, validação biométrica de alunos (`student_pendent`), estornos, cupons, revelação de CPF com trilha de auditoria e conta com o botão **Resetar Demo** na barra superior.
- Em ambiente privado com `.env` configurado (`VITE_DEMO_MODE=false`), o mesmo código conecta-se diretamente ao banco PostgreSQL/Supabase da BePilot.

---

## Stack e Arquitetura

| Camada | Tecnologia |
| :--- | :--- |
| Front-end | React 19, Vite 8, React Router 7 |
| Estilização & UX | Design System próprio com tokens oficiais BePilot (`#324488`), modo claro/escuro, skeletons e drawers laterais |
| Ícones | Lucide React |
| Backend / Banco | Supabase (PostgreSQL, Storage Signed URLs, RLS) + Adapter Sandbox para demonstração |
| Qualidade | `oxlint` (verificação estática) e build de produção Vite |

### Estrutura de Pastas

```text
admin-panel/
├── src/
│   ├── infrastructure/
│   │   ├── services/adminQueries.js     # Consultas sanitizadas, coortes, reconciliação, LGPD e auditoria
│   │   └── supabase/
│   │       ├── supabase.js              # Roteamento automático Produção ↔ Sandbox Demo
│   │       ├── demoClient.js            # Cliente compatível com Supabase em memória
│   │       └── demoData.js              # Dataset fictício realista (Golden Zones RJ)
│   └── presentation/
│       ├── layouts/AdminLayout.jsx      # Shell recolhível (Ctrl+B), Breadcrumb, Tema, Busca Global (Ctrl+K)
│       └── pages/
│           ├── Today/                   # Módulo 0: Fila de Ação Imediata
│           ├── People/                  # Módulo 1: Validações (Instrutores, student_pendent, Alunos, Veículos)
│           ├── PendingValidation/       # Revisão documental lado a lado (5 documentos + checklist)
│           ├── Finance/                 # Módulo 2: Custódia, Receita Realizada, Reconciliação, Repasses, Cupons
│           ├── Lessons/                 # Módulo 3: Torre de Aulas (start/end code) & Risco de Bypass
│           ├── Market/                  # Módulo 4: Mapa de Calor Oferta × Demanda (LGPD n >= 3)
│           ├── Support/                 # Módulo 5: Ocorrências, notas baixas e notificações
│           ├── Growth/                  # Módulo 6: Funil de coorte semanal, indicações e Caixa de Ideias
│           └── System/                  # Módulo 7: Trilha de Auditoria e diagnóstico de segurança
└── supabase/migrations/                 # Migrações SQL de pesquisa de mercado, telemetria e views de liquidez
```

---

## Módulos Entregues

1. **Hoje (`/today`):** Centraliza alertas acionáveis — instrutores aguardando aprovação, alunos pendentes em `student_pendent` com score biométrico (`face_match_score`), aulas em andamento estouradas (`> duração + 30 min` sem `end_code`), divergências de pagamento sem estorno e repasses falhos.
2. **Pessoas, Validações e Frota (`/people`):** Revisão lado a lado dos 5 documentos do instrutor com regras automáticas (compatibilidade CNH × categoria do veículo e subconta Asaas), validação de alunos pendentes com score facial, inspeção de `driver_document` e homologação de veículos.
3. **Dinheiro & Split (`/finance`):** Segrega **Saldo em Custódia (Escrow)**, **Receita Realizada BePilot (Comissão)** e **Passivo de Instrutores**, com tabela de reconciliação aula × extrato, estornos auditados, repasses e cupons.
4. **Aulas & Risco de Bypass (`/lessons`):** Linha do tempo de sessões (`start_code`/`end_code`), atraso real e **Ranking Antifraude de Bypass** baseado em coorte de 14 dias com amostra mínima (`n >= 5`) comparada à mediana da plataforma.
5. **Mercado (`/market`):** Malha geográfica (~1,1 km) de oferta × demanda com supressão automática de células com menos de 3 registros (LGPD).
6. **Suporte (`/support`), Crescimento (`/growth`) e Sistema (`/system`):** Ocorrências com atalho WhatsApp, coorte de conversão semanal, indicações, Caixa de Ideias e log de auditoria.

---

## Etapas de Desenvolvimento e Resumo de Horas (Projeto de Extensão)

| Etapa | Período | Principais Entregas | Horas |
| :--- | :--- | :--- | :---: |
| **Fase 1 — Levantamento e MVP Inicial** | Set–Out/2026 | Setup Vite/React/Supabase, arquitetura inicial, fila de aprovação v1 e primeiro push | 10h |
| **Fase 2 — Auditoria, Design System & 8 Módulos** | Out–Nov/2026 | Auditoria LGPD/RLS, Design System oficial BePilot, camada segura `adminQueries.js` e implementação dos 8 módulos operacionais | 26h |
| **Fase 3 — Migrações SQL Analíticas** | Nov/2026 | Tabelas de pesquisa de mercado, telemetria de visitantes, mapeamento unificado (`profile_map_responses`) e view `vw_market_liquidity_rj` | 6h |
| **Fase 4 — Alinhamento de Schema, UX/UI & Sandbox** | Dez/2026 | Integração de `student_pendent` (biometria), sidebar recolhível, modo claro/escuro, Modo Demo isolado para deploy público e documentação final | 8h |
| **Total Acumulado** | **Set–Dez/2026** | **Painel Operacional Completo + Banco Analítico + Sandbox de Produção** | **50h** |

---

## Como Rodar Localmente

```bash
# 1. Acesse a pasta do projeto
cd admin-panel

# 2. Instale as dependências
npm install

# 3. Rode em Modo Demonstração (não exige credenciais do Supabase)
npm run dev
```

Para conectar a uma instância real do Supabase, copie `.env.example` para `.env`, defina `VITE_DEMO_MODE=false` e preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.

### Scripts Disponíveis
- `npm run dev` — servidor de desenvolvimento
- `npm run build` — gera build de produção (`dist/`)
- `npm run lint` — executa verificação estática com `oxlint`
