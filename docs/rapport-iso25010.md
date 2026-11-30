# Rapport de conformité ISO/IEC 25010 – CashPilot

**Projet :** CashPilot, gestion de trésorerie pour une petite entreprise de commerce (Next.js 16, Prisma 6, SQLite)
**Équipe :** Ayoub Rayadi (chef de projet), Hassen Bejaoui, Nader Saoudi, Mohammed Fares
**Dépôt :** https://github.com/Rayadi-Ayoub/CashPilot-
**Date :** 26/11/2026

**Règle d'or.** Chaque résultat de ce rapport vient d'une exécution réelle, sur le Mac de l'équipe ou dans GitHub Actions, et renvoie à une preuve dans `docs/preuves/`. Ce qui n'a pas pu être exécuté est indiqué comme tel.

## Synthèse

| # | Caractéristique | Exigence mesurable | Résultat obtenu | Verdict |
|---|---|---|---|---|
| 6.1 | Aptitude fonctionnelle | Toutes les fonctions de la section 4 du cahier, règles RM1–RM7 respectées | 96/96 tests Vitest ; 8/8 scénarios E2E | ✅ Conforme |
| 6.2 | Efficacité de performance | p95 < 500 ms avec 20 utilisateurs simultanés | p95 = 60,5 ms (connexion), 122,2 ms (tableau de bord) ; 0 % d'échec | ✅ Conforme |
| 6.3 | Compatibilité | ≥ 2 navigateurs + coexistence avec un système tiers | 3 moteurs (24/24 E2E) ; API REST 18/18 assertions Newman ; API de change externe | ✅ Conforme |
| 6.4 | Facilité d'utilisation | Parcours validés, accessibilité de base | Lighthouse accessibilité 100 (`/login`) et 96 (`/dashboard`) ; parcours E2E | ✅ Conforme |
| 6.5 | Fiabilité | Aucune perte de données en cas d'erreur ou de panne ; reprise correcte | 5/5 tests de fiabilité ; reprise après arrêt brutal sans perte | ✅ Conforme |
| 6.6 | Sécurité | Authentification robuste, contrôle d'accès, pas de faille OWASP élevée | 0 alerte élevée (ZAP) ; Snyk Open Source 0 ; contrôle d'accès 401/403 testé ; 1 alerte SAST justifiée | ✅ Conforme, avec risques résiduels documentés |
| 6.7 | Maintenabilité | Code en couches, couverture mesurée > 70 %, contrôle automatisé | Couverture 72,18 % des lignes de `lib/` ; `tsc` 0 erreur ; CI GitHub Actions verte ; SonarQube for IDE : 0 problème | ✅ Conforme |
| 6.8 | Portabilité | Installation reproductible sur une autre machine | Docker Compose : ⏳ résultat à reporter | ⏳ |

Chaque section suit le même plan : exigence, outil et commande, résultat obtenu, preuves, conclusion.

---

## 6.1 Aptitude fonctionnelle

1. **Exigence.** Toutes les fonctions minimales du cahier (section 4) sont présentes et exactes : authentification et 3 rôles, 11 entités liées (1-N, et N-N via `Membership`), workflows de facture et de dépense, tableau de bord filtrable, recherche sur une entité à fort volume, journal d'audit, et 7 règles métier RM1 à RM7 (voir `regles-metier.md`).
2. **Outils et commandes.** Vitest (`npm test`) pour les tests unitaires (`tests/unit/`) et d'intégration avec une vraie base SQLite (`tests/integration/`) ; Playwright (`npm run test:e2e`) pour les parcours dans le navigateur.
3. **Résultats obtenus.**
   - **96/96 tests Vitest passés** (16 fichiers) le 26/11/2026 sur le Mac de l'équipe, dont 21 tests d'intégration et de fiabilité, 6 tests d'API et 61 tests unitaires.
   - **8/8 scénarios E2E** sur Chromium : connexion (et mot de passe erroné refusé), facture → validation → paiement partiel, paiement supérieur au reste dû refusé (RM1), dépense → approbation → paiement, collaborateur sans accès aux factures, recherche « Sfax ».
   - Recherche sur 203 factures : « sfax » → 17 résultats.
   - Tableau de bord filtré (60 jours, client Carthage Retail) : 1 150 DT encaissés, 2 750 DT impayés, 3 alertes, valeurs vérifiées à la main.
   - Journal d'audit : connexions et paiements tracés automatiquement, avec l'auteur et l'heure exacte.
