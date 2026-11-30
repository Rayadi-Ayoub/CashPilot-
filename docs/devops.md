# CashPilot — DevOps : Grafana, Kubernetes, Helm, Terraform, Ansible

Ce document décrit l'infrastructure ajoutée au projet et la façon de l'exécuter.
Les 5 outils ne font pas la même chose, ils s'enchaînent :

| Outil | Rôle dans CashPilot | Dossier |
|---|---|---|
| **Grafana** (+ Prometheus) | Surveiller l'application : disponibilité, base de données, factures, dépenses, mémoire, alertes | `monitoring/`, `docker-compose.monitoring.yml` |
| **Kubernetes** | Faire tourner CashPilot dans un cluster (pod, volume, sondes de santé) | `k8s/` |
| **Helm** | Empaqueter les manifests Kubernetes en un chart paramétrable | `helm/cashpilot/` |
| **Terraform** | Créer l'infrastructure par le code : cluster kind + monitoring + CashPilot | `terraform/` |
| **Ansible** | Installer et déployer CashPilot sur un serveur Ubuntu (Docker Compose) | `ansible/` |

## 0. Ce qui a changé dans l'application

| Fichier | Rôle |
|---|---|
| `app/api/health/route.ts` | `GET /api/health` vérifie la base (readiness) ; `GET /api/health?probe=live` vérifie seulement le processus (liveness). Utilisé par Docker, Kubernetes et Ansible. |
| `app/api/metrics/route.ts` | Expose les métriques au format Prometheus. **Protégé par un jeton** (`Authorization: Bearer $METRICS_TOKEN`) ; sans `METRICS_TOKEN` configuré, la route renvoie 404. |
| `lib/metrics.ts` | Formatage Prometheus + comparaison du jeton en temps constant. |
| `tests/unit/metrics.test.ts` | Tests unitaires (format, échappement, jeton). |

Métriques exposées : `cashpilot_up`, `cashpilot_database_up`, `cashpilot_invoices{status}`, `cashpilot_invoices_amount_tnd{status}`,
`cashpilot_expenses{status}`, `cashpilot_expenses_amount_tnd{status}`, `cashpilot_payments`, `cashpilot_payments_amount_tnd`,
`cashpilot_audit_log_entries`, `cashpilot_companies`, `cashpilot_users`, `cashpilot_metrics_collect_seconds`,
`process_uptime_seconds`, `process_resident_memory_bytes`, `nodejs_heap_used_bytes`.

## 1. Grafana + Prometheus avec Docker Compose (le plus simple)

```bash
docker compose -f docker-compose.yml -f docker-compose.monitoring.yml up -d --build
docker compose exec cashpilot env NODE_ENV=development npm run db:seed   # données de démo (une fois)
```

| Service | URL |
|---|---|
| CashPilot | http://localhost:3000 |
| Prometheus | http://localhost:9090 (Status → Targets : `cashpilot` doit être **UP**) |
| Grafana | http://localhost:3001 (admin / admin la première fois) → dashboard **CashPilot — Vue d'ensemble** |

Alertes Prometheus (`monitoring/prometheus/alerts.yml`) : application arrêtée, base inaccessible, mémoire > 700 Mo, plus de 10 dépenses en attente.

Test de fiabilité à montrer : `docker compose stop cashpilot`. Après 1 minute, l'alerte **CashPilotDown** passe à *firing* dans Prometheus et le panneau « Application » passe à **DOWN** dans Grafana. Ensuite `docker compose start cashpilot`.

## 2. Kubernetes (manifests bruts)

Prérequis : un cluster (Docker Desktop → Settings → Kubernetes, ou `kind create cluster`), et l'image `cashpilot:local` (`docker compose build`).

```bash
echo "METRICS_TOKEN=$(openssl rand -hex 24)" > k8s/metrics-token.env
kind load docker-image cashpilot:local          # seulement avec kind
kubectl apply -k k8s/
kubectl -n cashpilot get pods -w
kubectl -n cashpilot port-forward svc/cashpilot 8090:80   # → http://localhost:8090 (8080 est souvent déjà pris)
```

Choix techniques :
- **1 réplique + stratégie `Recreate`** : SQLite ne supporte qu'un seul écrivain sur un volume `ReadWriteOnce`.
- **initContainer `migrate`** : `prisma migrate deploy` s'exécute avant le démarrage, ce qui évite l'erreur P2021 (tables absentes).
- **Sondes** `startupProbe`, `livenessProbe` et `readinessProbe` sur `/api/health`.
- **PersistentVolumeClaim** monté sur `/app/data` (base `db/` + justificatifs `uploads/`).
- Sécurité : `allowPrivilegeEscalation: false`, toutes les capabilities supprimées, profil seccomp `RuntimeDefault`.

## 3. Helm

```bash
helm lint helm/cashpilot
helm template cashpilot helm/cashpilot | less                 # voir les manifests générés
helm upgrade --install cashpilot helm/cashpilot -n cashpilot --create-namespace
helm upgrade cashpilot helm/cashpilot -n cashpilot --set ingress.enabled=true
helm rollback cashpilot 1 -n cashpilot                        # retour arrière
```

