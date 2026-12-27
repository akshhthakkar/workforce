# Graph Report - workforce  (2026-12-27)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 637 nodes · 867 edges · 51 communities (37 shown, 14 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 1 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `93aa428b`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Community 0
- Community 1
- Community 2
- Community 3
- Community 4
- Community 5
- Community 6
- Community 7
- Community 8
- Community 9
- Community 10
- Community 11
- Community 12
- Community 13
- Community 14
- Community 15
- Community 16
- Community 17
- Community 18
- Community 19
- Community 20
- Community 21
- Community 22
- Community 23
- Community 24
- Community 25
- Community 26
- Community 27
- Community 28
- Community 29
- Community 30
- Community 31
- Community 32
- Community 33
- Community 34
- Community 35
- Community 36
- Community 37
- Community 38
- Community 39
- Community 41
- Community 43
- Community 45

## God Nodes (most connected - your core abstractions)
1. `compilerOptions` - 18 edges
2. `@nestjs/common` - 14 edges
3. `eslint` - 14 edges
4. `compilerOptions` - 14 edges
5. `compilerOptions` - 13 edges
6. `@workforce/config` - 12 edges
7. `typescript` - 12 edges
8. `scripts` - 12 edges
9. `services` - 10 edges
10. `HealthService` - 8 edges

## Surprising Connections (you probably didn't know these)
- `eslint@^9.30.0` --declares--> `eslint`  [EXTRACTED]
  packages/db/package.json → apps/api/package.json
- `typescript@^5.8.0` --declares--> `typescript`  [EXTRACTED]
  packages/types/package.json → apps/api/package.json
- `@workforce/config@workspace:*` --declares--> `@workforce/config`  [EXTRACTED]
  packages/types/package.json → apps/api/package.json
- `eslint@^9.30.0` --declares--> `eslint`  [EXTRACTED]
  packages/ui/package.json → apps/api/package.json
- `typescript@^5.8.0` --declares--> `typescript`  [EXTRACTED]
  packages/ui/package.json → apps/api/package.json

## Import Cycles
- None detected.

## Communities (51 total, 14 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.06
Nodes (28): AllExceptionsFilter, RFC-7807, createLogger(), Logger, PINO_LEVELS, LoggingInterceptor, isPayload(), NestExceptionPayload (+20 more)

### Community 1 - "Community 1"
Cohesion: 0.06
Nodes (42): dependencies, @nestjs/common@^11.0.0, @nestjs/core@^11.0.0, @nestjs/platform-express@^11.0.0, pino@^9.7.0, reflect-metadata@^0.2.2, rxjs@^7.8.2, @workforce/db@workspace:* (+34 more)

### Community 2 - "Community 2"
Cohesion: 0.07
Nodes (17): AppModule, loadEnv(), bootstrap(), loadRootEnvIfPresent(), ADR-0003, ADR-0006, main(), MIGRATIONS_DIR (+9 more)

### Community 3 - "Community 3"
Cohesion: 0.06
Nodes (38): name, runs-on, steps, concurrency, cancel-in-progress, group, env, name (+30 more)

### Community 4 - "Community 4"
Cohesion: 0.06
Nodes (31): compilerOptions, esModuleInterop, resolveJsonModule, exclude, extends, include, compilerOptions, esModuleInterop (+23 more)

### Community 5 - "Community 5"
Cohesion: 0.06
Nodes (30): compilerOptions, emitDecoratorMetadata, experimentalDecorators, outDir, sourceMap, exclude, extends, include (+22 more)

### Community 6 - "Community 6"
Cohesion: 0.09
Nodes (26): HomePage(), dependencies, class-variance-authority@^0.7.1, clsx@^2.1.1, tailwind-merge@^3.3.0, vitest@^3.2.0, exports, ./styles/tokens.css (+18 more)

### Community 7 - "Community 7"
Cohesion: 0.11
Nodes (18): defineEslintConfig(), devDependencies, @eslint/js@^9.30.0, globals@^16.3.0, typescript-eslint@^8.35.0, exports, ./eslint, ./prettier (+10 more)

### Community 8 - "Community 8"
Cohesion: 0.09
Nodes (23): devDependencies, prettier@^3.6.0, turbo@^2.5.0, engines, node, name, packageManager, prettier (+15 more)

### Community 9 - "Community 9"
Cohesion: 0.11
Nodes (18): databases, maxmemoryPolicy, name, plan, type, key, sync, value (+10 more)

### Community 10 - "Community 10"
Cohesion: 0.14
Nodes (17): devDependencies, eslint@^9.30.0, pg@^8.16.0, prisma@^6.16.0, @types/pg@^8.15.0, vitest@^3.2.0, exports, files (+9 more)

### Community 11 - "Community 11"
Cohesion: 0.12
Nodes (14): compilerOptions, outDir, rootDir, exclude, extends, include, compilerOptions, declaration (+6 more)

### Community 12 - "Community 12"
Cohesion: 0.14
Nodes (6): nextConfig, metadata, notoSans, metadata, notoSans, viewport

### Community 13 - "Community 13"
Cohesion: 0.17
Nodes (14): dependencies, next@^15.5.0, react@^19.1.0, react-dom@^19.1.0, @workforce/ui@workspace:*, next, react, react-dom (+6 more)

### Community 14 - "Community 14"
Cohesion: 0.18
Nodes (13): dependencies, next@^15.5.0, react@^19.1.0, serwist@^9.1.0, @serwist/next@^9.1.0, next, react, name (+5 more)

