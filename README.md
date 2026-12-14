# Editor de Autômatos de Pilha

Aplicação gráfica para criar, editar, exportar e **simular** Autômatos de Pilha (AP),
no mesmo estilo do [Editor de Autômatos](https://editor-automatos.vercel.app).

- **Front-end:** React + TypeScript + Vite + React Flow (`frontend/`)
- **Back-end:** Python + FastAPI (`backend/`), servido na Vercel por `api/index.py`

## Funcionalidades

**Edição**
- Dois cliques no fundo (ou ferramenta *Estado*) criam um estado.
- Ferramenta *Transição*: clique no estado de origem e depois no de destino
  (clicar duas vezes no mesmo estado cria um laço). Informe o que a transição
  **lê**, **desempilha** e **empilha** — campo vazio = ε.
- Clique num rótulo de transição para editar a pilha (desempilha/empilha), os
  estados de origem/destino ou apagá-la. A aba **Tabela δ** permite editar tudo inline.
- Botão direito num estado: tornar inicial, de aceitação, renomear, criar laço, apagar.
- Ferramenta *Apagar*, desfazer/refazer (⌘Z / ⇧⌘Z), atalhos `V` `S` `T` `D`.
- Símbolo inicial da pilha `Z₀` editável na aba **Definição**.
- O autômato fica salvo no navegador e pode ser compartilhado por link.

**Análise** (feita pelo back-end): avisos (sem estado inicial, sem aceitação,
estados inalcançáveis, transições duplicadas…), detecção de determinismo
(APD × APN — transições concorrentes ficam em laranja), alfabetos Σ e Γ.

**Simulação** (aba *Simular*)
- Simulação não determinística por busca em largura sobre as configurações
  `(estado, entrada restante, pilha)` — encontra o caminho de aceitação se existir.
- Aceitação por **estado final** ou por **pilha vazia**.
- Passo a passo com reprodução automática: fita de entrada com o cabeçote,
  **pilha animada** (topo em cima), estado atual e transição disparada
  destacados no diagrama, tabela de configurações `⊢ (q, w, γ)`.
- Resultado **aceita / rejeita** com o motivo. Na rejeição mostra o caminho
  que mais avançou. Laços de ε são limitados para a simulação sempre terminar.

**Importar / Exportar**
- JSON no **formato simples** (para outros programas) ou **completo** (com posições).
- Importação por texto ou arquivo `.json`, aceitando também o formato compacto.
- Exportação do diagrama em **SVG** (para documentos) e **PNG**.

## Formatos JSON

Convenções: cada símbolo tem um caractere; ε pode ser `""`, `"ε"`, `"eps"` ou `"&"`;
em `push`, o **primeiro símbolo fica no topo** (`"AZ"` empilha `Z` e depois `A`).

**Simples** (exportação padrão)

```json
{
  "states": ["q0", "q1", "q2", "q3"],
  "inputAlphabet": ["a", "b"],
  "stackAlphabet": ["A", "Z"],
  "initial": "q0",
  "initialStack": "Z",
  "accepting": ["q0", "q3"],
  "transitions": [
    { "from": "q0", "read": "a", "pop": "Z", "push": "AZ", "to": "q1" },
    { "from": "q1", "read": "a", "pop": "A", "push": "AA", "to": "q1" },
    { "from": "q1", "read": "b", "pop": "A", "push": "ε",  "to": "q2" },
    { "from": "q2", "read": "b", "pop": "A", "push": "ε",  "to": "q2" },
    { "from": "q2", "read": "ε", "pop": "Z", "push": "Z",  "to": "q3" }
  ]
}
```

**Completo** — `{"format": "automato-pilha/v1", "automaton": {"initialStack", "states": [{id, label, x, y, isInitial, isAccepting}], "transitions": [{id, from, to, read, pop, push}]}}`

**Compacto** (só importação; o primeiro estado é o inicial)

```json
{ "q0": { "a,Z/AZ": "q0", "ε,Z/Z": ["q1"] }, "q1": {}, "$accepting": ["q1"] }
```

## Rodando localmente

Requisitos: Python 3.10+ e Node 20+.

```bash
# 1) Back-end (porta 8000)
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
uvicorn backend.app:app --reload --port 8000

# 2) Front-end (porta 5173, encaminha /api para a porta 8000)
cd frontend
npm install
npm run dev
```

Abra http://localhost:5173. A documentação interativa da API fica em
http://localhost:8000/api/docs.

Testes do back-end: `python -m pytest backend`.

## Deploy na Vercel

O repositório já está pronto (`vercel.json`):

- o front-end é construído com `npm run build --prefix frontend` e servido de `frontend/dist`;
- `api/index.py` vira uma Serverless Function Python (dependências em `requirements.txt`);
- toda rota `/api/*` é reescrita para essa função, que roda o app FastAPI.

Basta importar o repositório na Vercel (Framework Preset: *Other*) ou rodar
`vercel` na raiz do projeto. Nenhuma variável de ambiente é necessária. Para
apontar o front-end para uma API em outro domínio, defina `VITE_API_URL`.

## API

| Método | Rota | Descrição |
| --- | --- | --- |
| GET  | `/api/health` | Verificação de saúde |
| POST | `/api/simulate` | `{automaton, input, mode: "final" \| "empty"}` → resultado e passos |
| POST | `/api/analyze` | `{automaton, mode}` → avisos, determinismo, alfabetos |
| POST | `/api/import` | `{data}` (qualquer formato aceito) → `{automaton}` |
| POST | `/api/export` | `{automaton, format: "simple" \| "full"}` → JSON |
| GET  | `/api/examples` | Lista de exemplos |
| GET  | `/api/examples/{id}` | Autômato de exemplo e cadeia sugerida |

## Estrutura

```
api/index.py            função Python da Vercel (expõe o app FastAPI)
backend/app.py          rotas FastAPI
backend/pda/            núcleo: modelo, simulador, análise, import/export, exemplos
backend/tests/          testes (pytest)
frontend/src/canvas/    diagrama (estados, transições, menu de contexto)
frontend/src/panel/     abas Definição, Tabela δ, JSON e Simular
frontend/src/components dock, diálogos, indicador de status
frontend/src/geometry.ts geometria das arestas (canvas e SVG)
frontend/src/export.ts  exportação SVG/PNG
```