4. **Preuves.** `6.5-tests-integration-fiabilite.png`, `6.7-vitest.png`, `6.1-playwright-rapport.png`, `6.1-recherche-factures.png`, `6.1-dashboard-filtres.png`, `6.1-audit-log.png`.
5. **Conclusion.** **Conforme.**

## 6.2 Efficacité de performance

1. **Exigence.** Temps de réponse au 95ᵉ centile (p95) inférieur à 500 ms avec 20 utilisateurs simultanés, sans erreur.
2. **Outil et commandes.** k6, application en mode production (`npm run build && npm start`), 20 utilisateurs virtuels pendant 30 s :
   - `k6 run tests/perf/load.js` (page de connexion) ;
   - `k6 run -e CASHPILOT_SESSION=… tests/perf/dashboard.js` (tableau de bord, utilisateur connecté).
3. **Résultats obtenus (26/11/2026).**

   | Scénario | Requêtes | Moyenne | p95 | Max | Échecs | Seuils |
   |---|---|---|---|---|---|---|
   | Page de connexion | 582 | 45,0 ms | **60,5 ms** | 172,5 ms | 0 % | ✓ |
   | Tableau de bord (connecté) | 544 | 115,0 ms | **122,2 ms** | 740,0 ms | 0 % | ✓ |

   Le tableau de bord, qui agrège toute la trésorerie, reste 4 fois sous l'objectif. Côté navigateur, Lighthouse donne un score de performance de 99 sur les deux pages (affichage du contenu en 0,8 s).
4. **Preuves.** `6.2-k6-login.png`, `6.2-k6-dashboard.png`, `6.4-lighthouse-*-metriques.png`.
5. **Conclusion.** **Conforme.**

## 6.3 Compatibilité

1. **Exigence.** Fonctionnement sur au moins 2 navigateurs, et coexistence avec un système tiers.
2. **Outils et commandes.**
   - Playwright sur 3 moteurs : `npx playwright test --project=chromium --project=firefox --project=webkit`.
   - API REST `/api/v1/invoices` testée avec Newman : `bash tests/api/run-newman.sh` (application en mode production).
   - Système tiers : taux de change TND → EUR fourni par l'API publique `open.er-api.com`, affiché sur le tableau de bord.
3. **Résultats obtenus.**
   - **24/24 tests E2E** (8 scénarios × Chromium, Firefox et WebKit), plus 3 connexions de préparation : 0 échec.
   - **Newman : 7 requêtes, 18/18 assertions, 0 échec**, temps de réponse moyen 15 ms. Le contrat est vérifié : 200 avec structure JSON, 401 sans session, 403 pour un collaborateur (liste et détail), 404 pour une facture inconnue, et reste dû = total − paiements.
   - API de change : 1 TND = 0,297 EUR (vérifié le 26/11/2026). Si l'API est injoignable, la carte affiche « Rate unavailable » et l'application continue de fonctionner. 4 tests unitaires couvrent ces deux cas.
4. **Preuves.** `6.3-3-navigateurs.png`, `6.3-playwright-3-navigateurs.log`, `6.3-newman-cli.png`, `6.3-newman.html`.
5. **Conclusion.** **Conforme** (3 moteurs pour 2 exigés ; API REST et API externe opérationnelles).

## 6.4 Facilité d'utilisation

1. **Exigence.** Les parcours principaux fonctionnent ; l'interface respecte les règles d'accessibilité de base.
2. **Outils.** Lighthouse (Chrome DevTools, simulation mobile iPhone 16, application en production) ; parcours Playwright (section 6.1).
3. **Résultats obtenus (26/11/2026).**

   | Page | Performance | Accessibilité | Bonnes pratiques | SEO |
   |---|---|---|---|---|
   | `/login` | 99 | **100** | 96 | 100 |
   | `/dashboard` (connecté) | 99 | **96** | 96 | 100 |

   Tous les champs ont un libellé, les messages d'erreur sont explicites (par exemple « Payment exceeds the remaining amount of 250.00 DT »), et les filtres sont réinitialisables. Pistes d'amélioration signalées par Lighthouse, sans effet sur le score : réduire le JavaScript inutilisé (29 Kio) et permettre le cache avant/arrière.
