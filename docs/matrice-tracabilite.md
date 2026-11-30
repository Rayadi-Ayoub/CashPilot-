# Matrice de traçabilité – CashPilot

Chaque exigence du cahier des charges est reliée à ses tests, à l'outil, au résultat réellement obtenu et à sa preuve dans `docs/preuves/`.

**Règle d'or :** ✅ = exécuté réellement, avec preuve ; ⏳ = pas encore exécuté. Aucun résultat n'est simulé.

Mise à jour : 26/11/2026.

## A. Exigences fonctionnelles (section 4)

| ID | Exigence | ISO | Test(s) | Outil | Résultat obtenu | Preuve | Resp. | État |
|---|---|---|---|---|---|---|---|---|
| F1 | Authentification + 3 rôles aux droits différenciés | 6.1, 6.6 | `roles.test.ts` (4) ; `api.test.ts` (401/403) ; E2E 1, 1b, 5 ; Newman 403 | Vitest, Playwright, Newman | Passés ; le collaborateur reçoit 403 sur l'API et n'accède pas aux factures | `6.7-vitest.png`, `6.1-playwright-rapport.png`, `6.3-newman-cli.png` | Hassen, Ayoub | ✅ |
| F2 | ≥ 4 entités liées (1-N, N-N) avec CRUD | 6.1 | Tests d'intégration sur 7 entités | Vitest | 96/96 tests passés | `6.5-tests-integration-fiabilite.png` | Ayoub | ✅ |
| F3 | Workflow à statuts | 6.1 | `transitions.test.ts` (10) ; `invoices.test.ts` ; E2E 2 et 4 | Vitest, Playwright | Passés, ×3 navigateurs pour l'E2E | `6.7-vitest.png`, `6.3-3-navigateurs.png` | Hassen, Ayoub | ✅ |
| F4 | Tableau de bord : indicateurs + filtres | 6.1 | Filtre 60 jours + client Carthage Retail | Navigateur | 1 150 DT encaissés, 2 750 DT impayés, 3 alertes (vérifiés à la main) | `6.1-dashboard-filtres.png` | Ayoub | ✅ |
| F5 | Recherche sur une entité à fort volume | 6.1, 6.2 | Recherche manuelle ; E2E 6 et 6b | Navigateur, Playwright | « sfax » : 17 factures sur 203 ; E2E passés ×3 navigateurs | `6.1-recherche-factures.png`, `6.1-playwright-rapport.png` | Ayoub, Hassen | ✅ |
| F6 | Journal d'audit (qui, quoi, quand) | 6.1, 6.6 | `cash.test.ts`, `payments.test.ts` ; contrôle à l'écran | Vitest, navigateur | Connexions et paiements tracés avec l'auteur et l'heure | `6.1-audit-log.png` | Ayoub | ✅ |
| F7 | ≥ 5 règles métier documentées et testables | 6.1 | RM1–RM7 (partie B) | Vitest, Playwright | 7 règles, toutes testées | `regles-metier.md` | Ayoub | ✅ |

## B. Règles métier

| ID | Règle | Test(s) | Outil | Résultat | Resp. | État |
|---|---|---|---|---|---|---|
| RM1 | Paiement ≤ reste dû, même en accès simultanés | `payments.test.ts` (intégration 3 + unitaires 4), `reliability.test.ts` (2), `api.test.ts`, E2E 3 | Vitest, Playwright | Passés ; 2 × 700 DT simultanés sur 1 000 DT → un seul accepté | Ayoub, Hassen | ✅ |
| RM2 | Annulation interdite après paiement ; motif obligatoire | `invoices.test.ts` (3), `transitions.test.ts` (5) | Vitest | Passés ; règles branchées dans `invoiceService` | Ayoub, Hassen | ✅ |
| RM3 | Numéro de facture unique par entreprise | `invoices.test.ts` (2) | Vitest | Passés (contrainte unique, format `INV-AAAA-NNNN`) | Ayoub | ✅ |
| RM4 | Contact unique (entreprise, type, nom) | `invoices.test.ts` (1) | Vitest | Passé | Ayoub | ✅ |
| RM5 | Dépense refusée jamais payable ; approbation par l'Owner seul | `transitions.test.ts` (4), E2E 4 | Vitest, Playwright | Passés ; règle branchée dans `expenseApproval.ts` | Hassen | ✅ |
| RM6 | Montant > 0, 2 décimales maximum, calcul décimal exact | `money.test.ts` (9), `payments.test.ts` (1) | Vitest | Passés | Hassen, Ayoub | ✅ |
| RM7 | Solde initial saisi une fois ; corrections par ajustement motivé | `cash.test.ts` (1) | Vitest | Passé : solde réel = 5 700 DT attendu et obtenu | Ayoub | ✅ |