### Community 15 - "Community 15"
Cohesion: 0.13
Nodes (13): compilerOptions, outDir, rootDir, exclude, extends, include, compilerOptions, declaration (+5 more)

### Community 16 - "Community 16"
Cohesion: 0.13
Nodes (14): compilerOptions, esModuleInterop, forceConsistentCasingInFileNames, jsx, lib, module, moduleResolution, noEmit (+6 more)

### Community 17 - "Community 17"
Cohesion: 0.13
Nodes (14): dependsOn, outputs, cache, dependsOn, persistent, $schema, tasks, build (+6 more)

### Community 18 - "Community 18"
Cohesion: 0.20
Nodes (8): PROBLEM_CONTENT_TYPE, ProblemDetails, problemDetailsSchema, RFC-7807, CursorPage, cursorPageSchema, CursorQuery, cursorQuerySchema

### Community 19 - "Community 19"
Cohesion: 0.17
Nodes (12): @types/node@^24.0.0, @types/node, devDependencies, eslint@^9.30.0, postcss@^8.5.0, @types/node@^24.0.0, @types/react-dom@^19.1.0, @workforce/config@workspace:* (+4 more)

### Community 20 - "Community 20"
Cohesion: 0.20
Nodes (10): dependencies, zod@^4.1.0, exports, files, zod, main, name, private (+2 more)

### Community 21 - "Community 21"
Cohesion: 0.22
Nodes (9): @tailwindcss/postcss@^4.1.0, @tailwindcss/postcss, devDependencies, eslint@^9.30.0, postcss@^8.5.0, @tailwindcss/postcss@^4.1.0, typescript@^5.8.0, @workforce/config@workspace:* (+1 more)

### Community 22 - "Community 22"
Cohesion: 0.25
Nodes (8): eslint, eslint@^9.30.0, devDependencies, eslint@^9.30.0, typescript@^5.8.0, vitest@^3.2.0, @workforce/config@workspace:*, vitest

### Community 23 - "Community 23"
Cohesion: 0.25
Nodes (8): scripts, build, generate, lint, migrate:deploy, sql:apply, test, typecheck

### Community 24 - "Community 24"
Cohesion: 0.29
Nodes (7): @workforce/config@workspace:*, @workforce/config, @workforce/config@workspace:*, devDependencies, eslint@^9.30.0, typescript@^5.8.0, @workforce/config@workspace:*

### Community 25 - "Community 25"
Cohesion: 0.29
Nodes (6): allowBuilds, esbuild, prisma, @prisma/client, @prisma/engines, packages

### Community 26 - "Community 26"
Cohesion: 0.40
Nodes (4): compilerOptions, deleteOutDir, $schema, sourceRoot

### Community 29 - "Community 29"
Cohesion: 0.40
Nodes (5): scripts, build, dev, lint, typecheck

### Community 30 - "Community 30"
Cohesion: 0.40
Nodes (5): scripts, build, dev, lint, typecheck

### Community 31 - "Community 31"
Cohesion: 0.40
Nodes (4): framework, headers, regions, $schema

### Community 32 - "Community 32"
Cohesion: 0.40
Nodes (5): scripts, build, lint, test, typecheck

### Community 33 - "Community 33"
Cohesion: 0.50
Nodes (4): @prisma/client@^6.16.0, @prisma/client, dependencies, @prisma/client@^6.16.0

### Community 34 - "Community 34"
Cohesion: 0.50
Nodes (4): @types/react@^19.1.0, @types/react, @types/react@^19.1.0, @types/react@^19.1.0

### Community 35 - "Community 35"
Cohesion: 0.50
Nodes (3): framework, regions, $schema

### Community 36 - "Community 36"
Cohesion: 0.83
Nodes (3): "users", users_email_key, users_phone_key

### Community 37 - "Community 37"
Cohesion: 0.67
Nodes (3): typescript, typescript@^5.8.0, typescript@^5.8.0

### Community 38 - "Community 38"
Cohesion: 0.67
Nodes (3): tailwindcss@^4.1.0, tailwindcss, tailwindcss@^4.1.0

## Knowledge Gaps
- **5 isolated node(s):** `RFC-7807`, `RFC-7807`, `RFC-7807`, `ADR-0003`, `ADR-0006`
  These have ≤1 connection - possible missing edges. (Counts symbols only; 304 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **14 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `eslint` connect `Community 22` to `Community 1`, `Community 6`, `Community 7`, `Community 10`, `Community 13`, `Community 14`, `Community 19`, `Community 20`, `Community 21`, `Community 24`?**
  _High betweenness centrality (0.101) - this node is a cross-community bridge._
- **What connects `RFC-7807`, `RFC-7807`, `RFC-7807` to the rest of the system?**
  _5 weakly-connected nodes found - possible missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.061381074168797956 - nodes in this community are weakly interconnected._
- **Why does `@nestjs/common` connect `Community 0` to `Community 1`?**
  _High betweenness centrality (0.082) - this node is a cross-community bridge._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.06090808416389812 - nodes in this community are weakly interconnected._
- **Why does `typescript` connect `Community 37` to `Community 1`, `Community 6`, `Community 10`, `Community 13`, `Community 14`, `Community 20`, `Community 21`, `Community 22`, `Community 24`?**
  _High betweenness centrality (0.053) - this node is a cross-community bridge._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.07084785133565621 - nodes in this community are weakly interconnected._