4. **Preuves.** `6.4-lighthouse-login.png`, `6.4-lighthouse-login-metriques.png`, `6.4-lighthouse-login-diagnostics.png`, `6.4-lighthouse-dashboard.png`, `6.4-lighthouse-dashboard-metriques.png`, `6.1-playwright-rapport.png`.
5. **Conclusion.** **Conforme.**

## 6.5 Fiabilité

1. **Exigence.** Aucune perte ni incohérence de données en cas d'erreur, d'accès simultanés ou de panne, et reprise correcte.
2. **Outils.** Vitest (`tests/integration/reliability.test.ts`), plus un test de reprise manuel.
3. **Résultats obtenus.**
   - **5/5 tests de fiabilité** :
     - 2 paiements simultanés de 700 DT sur une facture de 1 000 DT → un seul accepté ;
     - 5 paiements simultanés de 300 DT → le total ne dépasse jamais 1 000 DT ;
     - panne simulée au milieu d'une transaction → aucune donnée partielle conservée ;
     - l'application continue de fonctionner après une erreur ;
     - les données sont relues par une nouvelle connexion.
   - **Test de reprise (25/11/2026)** : paiement de 100 DT, arrêt brutal du serveur (Ctrl+C, `curl` confirme qu'il ne répond plus), redémarrage. Le paiement, le reste dû (1 900 DT) et la ligne d'audit de 18:39:33 sont intacts.
   - Mécanismes : transactions `Serializable` ; l'action et sa ligne d'audit sont enregistrées ou annulées ensemble.
4. **Preuves.** `6.5-tests-integration-fiabilite.png`, `6.5-reprise-1` à `6.5-reprise-5`.
5. **Conclusion.** **Conforme.**

## 6.6 Sécurité

1. **Exigence.** Authentification robuste, contrôle d'accès par rôle, aucune faille élevée du Top 10 OWASP. Le détail OWASP point par point est dans `OWASP-6.6-REPORT.md`.
2. **Outils et commandes.**

   | Couche | Outil | Commande |
   |---|---|---|
   | SAST | Snyk Code (VS Code) | Analyse du dossier du projet |
   | SCA | npm audit + Snyk Open Source | `npm audit --json > docs/preuves/6.6-npm-audit.json` ; `npm audit --omit=dev` |
   | DAST | OWASP ZAP baseline (Docker) | `zap-baseline.py -t http://host.docker.internal:3000`, avant et après correction |
   | Contrôle d'accès | Vitest + Newman | `tests/integration/api.test.ts` ; `run-newman.sh` |

3. **Résultats obtenus (26/11/2026).**
   - **DAST (ZAP)**, avant → après le durcissement des en-têtes HTTP :

     | | Élevées | Moyennes | Faibles | Info |
     |---|---|---|---|---|
     | Avant | 0 | 4 | 4 | 5 |
     | Après | **0** | **3** | **1** | 5 |

     Corrigé : en-tête `X-Powered-By` supprimé ; directives CSP sans repli ajoutées (`form-action`, `base-uri`, `object-src`) ; en-têtes `Cross-Origin-Opener-Policy` et `Cross-Origin-Resource-Policy`.
     Alertes restantes, justifiées :
     - **CSP `unsafe-inline`** (script et style) : nécessaire au rendu de Next.js sans système de « nonce » ; `unsafe-eval` n'est autorisé qu'en développement.
     - **Absence de jetons anti-CSRF** : les formulaires utilisent des Server Actions, dont Next.js vérifie l'origine de chaque requête, et le cookie de session est en `sameSite=lax`.
     - **Cross-Origin-Embedder-Policy** : non activé volontairement, car il peut bloquer le chargement de ressources pour un gain faible ici.
   - **SCA.** Snyk Open Source : **0 vulnérabilité**. `npm audit --omit=dev` (dépendances de production) : **4 vulnérabilités élevées**, toutes dans la chaîne de Prisma 6. Leur seule correction est la montée en version majeure Prisma 7, reportée pour ne pas déstabiliser l'application avant la livraison ; elles restent signalées dans chaque run de la CI. `npm audit` complet : 25 vulnérabilités, dont 21 viennent uniquement de Newman, un outil de test absent de l'application livrée.
   - **SAST (Snyk Code).** 1 alerte élevée, « Hardcoded Non-Cryptographic Secret » dans `prisma/seed.ts` : c'est le mot de passe des 3 comptes de démonstration (`demo1234`), documenté volontairement dans le README. **Risque accepté et maîtrisé** : il n'est jamais utilisé par le code de l'application (les mots de passe réels sont hachés avec bcrypt), et le script refuse désormais de s'exécuter en production.
   - **Contrôle d'accès (OWASP A01).** Une faille a été trouvée en revue de code : l'API REST renvoyait toutes les factures à un collaborateur. Elle est corrigée (`lib/apiAuth.ts`) et prouvée par 6 tests d'intégration et par Newman : 401 sans session, 403 collaborateur, 404 pour une autre entreprise.
   - **Authentification (A07).** Blocage après 5 échecs de connexion en 15 minutes (4 tests) ; sessions serveur révocables ; bcrypt (coût 12) ; cookie `httpOnly`.
4. **Preuves.** `6.6-zap-avant.html`, `6.6-zap-apres.html`, `6.6-snyk.png`, `6.6-npm-audit.png`, `6.6-npm-audit-production.png`, `6.6-npm-audit.json`, `6.3-newman-cli.png`.
5. **Conclusion.** **Conforme** : aucune alerte élevée exploitable. Les risques résiduels (Prisma 6, `unsafe-inline`, mot de passe de démonstration) sont identifiés, justifiés et suivis.

## 6.7 Maintenabilité

1. **Exigence.** Code organisé en couches, complexité maîtrisée, couverture mesurée supérieure à 70 %, contrôle qualité automatisé.
2. **Outils.** `npm run test:coverage` (Vitest + v8), `npm run typecheck` (`tsc --noEmit`), GitHub Actions (`.github/workflows/ci.yml`), SonarQube for IDE.
3. **Résultats obtenus.**
   - **Couverture de `lib/`** (Server Actions exclues) : **72,18 % des lignes**, 70,74 % des instructions, 73,94 % des branches, 71,87 % des fonctions (mesure du 25/11/2026, 82 tests). Modules métier à 100 % : `money`, `payments`, `invoices`, `expenses`, `filters`, `format`, `paymentReminder`.
   - `tsc --noEmit` : **0 erreur**.
   - **CI GitHub Actions** sur `main` : vérification des types, tests, couverture et audit à chaque push ; run vert.
   - **SonarQube for IDE** : 0 problème signalé.
   - **Architecture** : pages (`app/`) → Server Actions (`lib/actions/`) → services métier testables (`paymentService`, `invoiceService`, `loginRateLimit`, `currency`) → Prisma. Voir `rapport-conception.md`.
4. **Preuves.** `6.7-couverture.png`, `6.7-vitest.png`, `6.7-vitest-coverage.log`, `6.7-ci-github.png`, `6.6-snyk.png` (panneau SonarQube visible).
5. **Conclusion.** **Conforme.**

## 6.8 Portabilité

1. **Exigence.** Installation reproductible par un tiers sur une autre machine.
2. **Outils.** `Dockerfile` (Node 22), `docker-compose.yml` (volumes persistants pour la base SQLite et les justificatifs) ; installation sans Docker décrite dans le README.
3. **Résultat obtenu.** ⏳ À compléter après l'exécution de `docker compose up --build -d` puis `docker compose exec cashpilot npm run db:seed`.
4. **Preuves.** `6.8-docker-build.png`, `6.8-docker-app.png`.
5. **Conclusion.** ⏳

---

## Limites et améliorations possibles

- Passer à **Prisma 7** pour supprimer les 4 vulnérabilités de dépendances restantes.
- CSP avec **nonce** pour retirer `unsafe-inline`.
- Limitation des connexions **persistée** : aujourd'hui en mémoire, elle est remise à zéro au redémarrage du serveur.
- Couvrir `simulation.ts` et `cash.ts` par davantage de tests.