## C. Caractéristiques ISO/IEC 25010 (section 6)

| # | Exigence mesurable | Couche de test | Outil | Résultat obtenu | Preuve | Resp. | État |
|---|---|---|---|---|---|---|---|
| 6.1 | Fonctions de la section 4 implémentées et exactes | Unitaires, intégration, E2E | Vitest, Playwright | 96/96 ; 8/8 E2E | `6.5-tests-integration-fiabilite.png`, `6.1-playwright-rapport.png` | Ayoub, Hassen | ✅ |
| 6.2 | p95 < 500 ms avec 20 utilisateurs simultanés | Performance | k6 | Connexion : p95 60,5 ms (582 requêtes) ; tableau de bord : p95 122,2 ms (544 requêtes) ; 0 % d'échec | `6.2-k6-login.png`, `6.2-k6-dashboard.png` | Fares, Ayoub | ✅ |
| 6.3 | ≥ 2 navigateurs + coexistence avec un système tiers | Compatibilité, API | Playwright, Newman, API de change | 24/24 E2E sur 3 moteurs ; Newman 18/18 ; taux TND → EUR via `open.er-api.com` avec repli | `6.3-3-navigateurs.png`, `6.3-newman-cli.png`, `6.3-newman.html` | Hassen, Nader, Ayoub | ✅ |
| 6.4 | Parcours validés, accessibilité de base | E2E, audit | Lighthouse, Playwright | Accessibilité 100 (`/login`) et 96 (`/dashboard`) ; performance 99 | `6.4-lighthouse-*.png` | Ayoub | ✅ |
| 6.5 | Pas de perte de données en cas d'erreur ou de panne | Fiabilité | Vitest + test manuel | 5/5 ; reprise après arrêt brutal sans perte | `6.5-*.png` | Ayoub | ✅ |
| 6.6 | Contrôle d'accès, pas de faille OWASP élevée | SAST, SCA, DAST | Snyk Code, Snyk Open Source, npm audit, OWASP ZAP | ZAP : 0 élevée (avant 0/4/4/5, après 0/3/1/5) ; Snyk OSS : 0 ; npm audit production : 4 élevées (Prisma 6, documentées) ; Snyk Code : 1 alerte justifiée | `6.6-zap-avant.html`, `6.6-zap-apres.html`, `6.6-snyk.png`, `6.6-npm-audit*.png` | Nader, Fares, Ayoub | ✅ |
| 6.7 | Couverture > 70 %, contrôle automatisé | Qualité | Vitest v8, `tsc`, GitHub Actions, SonarQube for IDE | 72,18 % des lignes ; 0 erreur `tsc` ; CI verte ; SonarQube : 0 problème | `6.7-couverture.png`, `6.7-ci-github.png` | Hassen | ✅ |
| 6.8 | Installation reproductible sur une autre machine | Portabilité | Docker Compose | ⏳ | `6.8-docker-*.png` | Fares, Ayoub | ⏳ |

## D. Livrables (section 8)

| Livrable | Emplacement | État |
|---|---|---|
| Code source versionné, historique de commits | GitHub, branche `main` (branches `ayoub`, `hassen`, `nader`, `fares` fusionnées) | ✅ |
| Rapport de conception | `docs/rapport-conception.md` | ✅ |
| Matrice de traçabilité | `docs/matrice-tracabilite.md` | ✅ |
| Tests exécutables + rapports générés | `tests/` (unit, integration, e2e, api, perf), `coverage/`, rapports Newman et ZAP | ✅ |
| Rapport de conformité ISO 25010 | `docs/rapport-iso25010.md` | ✅ (6.8 à compléter) |
| Guide d'installation | `README.md` (installation locale + Docker) | ✅ |
| Soutenance : démo + 2 couches de test en direct | `npm test` + `npx playwright test --headed` | Prévu |