Le chart génère le `METRICS_TOKEN` une seule fois et le conserve entre les mises à jour. Il refuse `replicaCount > 1` avec SQLite.
Options : `metrics.serviceMonitor.enabled`, `metrics.prometheusRule.enabled`, `grafanaDashboard.enabled`.
Le dashboard Grafana (`helm/cashpilot/dashboards/cashpilot.json`) est le **même fichier** que celui utilisé par Docker Compose.

## 4. Terraform (tout en une commande)

Prérequis : Docker Desktop lancé, et `brew install terraform kind kubectl helm`.

```bash
cd terraform
cp terraform.tfvars.example terraform.tfvars     # choisir un mot de passe Grafana
terraform init
terraform plan
terraform apply
```

Terraform crée, dans l'ordre :
1. un cluster **kind** (Kubernetes dans Docker) qui expose les ports 8080 et 3030 ;
2. l'image `cashpilot:local` (construite si elle n'existe pas), chargée dans le cluster ;
3. **kube-prometheus-stack** (Prometheus Operator, Prometheus, Grafana) dans le namespace `monitoring` ;
4. **CashPilot** via le chart Helm, avec `ServiceMonitor`, `PrometheusRule` et le dashboard Grafana.

Ensuite :
- CashPilot : http://localhost:8080 (données de démo : `terraform output seed_command`) ;
- Grafana : http://localhost:3030 (admin / mot de passe du tfvars).

Pour tout supprimer : `terraform destroy`.

## 5. Ansible (déploiement sur un serveur)

Cible : un serveur ou une VM **Ubuntu** (VPS, ou VM locale `multipass launch --name cashpilot 24.04`).

```bash
brew install ansible
cd ansible
cp inventory.ini.example inventory.ini                         # adresse du serveur
cp group_vars/all/vault.yml.example group_vars/all/vault.yml   # jetons et mots de passe
ansible-vault encrypt group_vars/all/vault.yml
ansible-playbook playbook.yml --syntax-check
ansible-playbook playbook.yml --ask-vault-pass
```

Le playbook :
1. vérifie que les secrets sont définis ;
2. installe Docker et Compose ;
3. récupère le code depuis GitHub ;
4. écrit `.env` (mode 0600, `no_log`) ;
5. lance `docker compose up -d --build` (application + monitoring) ;
6. attend que `/api/health` réponde 200.

Il est **idempotent** : un second lancement ne reconstruit rien si rien n'a changé.

## 6. Lien avec ISO/IEC 25010

| Caractéristique | Apport |
|---|---|
| 6.2 Efficacité de performance | Grafana : mémoire, temps des requêtes SQLite, limites de ressources Kubernetes |
| 6.5 Fiabilité | Sondes liveness/readiness, redémarrage automatique, alertes Prometheus, volume persistant |
| 6.6 Sécurité | `/api/metrics` protégé par jeton (comparaison en temps constant), secrets hors du dépôt (Kubernetes Secret, ansible-vault, tfvars ignoré), conteneurs sans capabilities |
| 6.7 Maintenabilité | Infrastructure as Code versionnée, un seul dashboard partagé, chart paramétrable |
| 6.8 Portabilité | Même image sur Docker Compose, Kubernetes (kind, Docker Desktop, cloud) et serveur Ubuntu ; installation reproductible (Terraform, Ansible) |

## 7. Vérifications effectuées / à effectuer

| Vérification | État |
|---|---|
| `ansible-playbook --syntax-check` | ✅ exécuté (ansible-core 2.22) |
| YAML valide (yamllint) : compose, monitoring, k8s, ansible, values Helm | ✅ exécuté |
| Dashboard JSON valide | ✅ exécuté |
| `npm test` : 104/104 (dont 8 tests `metrics`) et `tsc --noEmit` | ✅ exécuté sur le Mac (30/11/2026) |
| Docker Compose + Prometheus : cibles `cashpilot` et `prometheus` UP (scrape 57 ms) | ✅ `docs/preuves/devops-prometheus-targets.png` |
| Grafana : dashboard « CashPilot — Vue d'ensemble » alimenté | ✅ `docs/preuves/devops-grafana-dashboard.png` |
| `helm lint helm/cashpilot` : 1 chart linted, 0 failed | ✅ exécuté sur le Mac (30/11/2026) |
| `terraform init` + `terraform validate` : « The configuration is valid » (kind 0.13.0, helm 2.17.0, null 3.3.2) | ✅ exécuté sur le Mac (30/11/2026) |
| `ansible-playbook --syntax-check` sur le Mac | ✅ exécuté (30/11/2026) |
| Alerte : `docker compose stop cashpilot` → Grafana « Application = DOWN » | ✅ `docs/preuves/devops-grafana-down.png` |
| Kubernetes (kind, `kubectl apply -k k8s/`) : initContainer `migrate` puis pod `1/1 Running` en 13 s | ✅ `docs/preuves/devops-k8s-pod-running.png` |
| PVC `cashpilot-data` Bound 1Gi, migrations appliquées, `/api/health` → `{"status":"ok","database":"up"}` | ✅ `docs/preuves/devops-k8s-reprise-pod.png` |
| Reprise : `kubectl delete pod` → nouveau pod recréé automatiquement, `1/1 Running` en 5 s | ✅ `docs/preuves/devops-k8s-reprise-pod.png` |
| Déploiement Terraform complet / serveur Ansible | à faire |
