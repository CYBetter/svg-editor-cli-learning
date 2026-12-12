# SVG Editor CLI

A TypeScript-based, object-oriented **SVG Command-Line Editor** evolving from a standalone REPL editor (Phase 1, tag `final`) into a **microkernel & plugin-based architecture** (Phase 2, target tag `p2`).

---

## Features

- **Interactive SVG REPL (`svg>`)**: Create, edit, group, transform, inspect, and persist SVG documents directly from the command line.
- **Built-in Shapes & Composite Model**: Supports `rect`, `circle`, `ellipse`, `line`, `text`, and nested `<g>` containers with unified operations (`move`, `scale`, `set`, `delete`, `group`, `ungroup`, `addto`, `front`, `back`).
- **Command History & Persistence**: Full `undo` / `redo` stack for edit operations, plus SVG XML `read` / `save` round-trip support.
- **Microkernel Plugin Architecture (Phase 2)**:
  - **4 Extension Points** defined in `packages/core`: `ShapeProvider`, `Command`, `TreeDecorator`, and `AttributeHandler`.
  - **Dual Plugin Assembly**: Supports both programmatic composition-root registration and declarative configuration via `plugins.config.json` with `package.json` `contributes` manifest validation and transactional rollback on failure.
  - **Strict Dependency Isolation**: Core and domain layers never depend on concrete plugins or host loaders (enforced automatically in CI).

---

## Project Structure

```text
.
├── src/                        # Core SVG CLI domain, application commands, REPL & XML I/O
├── packages/
│   ├── core/                   # Microkernel public abstractions & 4 extension point interfaces
│   ├── host/                   # Unified PluginRegistry, composition root & dynamic config loader
│   └── plugins/                # Independently testable plugin packages
├── tests/                      # Unit, integration & CLI replay test suites
├── scripts/                    # Dependency isolation & automation scripts
├── doc/                        # Architecture docs, ADRs, contributing guide & Phase 1 archive
├── docs/metrics/               # Git-generated metrics comparing final vs p2
├── plugins.config.json         # Declarative plugin configuration (Assembly Mode B)
└── .github/workflows/ci.yml    # GitHub Actions CI (build, isolation check, tests)
```

---

## Getting Started

### Prerequisites

- **Node.js** `>= 18.17`
- **npm**

### Install & Run

```bash
npm ci
npm run cli
```

Try a minimal interactive session at the `svg>` prompt:

```text
init 800 600
create rect r1 10 20 100 50 #4a90d9
create circle c1 200 100 30 #f5a623
tree
move r1 30 10
save demo.svg
```

### Build & Test

```bash
npm run build             # TypeScript compilation (outputs to dist/)
npm test                  # Run full test suite (Node built-in test runner)
npm run check:isolation   # Verify core/domain/plugin/loader dependency boundaries
```

---

## Plugin Configuration

Plugins can be loaded declaratively via `plugins.config.json` without modifying host source code:

```json
{
  "plugins": [
    {
      "module": "./packages/plugins/plugin-commands-stub",
      "enabled": true
    }
  ]
}
```

Each plugin package declares its exported extension names in `package.json` under `contributes` (`shapes`, `commands`, `decorators`, `attributes`). On startup, the host loader verifies that declared items match actual registrations and rolls back any faulty plugin without crashing the CLI.

---

## Documentation

- [Architecture & Design Documentation](doc/README.md) — Phase 1 architecture & design record
- [Phase 2 Architecture & Discussion Report](doc/PHASE2_REPORT.md) — Extension points, ADRs, design patterns & AI collaboration notes
- [Phase 1 Walkthrough Archive](doc/PHASE1_WALKTHROUGH.md) — Step-by-step Phase 1 CLI replay guide
- [Contributing & Plugin Development Guide](doc/CONTRIBUTING.md) — Plugin interfaces, directory conventions & PR workflow
